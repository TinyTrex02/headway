import * as THREE from 'three';
import { Builder } from './builder.js';
import { U } from './shading.js';

const R = Math.random, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (r, dt) => 1 - Math.exp(-r * dt);
const START = 3, NEAR = 12, FAR = 210, FWD = new THREE.Vector3(0, 0, -1);
let r_ = 1;
const E = new THREE.Euler(), D = new THREE.Vector3(), Q = new THREE.Quaternion(), M4 = new THREE.Matrix4(), S = new THREE.Vector3(), P = new THREE.Vector3();

// A pool of identical bits drawn in one call: smoke, sparks, wreckage.
class Bits {
  constructor(scene, mat, geo, n) {
    geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(n), 1));
    this.m = new THREE.InstancedMesh(geo, mat, n); this.m.frustumCulled = false; this.m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(this.m);
    this.a = Array.from({ length: n }, () => ({ t: 1, T: 0 })); this.i = 0; this.clear();
  }
  clear() { for (const q of this.a) q.t = q.T = 0; this.live = true; this.update(0, 0); }
  add(x, y, s, vx, vy, vs, r, T, g = 0, grow = 0) { Object.assign(this.a[this.i++ % this.a.length], { x, y, s, vx, vy, vs, r, T, g, grow, t: 0, a: R() * 6, b: R() * 6, w: (R() - 0.5) * 16 }); this.live = true; }
  update(dt, ps) {
    if (!this.live) return; let any = false;
    this.a.forEach((q, i) => {
      if (q.t >= q.T) { this.m.setMatrixAt(i, M4.makeScale(0, 0, 0)); return; }
      any = true; q.t += dt; q.vy -= q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.s += q.vs * dt;
      if (q.g && q.y < 0.1) { q.y = 0.1; q.vy *= -0.4; q.vx *= 0.7; q.vs *= 0.7; } if (q.g) { q.a += q.w * dt; q.b += q.w * 0.7 * dt; }
      const k = clamp(q.t / q.T, 0, 1), r = q.r * (q.grow ? (1 + q.grow * Math.sqrt(k)) * Math.min(1, (1 - k) * 2.2) : Math.min(1, (1 - k) * 3));
      if (!q.g) r_ = clamp((q.s - ps - 7) / 22, 0, 1); else r_ = 1; // smoke thins out near you, so you can always see the road
      E.set(q.a, q.b, 0); this.m.setMatrixAt(i, M4.compose(P.set(q.x, q.y, ps - q.s), Q.setFromEuler(E), S.setScalar(Math.max(0, r * r_))));
    });
    this.live = any; this.m.instanceMatrix.needsUpdate = true;
  }
}

