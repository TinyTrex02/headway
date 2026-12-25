// Runs face tracking off the main thread, so a slow inference never drops a rendered frame.
const realFetch = self.fetch.bind(self);
self.fetch = (u, o) => String(u?.url ?? u).includes('odml.pa.googleapis.com')
  ? Promise.resolve(new Response(null, { status: 204 })) // no usage metrics
  : realFetch(u, o);

const PKG = new URL('../node_modules/@mediapipe/tasks-vision/', import.meta.url).href;
const MODEL = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
let lm, lastTs = 0;

async function loadModel() {
  let cache;
  try { cache = await caches.open('headway-model-v1'); } catch { /* private mode */ }
  let r = await cache?.match(MODEL);
  if (!r) {
    r = await fetch(MODEL);
    if (!r.ok) throw new Error(`Face model download failed (${r.status})`);
    try { await cache?.put(MODEL, r.clone()); } catch { /* storage full */ }
  }
  return new Uint8Array(await r.arrayBuffer());
}

async function init(delegate) {
  const { FaceLandmarker, FilesetResolver } = await import(PKG + 'vision_bundle.mjs');
  const [files, model] = await Promise.all([FilesetResolver.forVisionTasks(PKG + 'wasm', true), loadModel()]);
  const make = (d) => FaceLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetBuffer: model.slice(), delegate: d },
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
  const m = r.facialTransformationMatrixes?.[0]?.data, p = r.faceLandmarks?.[0];
  if (!m || !p) { postMessage({ type: 'pose', t: t0 + origin, ms, face: false }); return; }
  const d = (i, j) => Math.hypot((p[i].x - p[j].x) * w, (p[i].y - p[j].y) * h);
  postMessage({
    type: 'pose', t: t0 + origin, ms, face: true, m: Array.from(m),
    mouth: d(13, 14) / d(10, 152),
    pts: [33, 263, 1, 10, 152].flatMap((i) => [p[i].x, p[i].y]),
  });
}

// Times cross threads as epoch milliseconds: workers have their own performance.now() origin.
const now = () => performance.timeOrigin + performance.now();
let origin = 0;
const run = (img, w, h, t) => {
  origin ||= t;
  try { process(img, w, h, t - origin); } catch (e) { postMessage({ type: 'warn', message: String(e) }); }
};

self.onmessage = async ({ data }) => {
  try {
    if (data.type === 'init') await init(data.delegate);
    else if (data.type === 'frame') { origin ||= data.t; run(data.img, data.img.width, data.img.height, data.t); data.img.close(); postMessage({ type: 'idle' }); }
    else if (data.type === 'stream') {
      const reader = data.readable.getReader();
      for (;;) {
        const { value: f, done } = await reader.read();
        if (done) break;
        const t = now();
        let img;
        try { img = await createImageBitmap(f); } finally { f.close(); }
        run(img, img.width, img.height, t);
        img.close();
      }
    }
  } catch (e) { postMessage({ type: 'error', message: e?.message || String(e) }); }
};


