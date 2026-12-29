import * as THREE from 'three';
import { Builder } from './builder.js';

// A side road: an exit through the barrier, a climb, a high narrow deck, and no far end. You jump back into traffic.
export const EXIT = 72, HW = 3.3;
const TOP = 7, mix = (a, b, k) => a + (b - a) * k, ss = (u, a, b) => { const k = Math.min(1, Math.max(0, (u - a) / (b - a))); return k * k * (3 - 2 * k); };
export const LEN = 540;
export const xc = (u) => mix(mix(12.4, 13.6, ss(u, 60, 120)), 5, ss(u, 425, 522));      // centre line
export const deckY = (u) => TOP * ss(u, EXIT, 185) + 1.3 * Math.max(0, (u - LEN + 16) / 16) ** 2; // height, with a kick at the end
export const slope = (u) => (deckY(u) - deckY(u - 1));

export class Bridge {
  constructor(scene, mat, signMaterial) {
    this.o = new THREE.Group(); scene.add(this.o); const b = new Builder(), T = '#8d6d72', E = '#e8c3a6', E2 = '#c99f92', U_ = '#6d5a78', L = '#fff0dc', step = 6;
    for (let u = 0; u < LEN; u += step) {
      const v = Math.min(LEN, u + step), a = xc(u), c = xc(v), y = deckY(u) + 0.04, w = deckY(v) + 0.04, P = (o, h = 0) => [[a + o, y + h, -u], [c + o, w + h, -v]], low = [a, -50, -u];
      const strip = (o0, h0, o1, h1, col, fx, inside) => { const [p, q] = P(o0, h0), [r, s] = P(o1, h1); b.quad(p, r, s, q, col, fx, inside); };
      strip(-HW, 0, HW, 0, T, 4, low); for (const s of [-1, 1]) strip(s * (HW - 0.75) - 0.07, 0.012, s * (HW - 0.75) + 0.07, 0.012, L, 4, low); if (u % 24 < 12) strip(-0.07, 0.012, 0.07, 0.012, L, 4, low);
      for (const s of [-1, 1]) if (s > 0 || u >= EXIT) { // parapets
        const mid = [a + s * (HW - 0.17), y + 0.4, -u - 3], col = (u / step) % 2 ? E : '#ff7a4c'; strip(s * (HW - 0.34), 0, s * (HW - 0.34), 0.85, col, 0, mid); strip(s * HW, -0.9, s * HW, 0.85, u < EXIT ? E : E2, 0, [a, y, -u - 3]); strip(s * (HW - 0.34), 0.85, s * HW, 0.85, L, 0, low);
      }
      if (u >= EXIT + 24) strip(-HW, -0.9, HW, -0.9, U_, 0, [a, 50, -u]);
      if (u > 160 && u < 440 && u % 42 === 0) b.box(a, (y - 0.9) / 2 - 0.5, -u, 1.5, y + 0.1, 1.5, U_).box(a, y - 1.3, -u, 5.4, 0.8, 1.7, U_);
    }
    for (let i = 0; i < 7; i++) { const u = LEN - 12 - i * 11, y = deckY(u) + 0.07, x = xc(u), y2 = deckY(u + 5) + 0.07, x2 = xc(u + 5); for (const s of [-1, 1]) b.quad([x + s * 1.9, y, -u], [x2, y2, -u - 5], [x2, y2, -u - 3.2], [x + s * 1.9, y, -u + 1.8], '#ffd257', 1, [x, -50, -u]); } // go faster
    const ye = deckY(LEN), xe = xc(LEN); for (let i = 0; i < 9; i++) { const x = xe - 3 + i * 0.75, l = 0.5 + (i * 37 % 10) / 8; b.box(x, ye - 0.3, -LEN - l / 2, 0.6, 0.45, l, i % 2 ? U_ : '#8a7490').rod([x, ye - 0.35, -LEN], [x + 0.2, ye - 0.9, -LEN - l - 1.1], 0.05, 0.04, '#4a3d5c', 0, 5); }
    for (const s of [-1, 1]) { b.box(xe + s * 2.7, ye + 1.5, -LEN + 1, 1, 0.35, 0.12, '#ff5a36').box(xe + s * 2.7, ye + 1.0, -LEN + 1, 0.12, 1.2, 0.12, '#e8c3a6'); }
    for (let i = 0; i < 4; i++) { const z = -EXIT + 1 + i * 1.5, x = 9.55 + i * 0.09; b.rod([x, 0, z], [x, 1.05, z], 0.42, 0.42, i % 2 ? '#ffd257' : '#ff6a45', 0, 10).rod([x, 0.45, z], [x, 0.7, z], 0.43, 0.43, L, 0, 10); } // crash barrels
    for (let i = 0; i < 6; i++) { const z = 118 - i * 24; for (const k of [0, 1.7]) b.quad([4.4 + k, 0.05, z], [6 + k, 0.05, z - 2.6], [6.7 + k, 0.05, z - 2.6], [5.1 + k, 0.05, z], '#ffd257', 1, [5, -50, z]).quad([6 + k, 0.05, z - 2.6], [4.4 + k, 0.05, z - 5.2], [5.1 + k, 0.05, z - 5.2], [6.7 + k, 0.05, z - 2.6], '#ffd257', 1, [5, -50, z]); }
    const m = new THREE.Mesh(b.build(), mat); m.frustumCulled = false; this.o.add(m);
    for (const [t, u] of [['SCENIC ROUTE ↗|300 m', -300], ['BRIDGE OUT ↗|(go anyway)', -70]]) {
      const s = new Builder(); s.rod([9.8, 0, 0], [9.8, 8.6, 0], 0.18, 0.18, '#6f6484').box(6.4, 8.5, 0, 7.4, 0.25, 0.25, '#6f6484').box(6, 7, 0.02, 5.4, 3, 0.12, '#d8562e'); const f = new THREE.Mesh(s.build(), mat); f.frustumCulled = false; f.position.z = -u; this.o.add(f);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 2.8, 4, 1), signMaterial(t, '#d8562e')); face.position.set(6, 7, 0.1 - u); face.frustumCulled = false; this.o.add(face);
    }
    this.s = -1e9; this.next = 1e9; this.end = 1e9;
  }
  // First bridge comes early; none near the finish line.
  reset(s, end = 1e9) { this.s = -1e9; this.next = s + 750; this.end = end; this.fresh = false; }
  covers(s, pad = 0) { return s > this.s - 340 - pad && s < this.s + LEN + 170 + pad; }
  gap(s) { const u = s - this.s; return u > 0 && u < EXIT; }
  update(dist) {
    if (dist > this.s + LEN + 200 && this.next < dist + 1250 && this.next + LEN + 250 < this.end) { this.s = Math.ceil((Math.max(this.next, dist + 1150) - 8) / 12) * 12 + 8; this.next = this.s + LEN + 1300 + Math.random() * 900; this.fresh = true; } // lines up with the barrier panels
    this.o.position.z = dist - this.s; this.o.visible = this.s - dist < 900 && dist - this.s < LEN + 60;
  }
}
