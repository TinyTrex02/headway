import * as THREE from 'three';
import { TYPES, carGeometry, brakeGeometry, pickType } from './cars.js';
import { Builder } from './builder.js';
import { LANE, LANES } from './shading.js';

export const laneX = (i) => (i - (LANES - 1) / 2) * LANE;
export const laneOf = (x) => Math.max(0, Math.min(LANES - 1, Math.round(x / LANE + (LANES - 1) / 2)));
const pick = (a) => a[(Math.random() * a.length) | 0];
const SPEED = [31, 28, 25, 22]; // m/s, left lane fastest

export class Traffic {
  constructor(scene, mat) {
    this.scene = scene; this.mat = mat; this.cars = []; this.oncoming = []; this.free = []; this.nextS = 0;
    const b = new Builder(); b.box(0, 0, 0, 0.3, 0.2, 0.1, '#ffb545', 1); this.blinkGeo = b.build();
    for (let i = 0; i < 12; i++) { const c = this.#make(); c.mesh.rotation.y = Math.PI; c.s = i * 85 - 100; c.v = 28 + Math.random() * 8; this.#dress(c); c.x = -21 + laneX(i % 4); this.oncoming.push(c); }
  }
  #make() {
    const c = this.free.pop() || (() => {
      const mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.mat); mesh.frustumCulled = false;
      const bl = [-1, 1].map(() => { const m = new THREE.Mesh(this.blinkGeo, this.mat); m.frustumCulled = false; m.visible = false; mesh.add(m); return m; });
      const br = new THREE.Mesh(this.blinkGeo, this.mat); br.frustumCulled = false; br.visible = false; mesh.add(br);
      return { mesh, bl, br };
    })();
    this.scene.add(c.mesh); return c;
  }
  #dress(c, type) {
    c.drive = c.cop = null; c.y = 0; c.flat = false; c.mesh.scale.y = 1;
    c.goo?.forEach((m) => m.removeFromParent()); c.goo = [];
    c.type = type || pickType(); const t = TYPES[c.type]; c.w = t.w; c.l = t.l; c.h = t.h; c.br.geometry = brakeGeometry(c.type); c.br.visible = false; c.marked = false; c.burn = 0; c.dip = 0;
    c.mesh.geometry = carGeometry(c.type, pick(t.colors));
    c.bl.forEach((m, i) => { m.position.set((i ? 1 : -1) * (t.w / 2 - 0.05), 0.95, t.l / 2 + 0.03); m.visible = false; });
  }
  reset(dist) {
    for (const c of this.cars) { this.scene.remove(c.mesh); this.free.push(c); }
    this.cars = []; this.nextS = dist + 70;
  }
  #clear(lane, s, l, me, gapF, gapB) {
    return this.cars.every((o) => o === me || (o.lane !== lane && o.to !== lane) || (o.s > s ? o.s - s > gapF + (o.l + l) / 2 : s - o.s > gapB + (o.l + l) / 2));
  }
  // A car something else steers: a police cruiser, or one up on a bridge.
  add(type, o) { const c = this.#make(); this.#dress(c, type); Object.assign(c, { lane: -9, to: -9, v0: 30, blink: 0, think: 1e9, passed: false, hit: 0, honk: 0, spin: 0, shove: 0, air: null }, o); this.cars.push(c); return c; }
  spawn(lane, s, slower = 1, type) {
    const c = this.#make(); this.#dress(c, type);
    if (!this.#clear(lane, s, c.l, null, 9, 9)) { this.scene.remove(c.mesh); this.free.push(c); return null; }
    Object.assign(c, { lane, to: lane, x: laneX(lane), s, v0: SPEED[lane] * (0.9 + Math.random() * 0.2) * slower, blink: 0, think: 1 + Math.random() * 6, passed: false, hit: 0, honk: 0, spin: 0, shove: 0, air: null });
    if (c.l > 7) c.v0 *= 0.9; c.v = c.v0; this.cars.push(c); return c;
  }

  // level 0..1 sets density and how often drivers change lanes.
  update(dt, p, level, time) {
    while (this.nextS < p.s + 430) {
      const block = this.cars.filter((c) => Math.abs(c.s - this.nextS) < 32).length; // never wall off every lane
      if (block < LANES - 2 + (level > 0.6 ? 1 : 0)) this.spawn((Math.random() * LANES) | 0, this.nextS);
      this.nextS += (34 - 17 * level) * (0.6 + Math.random() * 0.9);
    }
    // the road ahead empties toward us at our closing speed, so keep the horizon topped up relative to the traffic
    this.nextS = Math.min(this.nextS + 23 * dt, p.s + 470);
    for (let i = this.cars.length - 1; i >= 0; i--) {
      const c = this.cars[i]; let gap = 1e9, lv = 0;
      if (c.air) { // blown up: tumble over the barrier
        const a = c.air; a.vy -= 11 * dt; a.y += a.vy * dt; c.x += a.vx * dt; c.s += c.v * 0.6 * dt; a.r += dt;
        c.mesh.position.set(c.x, Math.max(-6, a.y), p.s - c.s); c.mesh.rotation.set(a.r * 4, a.r * 2, a.r * a.side * -5);
        if (a.y < -5 || c.s < p.s - 40) { this.scene.remove(c.mesh); this.free.push(c); this.cars.splice(i, 1); } continue;
      }
      if (c.drive) { if (c.s < p.s - 110 || c.s > p.s + 620) { this.scene.remove(c.mesh); this.free.push(c); this.cars.splice(i, 1); } else c.drive(c, dt, p, time); continue; }
      for (const o of this.cars) if (o !== c && !o.air && (o.lane === c.lane || o.to === c.lane || o.lane === c.to || o.to === c.to) && o.s > c.s) { const g = o.s - c.s - (o.l + c.l) / 2; if (g < gap) { gap = g; lv = o.v; } }
      if (p.s > c.s && p.y < 2 && Math.abs(p.x - c.x) < (p.w + c.w) / 2 + 0.2) { const g = p.s - c.s - (p.l + c.l) / 2; if (g < gap) { gap = g; lv = p.v; } }
      // Intelligent Driver Model
      const want = 3 + c.v * 0.9 + (c.v * (c.v - lv)) / 7, acc = 2 * (1 - (c.v / c.v0) ** 4 - (gap < 1e8 ? (want / Math.max(gap, 0.5)) ** 2 : 0));
      c.v = Math.max(0, c.v + Math.max(-9, acc) * dt); c.s += c.v * dt;

      if (c.blink > 0) { c.blink -= dt; if (c.blink <= 0) { if (this.#clear(c.want, c.s, c.l, c, 4, 7) && !this.#cutsOff(c, p)) c.to = c.want; else { c.want = c.lane; } } }
      else if (c.to === c.lane && (c.think -= dt) < 0) {
        c.think = (9 - 5 * level) * (0.6 + Math.random()) ;
        if (gap < 45 || c.honk || Math.random() < 0.35) this.#plan(c, p, c.honk ? 0.35 : 1.5);
        c.honk = 0;
      }
      const tx = laneX(c.to), dx = tx - c.x, vx = Math.sign(dx) * Math.min(2.3, Math.abs(dx) * 1.8);
      c.vx = vx + (c.shove || 0); c.x += vx * dt; if (Math.abs(dx) < 0.12) c.lane = c.to;
      c.x += c.shove ? c.shove * dt : 0; c.shove = (c.shove || 0) * Math.exp(-4 * dt);
      const on = (c.blink > 0 || c.to !== c.lane) && time * 2.6 % 1 < 0.55, dir = Math.sign((c.blink > 0 ? c.want : c.to) - c.lane);
      c.bl[0].visible = on && dir < 0; c.bl[1].visible = on && dir > 0;
      c.spin *= Math.exp(-2 * dt);
      c.mesh.position.set(c.x, 0, p.s - c.s); c.brk = acc < -1.6 ? 0.25 : (c.brk || 0) - dt; c.br.visible = c.brk > 0;
      c.dip += (Math.max(-4, Math.min(2, acc)) * 0.006 - c.dip) * Math.min(1, 6 * dt); // nose dives under braking, body leans in a lane change
      c.mesh.rotation.set(c.dip, -vx / Math.max(8, c.v) + c.spin, vx * 0.014 * Math.min(1, 6 / c.l));
      if (c.s < p.s - 110 || c.s > p.s + 620) { this.scene.remove(c.mesh); this.free.push(c); this.cars.splice(i, 1); }
    }
    for (const c of this.oncoming) {
      c.s -= c.v * dt; if (c.s < p.s - 120) { c.s = Math.max(p.s + 560, ...this.oncoming.map((o) => o.s + 45)); this.#dress(c); }
      c.mesh.position.set(c.x, 0, p.s - c.s);
    }
    if (p.auto) { const w = this.wall(p, 0, 190); if (w) { const c = w[0]; c.v0 = Math.max(c.v0, 44); c.v = Math.min(c.v + 9 * dt, 44); c.blink = 0; c.think = 6; } } // no brakes in this mode, so open a gap
    // someone to look at in the mirror when you slow down
    if (p.v < 30 && this.cars.filter((c) => c.s < p.s - 10).length < 3 && Math.random() < dt * 0.8) { const c = this.spawn((Math.random() * LANES) | 0, p.s - 95); if (c) c.v0 = Math.max(c.v0, p.v + 4); }
  }
  // Would this move put a car right in front of the player with no time to react?
  #cutsOff(c, p) {
    const ds = c.s - p.s, close = p.v - c.v;
    return Math.abs(laneX(c.want) - p.x) < 2.6 && ds > -8 && ds < Math.max(14, close * 1.7 + 8);
  }
  #plan(c, p, delay) {
    const opts = [c.lane - 1, c.lane + 1].filter((l) => l >= 0 && l < LANES && this.#clear(l, c.s, c.l, c, 6, 9));
    if (!opts.length) return; c.want = pick(opts); if (!this.#cutsOff(c, p)) c.blink = delay;
  }
  launch(c, side, vy = 11) { if (c.air) return; c.air = { y: c.y || 0, vy, vx: (side > 0 ? 15 - c.x : -15 - c.x) / 1.9, side, r: 0 }; c.bl[0].visible = c.bl[1].visible = false; }
  // Are all lanes covered by one clump of cars? Returns that clump, front car first.
  wall(p, from, to) {
    const near = this.cars.filter((c) => !c.air && !c.drive && c.s - p.s > from && c.s - p.s < to);
    for (const c of near) {
      const g = near.filter((o) => Math.abs(o.s - c.s) < (o.l + c.l) / 2 + 9), lanes = new Set(g.flatMap((o) => [o.lane, o.to]));
      if (lanes.size === LANES) return g.sort((a, b) => b.s - a.s);
    }
    return null;
  }
  honk(p) {
    for (const c of this.cars) if (c.s > p.s && c.s < p.s + 75 && Math.abs(c.x - p.x) < 2) { c.honk = 1; c.think = Math.min(c.think, 0.12 + Math.random() * 0.25); }
  }
}
