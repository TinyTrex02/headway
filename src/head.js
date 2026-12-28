// Turns raw poses into steady, latency-compensated controls.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// One Euro filter: heavy smoothing when still, almost none when moving fast.
export class OneEuro {
  constructor(minCut, beta) { this.minCut = minCut; this.beta = beta; this.reset(); }
  reset() { this.v = null; this.d = 0; }
  push(x, dt) {
    if (this.v === null) { this.v = x; return; }
    const a = (c) => 1 / (1 + 1 / (2 * Math.PI * c * dt));
    this.d += ((x - this.v) / dt - this.d) * a(5);
    this.v += (x - this.v) * a(this.minCut + this.beta * Math.abs(this.d));
  }
  // Extrapolate to "now" to hide camera and inference delay.
  at(age) { return this.v === null ? 0 : this.v + this.d * Math.min(age, 0.07) * 0.75; }
}

const AXES = { roll: [1.6, 0.05], yaw: [1.3, 0.04], pitch: [1.0, 0.03], x: [1.6, 0.12], y: [1.2, 0.1], z: [0.9, 0.06] };
export const MODES = {
  natural: { label: 'Tilt + lean', f: (p) => p.roll / 24 + p.x / 15 },
  tilt: { label: 'Tilt only', f: (p) => p.roll / 19 },
  turn: { label: 'Turn head', f: (p) => p.yaw / 24 },
};

export class HeadInput {
  constructor() {
    this.f = Object.fromEntries(Object.entries(AXES).map(([k, a]) => [k, new OneEuro(...a)]));
    this.neutral = { roll: 0, yaw: 0, pitch: 0, x: 0, y: 0, z: -50, mouth: 0.02 };
    this.pose = { roll: 0, yaw: 0, pitch: 0, x: 0, y: 0, z: 0 };
    this.mode = 'natural'; this.sens = 1; this.pedalSens = 1; this.dead = 0.08; this.shakeAt = -1e9; this.turns = []; this.ext = 0; this.dir = 0;
    this.steer = 0; this.lean = 0; this.mouthOpen = false; this.mouth = 0;
    this.lastT = 0; this.seenAt = -1e9; this.presence = 0; this.cal = null; this.lag = 0;
  }
  push(p) {
    if (!p.face) return;
    if (p.t - this.seenAt > 400) for (const k in this.f) this.f[k].reset();
    const dt = clamp((p.t - this.lastT) / 1000, 0.004, 0.2);
    this.lastT = this.seenAt = p.t; this.pts = p.pts;
    for (const k in this.f) this.f[k].push(p[k], dt);
    this.mouth = p.mouth;
    const o = p.mouth - this.neutral.mouth;
    this.mouthOpen = this.mouthOpen ? o > 0.055 : o > 0.09;
    this.lag += (performance.now() - p.t - this.lag) * 0.1;
    this.cal?.push(p);
    this.#shake(p.t);
  }
  // Shaking your head "no": three quick changes of direction.
  #shake(t) {
    const y = this.f.yaw.v;
    if (!this.dir) { if (Math.abs(y - this.ext) > 7) { this.dir = Math.sign(y - this.ext); this.ext = y; } return; }
    if ((y - this.ext) * this.dir > 0) this.ext = y;
    else if (Math.abs(y - this.ext) > 7) { this.dir = -this.dir; this.ext = y; this.turns.push(t); this.turns = this.turns.filter((q) => t - q < 1300); if (this.turns.length >= 3) { this.shakeAt = t; this.turns = []; } }
  }
  visible(now = performance.now()) { return now - this.seenAt < 350; }

  beginCalibration() { this.cal = []; }
  // 0..1 progress. Needs a steady second; movement restarts the window.
  calibrate() {
    const c = this.cal; if (!c) return 1;
    const now = performance.now();
    while (c.length && now - c[0].t > 900) c.shift();
    if (c.length < 8) return 0;
    const spread = (k) => { let a = 1e9, b = -1e9; for (const p of c) { a = Math.min(a, p[k]); b = Math.max(b, p[k]); } return b - a; };
    if (spread('roll') > 5 || spread('x') > 3 || spread('yaw') > 8) { c.splice(0, c.length >> 1); return 0; }
    const span = (c.at(-1).t - c[0].t) / 780;
    if (span < 1) return span;
    for (const k in this.neutral) { const s = c.map((p) => p[k]).sort((a, b) => a - b); this.neutral[k] = s[s.length >> 1]; }
    this.cal = null; return 1;
  }

  update(dt) {
    const now = performance.now(), age = (now - this.lastT) / 1000, seen = this.visible(now);
    this.presence += ((seen ? 1 : 0) - this.presence) * (1 - Math.exp(-dt * (seen ? 10 : 5)));
    const k = 1 - Math.exp(-dt * 80); // only bridges the gap between camera frames
    for (const a in this.pose) this.pose[a] += (((this.f[a].v === null ? 0 : this.f[a].at(age) - this.neutral[a]) * this.presence) - this.pose[a]) * k;
    const raw = MODES[this.mode].f(this.pose) * this.sens, m = Math.max(0, Math.abs(raw) - this.dead) / (1 - this.dead);
    this.steer = Math.sign(raw) * Math.pow(Math.min(1, m), 1.3);
    // Pedal: a small nudge toward the screen and a slight nod add up, so neither has to be big.
    // Steering hard needs a clearer nudge, because tilting drags the head forward a little.
    const go = (this.pose.z / 5.5 - this.pose.pitch / 15) * this.pedalSens, pd = 0.2 + this.dead + 0.15 * Math.abs(this.steer);
    this.lean = clamp(Math.sign(go) * Math.max(0, Math.abs(go) - pd) / (1.1 - pd), -1, 1);
    // People slouch. While the pedal is at rest, let neutral follow slowly.
    if (seen && !this.lean && !this.cal) for (const a of ['z', 'pitch']) this.neutral[a] += this.pose[a] * Math.min(1, dt / 14);
  }
}
