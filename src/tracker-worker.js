// Runs face or hand tracking off the main thread, so a slow inference never drops a rendered frame.
// Each gets its own worker, so aiming can't delay steering.
const realFetch = self.fetch.bind(self);
self.fetch = (u, o) => String(u?.url ?? u).includes('odml.pa.googleapis.com')
  ? Promise.resolve(new Response(null, { status: 204 })) // no usage metrics
  : realFetch(u, o);

const PKG = new URL('../node_modules/@mediapipe/tasks-vision/', import.meta.url).href;
const model = (n) => `https://storage.googleapis.com/mediapipe-models/${n}/${n}/float16/1/${n}.task`;
let lm, lastTs = 0, task = 'face', active = true, gap = 0, lastRun = 0, hands = 1, since = 0;

async function loadModel(MODEL) {
  let cache;
  try { cache = await caches.open('headway-model-v1'); } catch { /* private mode */ }
  let r = await cache?.match(MODEL);
  if (!r) {
    r = await fetch(MODEL);
    if (!r.ok) throw new Error(`Tracking model download failed (${r.status})`);
    try { await cache?.put(MODEL, r.clone()); } catch { /* storage full */ }
  }
  return new Uint8Array(await r.arrayBuffer());
}

async function init(delegate) {
  const { FaceLandmarker, HandLandmarker, FilesetResolver } = await import(PKG + 'vision_bundle.mjs');
  const [files, model_] = await Promise.all([FilesetResolver.forVisionTasks(PKG + 'wasm', true), loadModel(model(task + '_landmarker'))]);
  const make = task === 'hand' ? (d) => HandLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetBuffer: model_.slice(), delegate: d }, runningMode: 'VIDEO', numHands: 1,
    minHandDetectionConfidence: 0.5, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.5,
  }) : (d) => FaceLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetBuffer: model_.slice(), delegate: d },
    runningMode: 'VIDEO', numFaces: 1, outputFacialTransformationMatrixes: true,
    minFaceDetectionConfidence: 0.5, minFacePresenceConfidence: 0.5, minTrackingConfidence: 0.5,
  });
  try { lm = await make(delegate); } catch (e) {
    if (delegate === 'CPU') throw e;
    delegate = 'CPU'; lm = await make('CPU');
  }
  postMessage({ type: 'ready', delegate });
}

function process(img, w, h, t0) {
  const ts = Math.max(lastTs + 1, t0); lastTs = ts; // MediaPipe needs strictly increasing stamps
  const a = performance.now();
  const r = lm.detectForVideo(img, ts);
  const ms = performance.now() - a;
  if (task === 'hand') { hand(r, w, h, t0, ms); return; }
  const m = r.facialTransformationMatrixes?.[0]?.data, p = r.faceLandmarks?.[0];
  if (!m || !p) { postMessage({ type: 'pose', t: t0 + origin, ms, face: false }); return; }
  const d = (i, j) => Math.hypot((p[i].x - p[j].x) * w, (p[i].y - p[j].y) * h);
  postMessage({
    type: 'pose', t: t0 + origin, ms, face: true, m: Array.from(m),
    mouth: d(13, 14) / d(10, 152),
    pts: [33, 263, 1, 10, 152].flatMap((i) => [p[i].x, p[i].y]),
  });
}

// Pointing: index finger straight, the others folded. Measured in 3D so it still works aimed at the camera.
function hand(r, w, h, t0, ms) {
  const n = r.landmarks?.length || 0; gap = n ? 30 : 90; // look less often while no hand is up
  if (!n) { postMessage({ type: 'hand', t: t0 + origin, ms, hand: false }); return; }
  let best = 0, point = false, shape;
  for (let i = 0; i < n; i++) { // two hands in view, one maybe holding up your chin: use the one that points
    const q = r.worldLandmarks[i], D = (a, b) => Math.hypot(q[a].x - q[b].x, q[a].y - q[b].y, q[a].z - q[b].z);
    const f = [5, 9, 13, 17].map((k) => D(k, k + 3) / (D(k, k + 1) + D(k + 1, k + 2) + D(k + 2, k + 3))), [ix, mid, ring, pin] = f;
    const yes = ix > 0.86 && mid < 0.9 && (mid < 0.8) + (ring < 0.8) + (pin < 0.84) >= 2;
    if (!i || (yes && !point)) { best = i; point = yes; shape = f; }
  }
  const p = r.landmarks[best], now = performance.now();
  // Searching for a second hand is slow, so only do it while the one in view isn't pointing.
  if (point === (hands === 1) || n === 2) since = now;
  else if (now - since > 500) { since = now; hands = 3 - hands; lm.setOptions({ numHands: hands }); }
  if (hands === 2 && n === 1 && !point) gap = 110;
  postMessage({ type: 'hand', t: t0 + origin, ms, hand: true, point, shape, x: p[8].x * 0.6 + p[5].x * 0.4, y: p[8].y * 0.6 + p[5].y * 0.4, pts: [0, 5, 6, 8].flatMap((i) => [p[i].x, p[i].y]) });
}

// Times cross threads as epoch milliseconds: workers have their own performance.now() origin.
const now = () => performance.timeOrigin + performance.now();
let origin = 0;
const due = () => active && performance.now() - lastRun >= gap;
const run = (img, w, h, t) => {
  lastRun = performance.now();
  origin ||= t;
  try { process(img, w, h, t - origin); } catch (e) { postMessage({ type: 'warn', message: String(e) }); }
};

self.onmessage = async ({ data }) => {
  try {
    if (data.type === 'init') { task = data.task || 'face'; await init(data.delegate); }
    else if (data.type === 'active') active = data.on;
    else if (data.type === 'frame') { origin ||= data.t; if (due()) run(data.img, data.img.width, data.img.height, data.t); data.img.close(); postMessage({ type: 'idle' }); }
    else if (data.type === 'stream') {
      const reader = data.readable.getReader();
      for (;;) {
        const { value: f, done } = await reader.read();
        if (done) break;
        if (!due()) { f.close(); continue; }
        const t = now();
        let img;
        try { img = await createImageBitmap(f); } finally { f.close(); }
        run(img, img.width, img.height, t);
        img.close();
      }
    }
  } catch (e) { postMessage({ type: 'error', message: e?.message || String(e) }); }
};


