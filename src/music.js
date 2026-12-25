// Original synthwave loop, generated live. Layers join and the tempo climbs as the stages get nastier.
const N = (m) => 440 * 2 ** ((m - 69) / 12);
const CH = [[45, [57, 60, 64, 71]], [41, [57, 60, 65, 67]], [48, [55, 60, 64, 71]], [43, [55, 59, 62, 69]], [45, [57, 60, 64, 72]], [41, [57, 60, 65, 72]], [38, [57, 62, 65, 69]], [40, [56, 59, 64, 68]]];
const LEAD = [[76, 0, 6], [79, 6, 2], [81, 8, 8], [79, 16, 4], [77, 20, 4], [76, 24, 8], [74, 32, 6], [76, 38, 2], [79, 40, 8], [74, 48, 12], [71, 60, 4], [72, 64, 6], [76, 70, 2], [81, 72, 8], [84, 80, 4], [81, 84, 4], [77, 88, 8], [77, 96, 4], [76, 100, 4], [74, 104, 8], [76, 112, 6], [80, 118, 2], [83, 120, 8]];

export class Music {
  constructor() { this.vol = 0.6; this.stage = 0; this.on = false; this.calm = 0; }
  start(ctx, noise) {
    if (this.ctx) return; const A = this.ctx = ctx; this.noise = noise;
    this.out = A.createGain(); this.out.gain.value = 0; this.lp = A.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 16000; const cp = A.createDynamicsCompressor(); cp.threshold.value = -16;
    this.lp.connect(this.out).connect(cp).connect(A.destination);
    this.duck = A.createGain(); this.duck.connect(this.lp); // everything tonal pumps against the kick
    const dl = A.createDelay(1), fb = A.createGain(), wet = A.createGain(); dl.delayTime.value = 0.39; fb.gain.value = 0.38; wet.gain.value = 0.32; this.echo = A.createGain(); this.echo.connect(dl).connect(fb).connect(dl); dl.connect(wet).connect(this.duck);
    this.step = 0; this.next = A.currentTime + 0.08; this.timer = setInterval(() => this.#run(), 40); this.apply();
  }
  apply() { if (!this.ctx) return; const t = this.ctx.currentTime; this.out.gain.setTargetAtTime(this.on ? this.vol * 0.55 : 0, t, 0.15); this.lp.frequency.setTargetAtTime(this.calm ? 420 : 16000, t, 0.15); }
  set(on, calm) { if (on !== this.on || calm !== this.calm) { this.on = on; this.calm = calm; this.apply(); } }
  #run() {
    const A = this.ctx; if (A.state !== 'running') return; if (this.next < A.currentTime) this.next = A.currentTime + 0.05; // tab was asleep
    while (this.next < A.currentTime + 0.18) { if (this.on) this.#tick(this.next, this.step); this.next += 15 / (102 + this.stage * 6); this.step = (this.step + 1) % 256; }
  }
  #osc(t, f, type, len, g, cut, dest = this.duck, det = 0, echo = 0) {
    const A = this.ctx, o = A.createOscillator(), v = A.createGain(), l = A.createBiquadFilter(); o.type = type; o.frequency.value = f; o.detune.value = det; l.type = 'lowpass'; l.Q.value = 3;
    l.frequency.setValueAtTime(cut, t); l.frequency.exponentialRampToValueAtTime(Math.max(120, cut * 0.35), t + len); v.gain.setValueAtTime(0.0001, t); v.gain.linearRampToValueAtTime(g, t + 0.008); v.gain.setValueAtTime(g, t + len * 0.55); v.gain.exponentialRampToValueAtTime(0.0008, t + len);
    o.connect(l).connect(v).connect(dest); if (echo) v.connect(this.echo); o.start(t); o.stop(t + len + 0.02);
  }
  #hit(t, type, f, len, g) { const A = this.ctx, s = A.createBufferSource(), b = A.createBiquadFilter(), v = A.createGain(); s.buffer = this.noise; b.type = type; b.frequency.value = f; v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(0.001, t + len); s.connect(b).connect(v).connect(this.lp); s.start(t, Math.random()); s.stop(t + len); }
  #tick(t, i) {
    const s = i % 16, bar = (i >> 4) % 8, [root, ch] = CH[bar], S = this.stage, A = this.ctx, second = i >= 128;
    if (s % 4 === 0 || (S >= 3 && s === 14)) { // kick
      const o = A.createOscillator(), v = A.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(44, t + 0.11); v.gain.setValueAtTime(0.85, t); v.gain.exponentialRampToValueAtTime(0.001, t + 0.26); o.connect(v).connect(this.lp); o.start(t); o.stop(t + 0.28);
      this.duck.gain.setValueAtTime(0.42, t); this.duck.gain.linearRampToValueAtTime(1, t + 0.2);
    }
    if (s === 4 || s === 12) { this.#hit(t, 'bandpass', 1800, 0.19, 0.55); this.#hit(t, 'highpass', 5000, 0.09, 0.18); }
    if (S >= 1 ? s % 2 === 0 : s % 4 === 2) this.#hit(t, 'highpass', 8500, s % 4 === 2 ? 0.09 : 0.035, 0.15); if (S >= 4 && s % 2) this.#hit(t, 'highpass', 9500, 0.025, 0.09);
    if (s % 2 === 0) this.#osc(t, N(root - 12 + (s % 8 === 6 ? 12 : 0)), 'sawtooth', 0.17, 0.3, 500 + S * 190); else if (S >= 3) this.#osc(t, N(root - 12), 'square', 0.09, 0.12, 700);
    if (s === 0) for (const n of ch) for (const d of [-9, 9]) this.#osc(t, N(n), 'sawtooth', 15 * 16 / (102 + S * 6) * 1.02, 0.032, 1300, this.duck, d);
    if (S >= 1 || second) this.#osc(t, N(ch[[0, 2, 1, 3, 2, 1, 3, 2][s % 8]] + 12), 'square', 0.11, 0.042, 2200 + S * 300, this.duck, 0, 1);
    if (second || S >= 2) for (const [n, at, len] of LEAD) if (at === i % 128) for (const d of [-7, 7]) this.#osc(t, N(n), 'sawtooth', len * 15 / (102 + S * 6), 0.062, 3200, this.duck, d, 1);
    if (S >= 4 && s === 0 && bar % 4 === 0) this.#hit(t, 'highpass', 4000, 1.2, 0.2);
  }
}