// Point, one tick, gone. Rockets are limited, so the skill is choosing when. The faster you drive, the tighter the circle.
export const MAX = 5;
export class Launcher {
  constructor(scene, mat, traffic, chaos, hooks) {
    Object.assign(this, { scene, mat, traffic, chaos, hooks }); const ico = (c, fx) => { const b = new Builder(); b.geom(new THREE.IcosahedronGeometry(1, 1), c, fx); return b.build(); };
    this.smoke = new Bits(scene, mat, ico('#efe0dc', 0), 150); this.soot = new Bits(scene, mat, ico('#5b4a63', 0), 70); this.sparks = new Bits(scene, mat, ico('#ffb03c', 1), 60);
    let b = new Builder(); b.box(0, 0, 0, 1, 0.25, 0.7, '#3b3150'); this.scrap = new Bits(scene, mat, b.build(), 36);
    b = new Builder(); b.rod([0, 0, 0.5], [0, 0, -0.42], 0.13, 0.13, '#fff1e2', 0, 10).rod([0, 0, -0.42], [0, 0, -0.85], 0.13, 0.015, '#ff4b33', 0, 10).rod([0, 0, 0.12], [0, 0, 0.02], 0.134, 0.134, '#ff4b33', 0, 10).box(0, 0, 0.4, 0.62, 0.03, 0.24, '#3b3150').box(0, 0, 0.4, 0.03, 0.62, 0.24, '#3b3150');
    b.rod([0, 0, 0.5], [0, 0, 1.25], 0.12, 0.01, '#ffd257', 1, 8).rod([0, 0, 0.5], [0, 0, 0.85], 0.07, 0.01, '#ffffff', 1, 8); this.geo = b.build();
    b = new Builder(); b.geom(new THREE.TorusGeometry(1, 0.035, 4, 40).rotateX(Math.PI / 2), '#fff0d0', 1); const ring = b.build();
    b = new Builder(); const n = 18, rim = Array.from({ length: n }, (_, i) => { const r = i % 2 ? 1 : 0.62 + R() * 0.25, a = i / n * 6.2832; return [Math.cos(a) * r, 0, Math.sin(a) * r]; }); rim.forEach((p, i) => b.tri([0, 0, 0], p, rim[(i + 1) % n], '#4b3a49', 4)); const scorch = b.build();
    const pool = (g, k) => Array.from({ length: k }, () => { const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.visible = false; scene.add(m); return { m, t: 9 }; });
    this.rings = pool(ring, 3); this.marks = pool(scorch, 5); this.ri = this.mi = 0;
    b = new Builder(); b.box(0, 0, 0, 0.025, 0.025, 1, '#ffe6cf', 1); this.wind = new THREE.InstancedMesh(b.build(), mat, 22); this.wind.geometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(22), 1)); this.wind.frustumCulled = false; scene.add(this.wind);
    this.streaks = Array.from({ length: 22 }, (_, i) => ({ x: (i % 2 ? 1 : -1) * (3.5 + R() * 6), y: 0.4 + R() * 4.5, z: -R() * 90 }));
    this.rockets = []; this.extra = () => []; this.reset();
  }
  reset() {
    for (const r of this.rockets) this.scene.remove(r.m); this.rockets = []; this.target = null; this.lock = 0; this.tick = 0; this.err = 0; this.ammo = START; this.cool = 0; this.up = 0; this.flash = 0; this.slow = 0; this.kick = 0; this.shot = 0; this.hit = 0;
    for (const q of [...this.rings, ...this.marks]) q.m.visible = false; for (const k of ['smoke', 'soot', 'sparks', 'scrap']) this[k].clear();
  }
  // Where a car is on screen, in the same -1..1 space as the crosshair, plus its half-size.
  screen(c, cam) {
    const z = c.mesh.position.z, d = -z, b = U.uBend.value, x = c.x + b.x * d * d, y = (c.fly ? c.y : (c.y || 0) + c.h / 2) + b.y * d * d; if (d < 2) return null;
    P.set(x, y, z).project(cam); const f = 1 / Math.tan(cam.fov * Math.PI / 360) / d; return { x: P.x, y: P.y, h: Math.max(c.h, 1.2) * 0.5 * f, w: c.w * 0.5 * f / cam.aspect, d: c.s };
  }
  // aim: { on, x, y }. Radii are in screen heights so they are round on any window.
  aim(dt, aim, p, cam) {
    this.up += ((aim.on ? 1 : 0) - this.up) * ease(aim.on ? 12 : 5, dt); this.cool -= dt;
    const R0 = this.radius = 0.15 - 0.055 * clamp((p.v - 30) / 45, 0, 1); let best = null, bs = 1e9;
    const reach = (c, k) => { const q = this.screen(c, cam); if (!q) return null; const dx = Math.max(0, Math.abs(q.x - aim.x) - q.w) * cam.aspect, dy = Math.max(0, Math.abs(q.y - aim.y) - q.h); q.e = Math.hypot(dx, dy) / (R0 * k); return q; };
    const ok = (c) => !c.air && !c.falling && (!c.marked || c.fly) && c.s - p.s > NEAR && c.s - p.s < FAR;
    if (aim.on && this.ammo && this.cool <= 0) for (const c of [...this.traffic.cars, ...this.extra()]) if (ok(c)) {
      const q = reach(c, c === this.target ? 1.45 : 1); if (!q || q.e > 1) continue; // a little sticky once you have one
      const s = q.e + (c.s - p.s) / 500 - (c.fly || c.cop ? 0.3 : 0) - (c === this.target ? 0.45 : 0); if (s < bs) { bs = s; best = c; best.q = q; }
    }
    if (best !== this.target) { this.target = best; this.lock = this.tick = this.err = 0; if (best) this.hooks.tick(0); }
    if (!best) return;
    const need = 0.22 + (best.s - p.s) / 1500; // just long enough that sweeping past a car doesn't waste a rocket
    this.lock += dt / need; this.err += best.q.e * dt / need;
    if (this.lock >= 1) { this.hooks.tick(3); this.fire(best, p, this.err < 0.22); }
  }
  fire(c, p, clean) {
    this.ammo--; this.cool = 0.7; this.target = null; this.lock = this.tick = 0; this.shot = 1; this.kick = 1; c.marked = true;
    const m = new THREE.Mesh(this.geo, this.mat), side = this.ammo % 2 ? 1 : -1; m.frustumCulled = false; this.scene.add(m);
    this.rockets.push({ m, c, clean, t: 0, x: p.x + side * 0.12, y: 1.15 + (p.y || 0), s: p.s + 1.9, vx: side * 1.5, vy: 4.2, vs: p.v + 16, trail: 0, far: c.s - p.s, spin: R() * 6 }); this.hooks.fire();
    for (let i = 0; i < 10; i++) this.smoke.add(p.x + (R() - 0.5), 1 + (p.y || 0) + R() * 0.3, p.s + 2.2, (R() - 0.5) * 5, R() * 1.5, p.v + 4 + R() * 6, 0.1 + R() * 0.1, 0.5 + R() * 0.3, 0, 2.5);
  }
  #fly(r, h, p) {
    r.t += h; const c = r.c, live = c.fly ? !c.dead && !c.falling : this.traffic.cars.includes(c) && !c.air, boost = clamp((r.t - 0.14) * 3, 0, 1), sp = p.v + 16 + 95 * boost;
    if (live) { r.tx = c.x; r.ts = c.s; r.tv = c.v; r.ty = c.fly ? c.y : (c.y || 0) + 0.8; } else r.ts += (r.tv || 0) * h;
    const d = r.ts - r.s, eta = clamp(d / Math.max(20, sp - r.tv), 0, 2); // comes over the top of traffic, then dives
    D.set(r.tx - r.x, r.ty + (c.fly ? 0 : clamp((d - 12) * 0.07, 0, 3.4)) - r.y, Math.max(1, d + r.tv * eta)); const n = D.length(), k = ease(3 + 16 * boost + (d < 30 ? 10 : 0), h);
    r.vx += (D.x / n * sp * 1.6 - r.vx) * k; r.vy += (D.y / n * sp * 1.6 - r.vy) * k; r.vs += (sp - r.vs) * ease(9, h);
    if (r.t < 0.14) r.vy -= 6 * h; r.x += r.vx * h; r.y = Math.max(0.35, r.y + r.vy * h); r.s += r.vs * h;
    for (const q of this.traffic.cars) if (!q.air && Math.abs(q.s - r.s) < q.l / 2 + 0.6 && Math.abs(q.x - r.x) < q.w / 2 + 0.25 && r.y < (q.y || 0) + q.h + 0.25 && r.y > (q.y || 0) - 1) return this.#boom(r, q, p);
    if (live && r.s > c.s && Math.abs(r.x - c.x) < 3) return this.#boom(r, c, p);
    if (r.t > 5 || r.s > r.ts + 25) { this.chaos.explode(r.x, r.y, r.s, 0.7); return false; }
    return true;
  }
  #shrapnel(x, y, s, v, big) {
    for (let i = 0; i < 26; i++) { const a = R() * 6.28, q = 5 + R() * 15; this.sparks.add(x, y, s, Math.cos(a) * q, 4 + R() * 11, v * 0.7 + Math.sin(a) * q, 0.06 + R() * 0.1, 0.5 + R() * 0.7, 16); }
    for (let i = 0; i < 14; i++) { const a = R() * 6.28, q = 3 + R() * 9; this.scrap.add(x, y, s, Math.cos(a) * q, 5 + R() * 9, v * 0.6 + Math.sin(a) * q, 0.2 + R() * 0.45, 1.6 + R(), 16); }
    for (let i = 0; i < 16; i++) this.soot.add(x + (R() - 0.5) * 3, y + R() * 2, s + (R() - 0.5) * 3, (R() - 0.5) * 4, 3 + R() * 5, v * 0.25 + (R() - 0.5) * 5, (0.5 + R() * 0.7) * big, 1.1 + R() * 0.9, 0, 1.3);
  }
  #ground(x, s, v) { const o = this.rings[this.ri++ % 3]; Object.assign(o, { x, s, v: v * 0.5, t: 0 }); const k = this.marks[this.mi++ % 5]; Object.assign(k, { x, s, t: 0 }); k.m.rotation.y = R() * 6; k.m.scale.set(2.6, 1, 3.4); }
  // The helicopter coming down.
  wreck(x, s, p) { this.chaos.explode(x, 1, s, 3); this.#shrapnel(x, 1.5, s, p.v * 0.8, 1.6); this.#shrapnel(x, 3, s, p.v * 0.9, 1.3); this.#ground(x, s, p.v); this.flash = 1.3; this.slow = 0.6; this.hit = 1; }
  #boom(r, c, p) {
    r.c.marked = false; const d = c.s - p.s;
    if (c.fly) { this.chaos.explode(c.x, c.y - 0.5, c.s, 1.3); this.#shrapnel(c.x, c.y, c.s, p.v, 1); this.flash = 0.6; this.slow = 0.14; this.hit = 1; c.hurt(); this.hooks.hit({ fly: true, n: 1, d: r.far, near: 0.6 }); return false; }
    const old = new Set(this.traffic.cars.filter((q) => q.air)), mouth = this.chaos.att?.c === c;
    const big = 1.5 + clamp(d / 110, 0, 1); this.chaos.explode(c.x, 0.9 + (c.y || 0), c.s, big); this.traffic.launch(c, Math.sign(c.x) || 1); const gone = this.traffic.cars.filter((q) => q.air && !old.has(q)), n = gone.length, cops = gone.filter((q) => q.cop).length;
    for (const q of this.traffic.cars) if (q.air) q.burn = 1.6;
    this.#shrapnel(c.x, 1 + (c.y || 0), c.s, c.v, big * 0.7); if (!c.y) this.#ground(c.x, c.s, c.v);
    const near = clamp(1 - d / 220, 0.15, 1); this.flash = near; if (d < 110) this.slow = 0.22; this.hit = 1;
    this.hooks.hit({ n, cops, d: r.far, clean: r.clean && c === r.c, wrong: c !== r.c, mouth, near }); return false;
  }
  update(dt, p) {
    const n = Math.max(1, Math.ceil(dt * 180)), h = dt / n;
    this.rockets = this.rockets.filter((r) => {
      for (let i = 0; i < n; i++) if (!this.#fly(r, h, p)) { r.c.marked = false; this.scene.remove(r.m); return false; }
      const wob = Math.sin(r.t * 17 + r.spin) * 0.16 * clamp((r.ts - r.s) / 60, 0, 1), wy = Math.cos(r.t * 17 + r.spin) * 0.12 * clamp((r.ts - r.s) / 60, 0, 1);
      r.m.position.set(r.x + wob, r.y + wy, p.s - r.s); D.set(r.vx, r.vy, -Math.max(20, r.vs - p.v)).normalize(); r.m.quaternion.setFromUnitVectors(FWD, D); r.m.scale.setScalar(1.25 + clamp((r.s - p.s) / 90, 0, 1));
      for (r.trail += dt * 95; r.trail > 1; r.trail--) { const b = R(); this.smoke.add(r.x + wob, r.y + wy, r.s - 0.8 - b * r.vs * dt, (R() - 0.5) * 0.9, 0.3 + R() * 0.5, p.v * 0.35, 0.15 + R() * 0.08, 0.65 + R() * 0.45, 0, 2.4); }
      return true;
    });
    for (const c of this.traffic.cars) if (c.air && c.burn > 0) { c.burn -= dt; if (c.air.y > -1) { this.soot.add(c.x, Math.max(0.3, c.air.y) + 0.6, c.s, 0, 1.5, c.v * 0.3, 0.4 + R() * 0.3, 0.8, 0, 1); if (R() < 0.5) this.sparks.add(c.x, Math.max(0.3, c.air.y) + 0.6, c.s, (R() - 0.5) * 3, 2, c.v * 0.4, 0.22, 0.3); } }
    for (const k of ['smoke', 'soot', 'sparks', 'scrap']) this[k].update(dt, p.s);
    for (const o of this.rings) { o.t += dt; const k = o.t / 0.42; o.m.visible = k < 1; if (k < 1) { o.s += o.v * dt; const r = 1 + 13 * (1 - (1 - k) ** 2.5); o.m.scale.set(r, 1 + 2 * (1 - k), r); o.m.position.set(o.x, 0.35, p.s - o.s); } }
    for (const o of this.marks) if (o.m.visible || !o.t) { o.t += dt; o.m.visible = o.s > p.s - 20; o.m.position.set(o.x, 0.035, p.s - o.s); }
    // air rushing past at speed
    const w = clamp((p.v - 44) / 24, 0, 1); this.wind.visible = w > 0;
    if (w) { this.streaks.forEach((q, i) => { q.z += p.v * 1.5 * dt; if (q.z > 4) { q.z -= 95; q.x = (R() < 0.5 ? -1 : 1) * (3.5 + R() * 6); q.y = 0.4 + R() * 4.5; } this.wind.setMatrixAt(i, M4.compose(P.set(p.x + q.x, q.y + (p.y || 0), q.z), Q.identity(), S.set(w, w, 3 + 7 * w))); }); this.wind.instanceMatrix.needsUpdate = true; }
    // the blast lights up the whole street
    this.flash *= Math.exp(-7 * dt); if (this.flash > 0.01) { const f = this.flash; for (const [k, a] of [['u_light', 0.3], ['u_shade', 0.42], ['u_roadHi', 0.22], ['u_road', 0.2]]) { const c = U[k].value; c.r += f * a; c.g += f * a * 0.55; c.b += f * a * 0.12; } }
    this.shot *= Math.exp(-5 * dt); this.hit *= Math.exp(-4 * dt);
  }
}
