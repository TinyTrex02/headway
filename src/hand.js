import { OneEuro } from './head.js';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// Your pointing finger as a crosshair. Wherever you first point becomes the middle of the road, so it works
// with either hand, held anywhere the camera can see. From there it moves like a mouse.
export class HandAim {
  constructor() { this.fx = new OneEuro(2.2, 9); this.fy = new OneEuro(2.2, 9); this.sens = 1; this.reset(); }
  reset() { this.x = 0; this.y = 0.12; this.on = false; this.hits = 0; this.goodAt = -1e9; this.seenAt = -1e9; this.right = true; this.lastT = 0; }
  push(d, headX) {
    const now = performance.now(); if (d.hand) { this.seenAt = now; this.pts = d.pts; }
    if (!d.point) { this.hits = 0; return; }
    if (now - this.goodAt > 450) { this.fx.reset(); this.fy.reset(); this.ax = null; }
    const dt = clamp((d.t - this.lastT) / 1000, 0.008, 0.2); this.lastT = d.t; this.goodAt = now;
    this.fx.push(1 - d.x, dt); this.fy.push(1 - d.y, dt); // mirrored, up is positive
    if (++this.hits < 2) return; // one odd frame is not a decision to aim
    if (this.ax === null) { this.ax = this.fx.v; this.ay = this.fy.v; this.x = 0; this.y = 0.12; this.right = 1 - d.x > (headX ?? 0.5); }
  }
  update() {
    const now = performance.now(); this.on = this.ax != null && now - this.goodAt < 450; if (!this.on) return;
    const age = (now - this.lastT) / 1000, gx = 5.2 * this.sens, gy = 4.4 * this.sens, x = (this.fx.at(age) - this.ax) * gx, y = 0.12 + (this.fy.at(age) - this.ay) * gy;
    this.x = clamp(x, -0.92, 0.92); this.y = clamp(y, -0.35, 0.7);
    this.ax += (x - this.x) / gx; this.ay += (y - this.y) / gy; // pushing past the edge drags the centre along
  }
}
