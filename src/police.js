import * as THREE from 'three';
import { Builder } from './builder.js';
import { laneX, laneOf } from './traffic.js';

const R = Math.random, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), pick = (a) => a[(R() * a.length) | 0];
const COP = ['PULL OVER, DIPSHIT!', 'NICE PARKING, ASSHOLE!', 'LICENCE AND REGISTRATION!', 'YOU MISSED YOUR EXIT!', "I'M MISSING LUNCH FOR THIS!"];
const FLY = ['THIS IS THE POLICE. STOP BEING COOL.', 'WE CAN SEE YOUR BALD SPOT!', 'LAST WARNING, SHITHEAD!', 'DO YOU KNOW WHAT FUEL COSTS?!'];

// Blow up enough traffic and they come for you: two cruisers, then the helicopter.
export class Police {
  constructor(scene, mat, traffic, chaos, launcher, pickups, hooks) {
    Object.assign(this, { scene, mat, traffic, chaos, launcher, pickups, hooks }); const mesh = (b, p) => { const m = new THREE.Mesh(b.build ? b.build() : b, mat); m.frustumCulled = false; p?.add(m); return m; };
    this.bar = [['#ff2b2b', -0.36], ['#3f8bff', 0.36]].map(([c, x]) => { const b = new Builder(); b.box(x, 1.56, 0.25, 0.62, 0.2, 0.36, c, 1); return b.build(); });
    // the helicopter, nose toward you
    const g = this.g = new THREE.Group(), b = new Builder(), N = '#3f5bb5', W = '#f6f4ff'; scene.add(g); g.scale.setScalar(1.55);
    b.frustum(0, -0.9, 0.2, 1.5, 3.6, 0.2, 2.2, 4.2, 0, N); b.frustum(0, 0.2, 0.2, 2.2, 4.2, 1.25, 1.3, 2.4, -0.3, W); b.box(0, 0.12, 0.2, 2.24, 0.26, 4.24, '#ffc93c');
    b.quad([-0.92, 0.3, 2.22], [0.92, 0.3, 2.22], [0.58, 1.12, 1.18], [-0.58, 1.12, 1.18], '#8fd3ec', 0, [0, 0, 0]).box(0, -0.35, 2.02, 1.3, 0.45, 0.3, '#8fd3ec');
    b.rod([0, 0.45, -1.7], [0, 0.95, -6.2], 0.42, 0.16, N).box(0, 1.55, -6.1, 0.14, 1.5, 0.8, W).box(0, 0.95, -5.7, 1.7, 0.09, 0.5, W).rod([0, 1.2, 0], [0, 1.75, 0], 0.16, 0.12, '#3b3150');
    for (const s of [-1, 1]) b.rod([s * 1.15, -1.55, 1.9], [s * 1.15, -1.55, -1.5], 0.07, 0.07, '#3b3150').rod([s * 0.7, -0.8, 1], [s * 1.15, -1.55, 1.1], 0.05, 0.05, '#3b3150').rod([s * 0.7, -0.8, -0.7], [s * 1.15, -1.55, -0.8], 0.05, 0.05, '#3b3150').box(s * 1.45, -0.35, 0.4, 0.8, 0.12, 0.6, N).rod([s * 1.7, -0.5, 1.3], [s * 1.7, -0.5, -0.4], 0.24, 0.24, '#55607e', 0, 8);
    b.rod([0, -1.05, 1.4], [0, -1.15, 2.5], 0.09, 0.07, '#241d38').geom(new THREE.IcosahedronGeometry(0.26, 1).translate(0.55, -1.0, 1.9), '#fff7d6', 1); mesh(b, g);
    const r = new Builder(); for (const k of [0, 1]) k ? r.box(0, 0, 0, 0.32, 0.05, 11, '#3b3150') : r.box(0, 0, 0, 11, 0.05, 0.32, '#3b3150'); this.rotor = mesh(r, g); this.rotor.position.y = 1.78; const t = new Builder(); t.box(0, 0, 0, 0.05, 1.9, 0.2, '#3b3150').box(0, 0, 0, 0.05, 0.2, 1.9, '#3b3150'); this.tail = mesh(t, g); this.tail.position.set(0.18, 1.5, -6.1);
    this.nav = ['#ff2b2b', '#3f8bff'].map((c, i) => { const q = new Builder(); q.box(i ? 0.5 : -0.5, 1.34, 0, 0.5, 0.18, 0.4, c, 1); return mesh(q, g); });
    this.strip = mesh(chaos.warn.geometry); scene.add(this.strip); const f = new Builder(); f.geom(new THREE.IcosahedronGeometry(0.3, 1), '#fff3a8', 1); this.muzzle = mesh(f, g); this.muzzle.position.set(0, -1.15, 2.7);
    this.heli = { fly: true, w: 5.5, l: 8, h: 4.4, x: 0, y: 40, s: 0, v: 0, mesh: g, hurt: () => this.#hurt() }; this.cops = []; this.level = 0; this.reset();
  }
  reset() { this.stand(); this.level = 0; this.heat = 0; }
  // Everyone goes home.
  stand() { for (const k of this.cops) { this.#lights(k); if (this.traffic.cars.includes(k.c) && !k.c.air) { k.c.s = -1e9; } } this.cops = []; this.phase = 'calm'; this.t = 0; this.down = 0; this.sent = 0; this.heli.dead = true; this.heli.falling = false; this.heli.air = null; this.g.visible = this.strip.visible = this.muzzle.visible = false; this.gun = null; this.hooks.siren(0); this.hooks.rotor(0); }
  get need() { return 3 + this.level; }
  get targets() { return this.phase === 'heli' && !this.heli.dead ? [this.heli] : []; }
  crime(n) { if (this.phase === 'calm') this.heat += n; }
  #lights(k) { for (const m of k.lights) m.removeFromParent(); }

  #send(p) {
    const side = this.cops.length ? -this.cops[0].side : p.x > 0 ? -1 : 1, c = this.traffic.add('police', { s: p.s - 55 - this.cops.length * 22, x: laneX(clamp(laneOf(p.x) + side, 0, 3)), v: p.v + 8 });
    const lights = this.bar.map((g) => { const m = new THREE.Mesh(g, this.mat); m.frustumCulled = false; c.mesh.add(m); return m; }), k = { c, side, mode: 'in', t: 0, n: 0, lights }; c.cop = true; c.drive = (q, dt, pl, time) => this.#drive(k, dt, pl, time); this.cops.push(k); this.sent++;
    if (this.sent < 3) this.hooks.shout(pick(COP), c, 2.4);
  }
  // Pull alongside, lunge twice, then sit in front where you can shoot at it.
  #drive(k, dt, p, time) {
    const c = k.c, ds = c.s - p.s, high = p.y > 2; k.t += dt; let want, tx, vx = 4;
    if (Math.abs(p.x + k.side * 3.5) > 7.4) k.side *= -1;
    if (k.mode === 'in') { tx = p.x + k.side * 3.5; want = p.v + clamp(-ds * 0.9, -7, 15); if (Math.abs(ds) < 2.5 && Math.abs(c.x - tx) < 0.9 && !high) { k.mode = 'ram'; k.t = 0; } if (k.t > 9) { k.mode = 'front'; k.t = 0; } }
    else if (k.mode === 'ram') { want = p.v + clamp(-ds * 1.5, -6, 6); tx = k.t < 0.85 ? p.x + k.side * (3.5 + Math.sin(k.t * 30) * 0.12) : p.x - k.side; vx = k.t < 0.85 ? 4 : 7; if (k.t > 1.45 || c.hit) { c.hit = 0; k.t = 0; k.mode = 'front'; } }
    else { want = p.v + clamp((38 + (this.cops.indexOf(k)) * 14 - ds) * 0.5, -8, 15); if (k.t % 2.4 < dt) k.lane = clamp(laneOf(p.x) + ((R() * 3) | 0) - 1, 0, 3); tx = laneX(k.lane ?? 1); if (ds < 12 && Math.abs(p.x - c.x) < 2.3) tx = p.x + k.side * 3.5; if (k.t > 9) { k.mode = 'in'; k.t = 0; } }
    for (const o of this.traffic.cars) if (o !== c && !o.air && !(o.y > 1)) { // weave through traffic, or go through it
      const gap = o.s - c.s - (o.l + c.l) / 2, dx = Math.abs(o.x - c.x); if (dx > 2.2) continue;
      if (gap < 0 && gap > -(o.l + c.l) && dx < 1.5 && !o.cop) { this.traffic.launch(o, Math.sign(o.x - c.x) || 1); continue; }
      if (gap > 0 && gap < 8 + Math.max(0, c.v - o.v) * 1.1) { const l = laneOf(c.x), free = [l - 1, l + 1].filter((q) => q >= 0 && q < 4 && !this.traffic.cars.some((z) => z !== c && !z.air && Math.abs(z.x - laneX(q)) < 2 && z.s > c.s - 6 && z.s < c.s + 24)); if (free.length) { tx = laneX(free.sort((a, b) => Math.abs(laneX(a) - tx) - Math.abs(laneX(b) - tx))[0]); vx = 6; } else want = Math.min(want, o.v + 1); }
    }
    c.v += clamp(want - c.v, -16 * dt, 13 * dt); c.s += c.v * dt; tx = clamp(tx, -7.6, 7.6); const mv = clamp((tx - c.x) * 4, -vx, vx); c.vx = mv + (c.shove || 0); c.x = clamp(c.x + c.vx * dt, -8.2, 8.2); c.shove = (c.shove || 0) * Math.exp(-4 * dt); c.spin *= Math.exp(-3 * dt); c.lane = c.to = laneOf(c.x);
    c.mesh.position.set(c.x, 0, p.s - c.s); c.mesh.rotation.set(0, -mv / Math.max(8, c.v) + c.spin, mv * 0.012); const f = Math.floor(time * (k.mode === 'ram' ? 14 : 7)) % 2; k.lights[0].visible = !f; k.lights[1].visible = !!f;
  }
  #hurt() {
    const h = this.heli; if (h.dead || h.falling) return; h.hp--; h.jolt = 1; this.gun = null; this.strip.visible = false; this.rest = Math.max(this.rest, 1.1);
    if (h.hp <= 0) { h.falling = true; h.ft = 0; h.vy = 3; h.dir = h.x > 0 ? 1 : -1; this.hooks.falling(); } else if (R() < 0.6) this.hooks.shout(pick(FLY), h, 3);
  }
  update(dt, p, time, on) {
    this.t += dt; if (!on) { if (this.phase !== 'calm') this.stand(); this.heat = 0; return; }
    this.cops = this.cops.filter((k) => { const c = k.c, here = this.traffic.cars.includes(c); if (here && !c.air) return true; this.#lights(k); c.cop = false; if (here) this.down++; else this.sent--; return false; });
    if (this.phase === 'calm') { if (this.heat >= this.need) { this.phase = 'chase'; this.t = this.down = this.sent = 0; this.gapT = 1.2; this.hooks.banner('POLICE!', 'You blew up too many cars.'); } }
    else if (this.phase === 'chase') {
      this.gapT -= dt; if (this.cops.length < 2 && this.sent < 2 + Math.min(2, this.level) && this.gapT < 0) { this.#send(p); this.gapT = 2.2; }
      if ((this.down >= 2 + Math.min(2, this.level) && !this.cops.length) || this.t > 42) { this.phase = 'heli'; this.t = 0; for (const k of this.cops) { k.mode = 'front'; k.t = 0; } const h = this.heli; Object.assign(h, { dead: false, falling: false, air: null, marked: false, hp: Math.min(7, 4 + this.level), x: 0, y: 34, s: p.s + 90, v: p.v, jolt: 0 }); h.max = h.hp; this.rest = 3.2; this.turn = 0; this.g.visible = true; this.hooks.banner('HELICOPTER!', 'They brought a bloody helicopter.'); }
    }
    this.hooks.siren(this.cops.length ? 1 : 0); if (this.phase === 'heli') this.#fly(dt, p, time);
  }
  #fly(dt, p, time) {
    const h = this.heli, g = this.g; this.rotor.rotation.y = time * 31; this.tail.rotation.x = time * 40; const f = Math.floor(time * 6) % 2; this.nav[0].visible = !f; this.nav[1].visible = !!f; this.hooks.rotor(clamp(1.2 - (h.s - p.s) / 110, 0.25, 1));
    if (h.falling) { // spins into the road ahead
      h.ft += dt; h.vy -= 7 * dt; h.y += h.vy * dt; h.s += (p.v * 0.96) * dt; h.x += h.dir * 2.2 * dt; g.position.set(h.x, h.y, p.s - h.s); g.rotation.set(0.2 + h.ft * 0.25, h.ft * 7, h.dir * -0.4);
      this.launcher.soot.add(h.x, h.y + 1, h.s, (R() - 0.5) * 2, 2, p.v * 0.6, 0.7 + R() * 0.5, 1.1, 0, 1.2); this.launcher.sparks.add(h.x, h.y, h.s, (R() - 0.5) * 9, R() * 5, p.v, 0.13, 0.5, 9);
      if (h.y < 1.2) { h.y = 1; h.dead = true; h.falling = false; this.launcher.wreck(h.x, h.s, p); for (let i = 0; i < 3; i++) this.pickups.add(['rocket', 'repair', 'shield'][i], laneX(i + (h.x > 0 ? 0 : 1)), 0, h.s + 70 + i * 9); this.level++; this.stand(); this.heat = 0; this.hooks.won(this.level); }
      return;
    }
    const far = 38 + Math.sin(this.t * 0.45) * 8, alt = 8.6 + p.y * 0.8 + Math.sin(this.t * 0.9) * 1.4 + Math.max(0, 1 - this.t / 2.5) * 22, tx = Math.sin(this.t * 0.62) * 6.5, ox = h.x;
    h.v = p.v; h.s += (p.s + far - h.s) * Math.min(1, 2.2 * dt) + p.v * dt; h.x += (tx - h.x) * Math.min(1, 1.6 * dt); h.y += (alt - h.y) * Math.min(1, 2 * dt); h.jolt *= Math.exp(-4 * dt); const vx = (h.x - ox) / Math.max(dt, 1e-3);
    g.position.set(h.x + Math.sin(time * 50) * h.jolt * 0.4, h.y, p.s - h.s); g.rotation.set(0.12 + h.jolt * 0.3, clamp((p.x - h.x) * 0.02, -0.3, 0.3), -vx * 0.03 + Math.sin(time * 40) * h.jolt * 0.2);
    if (h.hp <= h.max / 2 && R() < dt * 22) this.launcher.soot.add(h.x, h.y + 1.2, h.s, 0, 2.5, p.v * 0.8, 0.45, 0.9, 0, 1.2);
    // attacks: a gun run down one lane, or a missile. Both paint the lane first.
    const a = this.gun, S = this.strip; S.visible = this.muzzle.visible = false; if (p.y > 1.5) { this.gun = null; this.rest = Math.max(this.rest, 0.9); return; }
    if (!a) { if ((this.rest -= dt) < 0) { this.gun = { kind: this.turn++ % 3 === 2 ? 'missile' : 'gun', t: 0, x: p.x, tick: 0, b: -1 }; if (R() < 0.3) this.hooks.shout(pick(FLY), h, 3); } return; }
    a.t += dt; const lock = 0.95, go = lock + 0.42; if (a.t < lock) a.x += (p.x - a.x) * (1 - Math.exp(-8 * dt)); S.position.set(a.x, 0.01, 0); S.visible = a.t < lock ? time * 7 % 1 < 0.6 : a.t < go || a.kind === 'gun'; const b = Math.floor(a.t * (a.t < lock ? 5 : 11)); if (b !== a.b && a.t < go) { a.b = b; this.hooks.beep(a.t >= lock); }
    if (a.t < go) return;
    if (a.kind === 'missile') { this.chaos.missile(h, a.x, p); this.gun = null; this.rest = 1.7 + R(); return; }
    this.muzzle.visible = time * 24 % 1 < 0.6; this.muzzle.scale.setScalar(0.7 + R() * 0.9);
    if ((a.tick -= dt) < 0) { a.tick = 0.075; const T = 0.16, x = a.x + (R() - 0.5) * 1.6, d = 3 + R() * 9; this.launcher.sparks.add(h.x, h.y - 1.7, h.s - 4, (x - h.x) / T, (0.2 - h.y + 1.7) / T, (p.s + d + p.v * T - h.s + 4) / T, 0.17, T); this.launcher.sparks.add(x, 0.3, p.s + d, (R() - 0.5) * 8, 4 + R() * 5, p.v * 0.5, 0.07, 0.35, 16); this.hooks.shot(clamp((h.x - p.x) / 8, -1, 1)); if ((a.n = (a.n || 0) + 1) % 2 && Math.abs(p.x - a.x) < 1.3) this.hooks.nick(4); }
    if (a.t > go + 1.15) { this.gun = null; this.rest = (h.hp <= h.max / 2 ? 1.0 : 1.7) + R() * 0.8; }
  }
}
