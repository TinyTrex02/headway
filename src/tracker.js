// Camera + worker plumbing. Emits raw head poses.
export class Tracker {
  constructor(video) { this.video = video; this.onPose = () => {}; this.onError = () => {}; this.ms = 0; this.hz = 0; }

  // Load the model ahead of time so pressing Play is instant. CPU by default: it measured faster than
  // the GPU path here and leaves the GPU entirely to the game.
  preload(delegate = 'CPU') {
    if (this.ready) return this.ready;
    // Started from a blob so the worker inherits the page's security policy, even on hosts without custom headers.
    const src = URL.createObjectURL(new Blob([`import ${JSON.stringify(new URL('./tracker-worker.js', import.meta.url).href)};`], { type: 'text/javascript' }));
    const w = this.worker = new Worker(src, { type: 'module' });
    this.ready = new Promise((ok, no) => {
      w.onerror = (e) => no(new Error(e.message || 'Face tracker failed to load'));
      w.onmessage = ({ data }) => {
        if (data.type === 'ready') { this.delegate = data.delegate; ok(); }
        else if (data.type === 'error') { no(new Error(data.message)); if (this.stream) this.onError(data.message); }
        else if (data.type === 'idle') this.busy = false;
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
    this.#pump();
  }

  #pump() {
    const track = this.stream.getVideoTracks()[0];
    track.addEventListener('ended', () => this.onError('The camera was disconnected.'));
    // Fast path: camera frames go straight to the worker and never wait on the main thread.
    if ('MediaStreamTrackProcessor' in window) {
      try {
        const { readable } = new MediaStreamTrackProcessor({ track: track.clone(), maxBufferSize: 1 });
        this.worker.postMessage({ type: 'stream', readable }, [readable]);
        return;
      } catch { /* fall through */ }
    }
    const v = this.video;
    const next = v.requestVideoFrameCallback ? (f) => v.requestVideoFrameCallback(f) : (f) => requestAnimationFrame(f);
    const tick = async () => {
      if (!this.worker) return;
      next(tick);
      if (this.busy || v.readyState < 2) return; // skip, never queue: only the newest frame matters
      this.busy = true;
      try {
        const t = performance.timeOrigin + performance.now(), img = await createImageBitmap(v);
        this.worker.postMessage({ type: 'frame', img, t }, [img]);
      } catch { this.busy = false; }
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
    this.worker?.terminate(); this.worker = this.ready = this.stream = null; this.busy = false;
  }
}
