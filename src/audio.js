// All sound is synthesised; there are no audio files.
export class Sound {
  constructor() { this.muted = false; }
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const A = this.ctx = new AudioContext({ latencyHint: 'interactive' });
    const out = this.out = A.createGain(); out.gain.value = 0.55; const comp = A.createDynamicsCompressor(); out.connect(comp).connect(A.destination);
    const len = A.sampleRate * 2, buf = this.noise = A.createBuffer(1, len, A.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    // engine: detuned saws through a load-dependent low-pass
    this.eng = A.createGain(); this.eng.gain.value = 0; this.lp = A.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.Q.value = 2;
    this.osc = [['sawtooth', 1, 0.5], ['sawtooth', 1.008, 0.4], ['square', 0.5, 0.35], ['triangle', 2, 0.2]].map(([type, r, g]) => {
      const o = A.createOscillator(), v = A.createGain(); o.type = type; v.gain.value = g; o.connect(v).connect(this.lp); o.start(); return { o, r };
    });
    this.lp.connect(this.eng).connect(out);
    this.wind = this.#loop('bandpass', 700, 0.6); this.tyre = this.#loop('lowpass', 220, 0.8);
    this.hornG = A.createGain(); this.hornG.gain.value = 0; const hf = A.createBiquadFilter(); hf.type = 'lowpass'; hf.frequency.value = 2400;
    for (const f of [392, 494]) { const o = A.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(hf); o.start(); } hf.connect(this.hornG).connect(out);
  }
  #loop(type, f, q) {
    const s = this.ctx.createBufferSource(), b = this.ctx.createBiquadFilter(), g = this.ctx.createGain(); s.buffer = this.noise; s.loop = true;
    b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(this.out); s.start(); return { b, g };
  }
  set(on, { rpm, v, load, steer }) {
    if (!this.ctx) return; const t = this.ctx.currentTime, k = 0.05, m = on && !this.muted ? 1 : 0, f = 38 + rpm * 105;
    for (const { o, r } of this.osc) o.frequency.setTargetAtTime(f * r, t, k);
    this.lp.frequency.setTargetAtTime(260 + rpm * 900 + load * 700, t, k); this.eng.gain.setTargetAtTime(m * (0.13 + load * 0.08), t, k);
    this.wind.g.gain.setTargetAtTime(m * Math.min(0.3, (v / 75) ** 2 * 0.34), t, k); this.wind.b.frequency.setTargetAtTime(450 + v * 14, t, k);
    this.tyre.g.gain.setTargetAtTime(m * (0.12 + Math.abs(steer) * 0.12) * Math.min(1, v / 25), t, k);
  }
  horn(on) { if (this.ctx) this.hornG.gain.setTargetAtTime(on && !this.muted ? 0.11 : 0, this.ctx.currentTime, 0.012); }
  #burst(dur, type, f0, f1, gain, pan = 0) {
    if (!this.ctx || this.muted) return; const A = this.ctx, t = A.currentTime, s = A.createBufferSource(), b = A.createBiquadFilter(), g = A.createGain(), p = A.createStereoPanner();
    s.buffer = this.noise; b.type = type; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + dur); p.pan.value = pan;
    g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(gain, t + dur * 0.15); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(b).connect(g).connect(p).connect(this.out); s.start(t, Math.random()); s.stop(t + dur);
  }
  whoosh(pan) { this.#burst(0.4, 'bandpass', 1500, 300, 0.9, pan); }
  crash(big) { this.#burst(big ? 1.3 : 0.45, 'lowpass', big ? 3800 : 2200, 90, big ? 2.6 : 1.3); if (big) this.#burst(0.8, 'highpass', 3500, 6500, 0.5); }
  boom(pan) { this.#burst(1.1, 'lowpass', 1400, 50, 3.2, pan); this.#burst(0.25, 'highpass', 2500, 900, 0.7, pan); }
  splat() { this.#burst(0.28, 'lowpass', 1500, 160, 2.2); }
  thud(pan, near) { this.#burst(0.2, 'lowpass', 900, 120, 1.8 * near, pan); }
  tick(n) { this.#burst(0.05, 'bandpass', 2400, 900, 1.5); this.tone(n > 2 ? 1760 : 620 + n * 170, n > 2 ? 0.22 : 0.07, 0.17); }
  launch() { this.#burst(0.22, 'lowpass', 900, 60, 2.6); this.#burst(1.3, 'bandpass', 3200, 260, 2.4); }
  reload() { this.#burst(0.05, 'bandpass', 1500, 700, 1.1); setTimeout(() => this.#burst(0.08, 'bandpass', 700, 300, 1.5), 90); }
  take(k) { ({ repair: [523, 659, 784], shield: [440, 660, 990], rocket: [330, 392, 587] })[k].forEach((f, i) => setTimeout(() => this.tone(f, 0.16, 0.15), i * 60)); }
  shatter() { this.#burst(0.5, 'highpass', 6500, 2400, 1.1); [1900, 1430, 1100].forEach((f, i) => setTimeout(() => this.tone(f, 0.18, 0.09), i * 45)); }
  gun(pan) { this.#burst(0.07, 'bandpass', 1500, 260, 1.5, pan); }
  crunch() { this.#burst(0.32, 'lowpass', 1300, 70, 2.8); this.#burst(0.16, 'bandpass', 2600, 700, 0.8); }
  siren(on) {
    if (!this.ctx) return; const A = this.ctx; if (!this.wail) { const o = A.createOscillator(), l = A.createOscillator(), d = A.createGain(), f = A.createBiquadFilter(), g = this.wail = A.createGain(); o.type = 'square'; o.frequency.value = 860; l.frequency.value = 1.6; d.gain.value = 270; f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 0.8; g.gain.value = 0; l.connect(d).connect(o.frequency); o.connect(f).connect(g).connect(this.out); o.start(); l.start(); }
    this.wail.gain.setTargetAtTime(on && !this.muted ? 0.055 : 0, A.currentTime, 0.2);
  }
  rotor(k) {
    if (!this.ctx) return; const A = this.ctx; if (!this.chop) { this.chop = this.#loop('lowpass', 260, 1.5); const l = A.createOscillator(), d = A.createGain(), v = A.createGain(); l.type = 'sawtooth'; l.frequency.value = 12.5; d.gain.value = 0.5; v.gain.value = 0.5; this.chop.g.disconnect(); this.chop.g.connect(v).connect(this.out); l.connect(d).connect(v.gain); l.start(); }
    this.chop.g.gain.setTargetAtTime(this.muted ? 0 : k * 1.5, A.currentTime, 0.15);
  }
  toss() { this.#burst(0.5, 'bandpass', 500, 1800, 0.7); }
  jet() { this.#burst(0.9, 'bandpass', 2600, 380, 2.2); }
  screech() { if (!this.ctx || this.muted) return; const A = this.ctx, t = A.currentTime, g = A.createGain(); g.gain.setValueAtTime(0.09, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.9); g.connect(this.out);
    for (const f of [880, 1190, 1320]) { const o = A.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * 0.8, t + 0.9); o.connect(g); o.start(t); o.stop(t + 0.9); } }
  fanfare() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => setTimeout(() => this.tone(f, 0.35, 0.16), i * 130)); }
  tone(f, dur = 0.12, gain = 0.14) {
    if (!this.ctx || this.muted) return; const A = this.ctx, t = A.currentTime, o = A.createOscillator(), g = A.createGain(); o.type = 'triangle'; o.frequency.value = f;
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(g).connect(this.out); o.start(t); o.stop(t + dur);
  }
}
