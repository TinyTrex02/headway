// Camera + worker plumbing. Emits raw head poses, and hand positions when asked.
export class Tracker {
  constructor(video) { this.video = video; this.onPose = () => {}; this.onError = () => {}; this.onHand = () => {}; this.ms = 0; this.hz = 0; }

  // Started from a blob so the worker inherits the page's security policy, even on hosts without custom headers.
  #spawn() {
    const src = URL.createObjectURL(new Blob([`import ${JSON.stringify(new URL('./tracker-worker.js', import.meta.url).href)};`], { type: 'text/javascript' }));
    return new Worker(src, { type: 'module' });
  }

  // Load the model ahead of time so pressing Play is instant. CPU by default: it measured faster than
  // the GPU path here and leaves the GPU entirely to the game.
  preload(delegate = 'CPU') {
    if (this.ready) return this.ready;
    const w = this.worker = this.#spawn();
    this.ready = new Promise((ok, no) => {
      w.onerror = (e) => no(new Error(e.message || 'Face tracker failed to load'));
      w.onmessage = ({ data }) => {
        if (data.type === 'ready') { this.delegate = data.delegate; ok(); }
        else if (data.type === 'error') { no(new Error(data.message)); if (this.stream) this.onError(data.message); }
        else if (data.type === 'idle') w.busy = false;
        else if (data.type === 'warn') console.warn(data.message);
        else if (data.type === 'pose') this.#pose(data);
      };
    });
    this.ready.catch(() => { w.terminate(); if (this.worker === w) this.worker = this.ready = null; }); // allow a retry
    w.postMessage({ type: 'init', delegate });
    return this.ready;
  }

  async start(delegate) {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('This browser has no camera access. Open the game in Chrome.');
    const ready = this.preload(delegate);
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 60 }, facingMode: 'user' },
      });
      this.video.srcObject = this.stream;
      await Promise.all([this.video.play(), ready]);
    } catch (e) { this.stop(); throw e; }
    this.stream.getVideoTracks()[0].addEventListener('ended', () => this.onError('The camera was disconnected.'));
    this.#pump(this.worker);
  }

  // Hand tracking loads the first time it is wanted, and rests whenever it isn't.
  setHand(on) {
    if (this.handOn === on || (on && !this.stream)) return; this.handOn = on;
    if (this.hand) { this.hand.postMessage({ type: 'active', on }); return; }
    if (!on) return;
    const w = this.hand = this.#spawn();
    const fail = (m) => { console.warn('Hand tracking:', m); w.terminate(); if (this.hand === w) { this.hand = null; this.onHandError?.(); } };
    w.onerror = (e) => fail(e.message);
    w.onmessage = ({ data }) => {
      if (data.type === 'ready') this.#pump(w);
      else if (data.type === 'idle') w.busy = false;
      else if (data.type === 'error') fail(data.message);
      else if (data.type === 'hand') { this.handMs = data.ms; this.onHand({ ...data, t: data.t - performance.timeOrigin }); }
    };
    w.postMessage({ type: 'init', task: 'hand', delegate: 'CPU' });
  }

  #pump(w) {
    if (!this.stream) return; const track = this.stream.getVideoTracks()[0];
    // Fast path: camera frames go straight to the worker and never wait on the main thread.
    if ('MediaStreamTrackProcessor' in window) {
      try {
        const { readable } = new MediaStreamTrackProcessor({ track: track.clone(), maxBufferSize: 1 });
        w.postMessage({ type: 'stream', readable }, [readable]);
        return;
      } catch { /* fall through */ }
    }
    const v = this.video;
    const next = v.requestVideoFrameCallback ? (f) => v.requestVideoFrameCallback(f) : (f) => requestAnimationFrame(f);
    const tick = async () => {
      if (w !== this.worker && w !== this.hand) return;
      next(tick);
      if (w.busy || v.readyState < 2) return; // skip, never queue: only the newest frame matters
      w.busy = true;
      try {
        const t = performance.timeOrigin + performance.now(), img = await createImageBitmap(v);
        w.postMessage({ type: 'frame', img, t }, [img]);
      } catch { w.busy = false; }
    };
    next(tick);
  }

  #pose(d) {
    const t = d.t - performance.timeOrigin;
    this.ms += (d.ms - this.ms) * 0.1;
    if (this.last) this.hz += (1000 / Math.max(1, t - this.last) - this.hz) * 0.05;
    this.last = t;
    if (!d.face) { this.onPose({ t, face: false }); return; }
    const m = d.m, deg = 180 / Math.PI;
    // Camera space: +x is the image's right (the player's left), +y up, +z toward the camera. Units cm.
    this.onPose({
      t, face: true, mouth: d.mouth, pts: d.pts,
      roll: Math.atan2(-m[4], m[5]) * deg,     // + = head tilted to the player's right
      yaw: Math.atan2(-m[8], m[10]) * deg,     // + = looking to the player's right
      pitch: Math.asin(Math.max(-1, Math.min(1, m[9]))) * deg, // + = looking up
      x: -m[12], y: m[13], z: m[14],           // + = right / up / closer to the screen
    });
  }

  stop() {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.worker?.terminate(); this.hand?.terminate(); this.worker = this.hand = this.ready = this.stream = null; this.handOn = false;
  }
}
