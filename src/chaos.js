import * as THREE from 'three';
import { Builder } from './builder.js';
import { U, WALL } from './shading.js';
import { laneX, laneOf } from './traffic.js';

const R = Math.random, pick = (a) => a[(R() * a.length) | 0], at = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
const shape = (pts) => new THREE.Shape(pts.map((p) => new THREE.Vector2(...p)));
const slab = (b, pts, depth, color, z = 0) => b.geom(new THREE.ExtrudeGeometry(shape(pts), { depth, bevelEnabled: false }), color, 0, at(0, 0, z - depth / 2));
const ball = (b, r, color, x, y, z, sx = 1, sy = 1, sz = 1, fx = 0) => b.geom(new THREE.IcosahedronGeometry(r, 1), color, fx, at(x, y, z).multiply(new THREE.Matrix4().makeScale(sx, sy, sz)));

const ITEMS = {
  banana(b) {
    const P = [-1, -0.5, 0, 0.5, 1].map((t) => [t * 0.42, 0.12 + t * t * 0.26, 0]), r = [0.06, 0.12, 0.14, 0.12, 0.05];
    for (let i = 0; i < 4; i++) b.rod(P[i], P[i + 1], r[i], r[i + 1], '#ffd83d', 1, 6);
    b.rod(P[4], [0.47, 0.5, 0], 0.045, 0.04, '#6b4a2a').rod(P[0], [-0.45, 0.42, 0], 0.05, 0.03, '#6b4a2a');
  },
  diaper(b) {
    slab(b, [[-0.5, 0.42], [-0.5, 0.16], [-0.22, 0.02], [-0.22, -0.06], [-0.5, -0.2], [-0.5, -0.44], [0.5, -0.44], [0.5, -0.2], [0.22, -0.06], [0.22, 0.02], [0.5, 0.16], [0.5, 0.42]], 0.1, '#f7f2f5');
    for (const s of [-1, 1]) { b.box(s * 0.44, 0.3, 0, 0.12, 0.14, 0.14, '#6fb6dd'); for (const z of [-1, 1]) ball(b, 0.17, '#8a5a2b', s * 0.05, -0.04 * s, z * 0.05, 1, 1.35, 0.25); }
  },
  plunger(b) { b.rod([0, 0, 0.05], [0, 0, 0.26], 0.36, 0.2, '#d8402e', 0, 10).rod([0, 0, 0], [0, 0, 0.06], 0.38, 0.38, '#a82d22', 0, 10).rod([0, 0, 0.2], [0, 0, 1.0], 0.05, 0.045, '#d9a566', 0, 6); },
  pizza(b) {
    slab(b, [[0, -0.5], [0.4, 0.36], [-0.4, 0.36]], 0.07, '#ffc84a'); b.box(0, 0.4, 0, 0.88, 0.13, 0.14, '#c07a3a');
    for (const [x, y] of [[-0.14, 0.2], [0.15, 0.12], [0, -0.12]]) b.rod([x, y, -0.06], [x, y, 0.06], 0.095, 0.095, '#c9372c', 0, 8);
  },
  egg(b) { ball(b, 0.22, '#fff4e2', 0, 0, 0, 1, 1.3, 1); },
  poop(b) { ball(b, 0.36, '#7d4f28', 0, -0.2, 0, 1, 0.5, 1); ball(b, 0.27, '#8a5a2f', 0, 0.02, 0, 1, 0.55, 1); ball(b, 0.17, '#96653a', 0, 0.2, 0, 1, 0.8, 1); for (const s of [-1, 1]) for (const z of [-1, 1]) { ball(b, 0.085, '#ffffff', s * 0.11, 0.05, z * 0.24, 1, 1.2, 0.6, 4); ball(b, 0.042, '#241d38', s * 0.11, 0.05, z * 0.3, 1, 1.2, 0.6, 4); } },
  tampon(b) { b.rod([0, -0.32, 0], [0, 0.3, 0], 0.15, 0.15, '#fbf6f4', 0, 10).rod([0, 0.3, 0], [0, 0.42, 0], 0.15, 0.09, '#fbf6f4', 0, 10).rod([0, 0.12, 0], [0, 0.31, 0], 0.156, 0.156, '#d8344a', 0, 10); for (let i = 0; i < 4; i++) b.rod([Math.sin(i * 1.6) * 0.07, -0.32 - i * 0.12, 0], [Math.sin((i + 1) * 1.6) * 0.07, -0.44 - i * 0.12, 0], 0.018, 0.018, '#8fd0e8', 0, 5); },
  beer(b) { b.rod([0, -0.45, 0], [0, 0.1, 0], 0.17, 0.17, '#3f8a4a', 0, 10).rod([0, 0.1, 0], [0, 0.26, 0], 0.17, 0.07, '#3f8a4a', 0, 10).rod([0, 0.26, 0], [0, 0.5, 0], 0.07, 0.06, '#3f8a4a', 0, 8).rod([0, -0.3, 0], [0, 0, 0], 0.178, 0.178, '#f3dca2', 0, 10).rod([0, 0.48, 0], [0, 0.53, 0], 0.07, 0.07, '#e0b040', 0, 8); },
  undies(b) { slab(b, [[-0.5, 0.3], [-0.52, 0.02], [-0.14, -0.4], [0.14, -0.4], [0.52, 0.02], [0.5, 0.3]], 0.07, '#f4f0ea'); b.box(0, 0.28, 0, 1.04, 0.1, 0.09, '#d84a4a'); for (const z of [-1, 1]) ball(b, 0.09, '#80522a', 0, -0.16, z * 0.035, 0.75, 2.1, 0.25); },
  seat(b) { b.geom(new THREE.TorusGeometry(0.4, 0.11, 5, 16).scale(1, 1.22, 0.55), '#f5f1ee'); b.box(0, 0.53, 0, 0.42, 0.14, 0.12, '#d9d2d8'); ball(b, 0.09, '#d9b63a', 0.33, -0.3, 0.05, 1, 1, 0.4); },
  vomit(b) { for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.13 * Math.sqrt(i); ball(b, 0.11 + (i % 3) * 0.035, ['#a7b842', '#c9b440', '#e08a3a'][i % 3], Math.cos(a) * r, Math.sin(a) * r, 0, 1, 1, 0.5); } },
  fish(b) { ball(b, 0.3, '#7fb7c4', 0, 0, 0, 1.6, 0.8, 0.45); slab(b, [[0.4, 0], [0.72, 0.28], [0.66, 0], [0.72, -0.28]], 0.06, '#5b8fa3'); for (const z of [-1, 1]) ball(b, 0.055, '#fff', -0.3, 0.07, z * 0.11, 1, 1, 0.5, 4); },
  grenade(b) { ball(b, 0.26, '#4f6b3a', 0, 0, 0, 1, 1.25, 1); b.box(0, 0.36, 0, 0.16, 0.14, 0.16, '#8f8a78').box(0.12, 0.26, 0, 0.05, 0.3, 0.1, '#b5ae98'); ball(b, 0.08, '#ff3b22', 0, 0.5, 0, 1, 1, 1, 1); },
  rocket(b) { b.rod([0, 0, -0.5], [0, 0, 0.5], 0.13, 0.13, '#5d6b48').rod([0, 0, 0.5], [0, 0, 0.95], 0.2, 0.02, '#d8402e').box(0, 0, -0.45, 0.6, 0.04, 0.24, '#414b35').box(0, 0, -0.45, 0.04, 0.6, 0.24, '#414b35'); ball(b, 0.17, '#ffd23d', 0, 0, -0.65, 1, 1, 1.8, 1); },
};
const GOO = { diaper: '#8a5a2b', plunger: '#b9d4dd', pizza: '#d8492e', egg: '#ffd84d', poop: '#6d4422', fish: '#8fc0b0', tampon: '#c42a40', beer: '#ffe3a0', undies: '#80522a', seat: '#d9c64a', vomit: '#9aab3a' };
const SPLATS = Object.keys(GOO);
const MUSH = new Set(['egg', 'vomit', 'poop']), SOFT = new Set(['diaper', 'pizza', 'undies', 'tampon', 'fish']), ROAD = new Set(['banana', 'grenade']);
const G = 9.8, HURL = 2, LOW = 0.38, RAD = 0.28, GLASS = 1.1; // gravity, gentler gravity for a hard flat throw, underside of an item, item radius, distance from you to your windscreen
const V = new THREE.Vector3(), N = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), ray = new THREE.Raycaster();
const LINES = {
  banana: ['SLIP ON THIS, DIPSHIT!', 'POTASSIUM, BITCH!'], diaper: ["IT'S FRESH, ASSHOLE!", 'CHANGE THIS!'], plunger: ['UNCLOG THIS, DICKHEAD!'], pizza: ['EXTRA CHEESE, ASSHOLE!'],
  egg: ['EAT THIS!', 'NICE PAINT JOB!'], poop: ['HOLY SHIT!', 'SPECIAL DELIVERY!'], fish: ['SOMETHING SMELLS FISHY!'], tampon: ['PLUG THIS, ASSHOLE!', 'BLOODY HELL!', 'PERIOD!'], beer: ["I'M DRUNK, WHAT'S YOUR EXCUSE?", 'HOLD MY BEER!'], undies: ['SMELL MY ASS!', 'THREE DAYS OLD!', 'SKID MARKS!'],
  seat: ['HAVE A SEAT, SHITHEAD!'], vomit: ["I DON'T FEEL SO GOOD...", 'BLEEEURGH!'], grenade: ['FIRE IN THE HOLE!', 'HOLD THIS FOR ME!'], rocket: ['SAY GOODNIGHT, ASSHOLE!', "THAT'S IT. ROCKET TIME."],
};
const GROSS = ['diaper', 'tampon', 'undies', 'poop', 'plunger', 'vomit', 'seat', 'beer', 'banana', 'banana', 'fish'];
export const STAGES = [ // nothing announces what is coming: one deadpan warning is all you get
  { at: 0, every: 0, kinds: [] }, { at: 600, every: 0, kinds: [], warn: true },
  { at: 1000, every: 5.5, kinds: [...GROSS, 'egg', 'pizza'] }, { at: 2600, every: 4.4, kinds: GROSS },
  { at: 4300, every: 3.9, kinds: [...GROSS, 'grenade', 'grenade', 'grenade'] }, { at: 6300, every: 3.2, kinds: [...GROSS, 'grenade', 'grenade', 'rocket', 'rocket', 'rocket', 'rocket'] },
];

export class Chaos {
  constructor(scene, mat, cockpit, traffic, hooks) {
    Object.assign(this, { scene, mat, cockpit, traffic, hooks }); this.geo = {};
    for (const k in ITEMS) { const b = new Builder(); ITEMS[k](b); this.geo[k] = b.build(); }
    let b = new Builder(); // blob of goo, radius 1
    const dot = (r, x, y) => b.geom(new THREE.CircleGeometry(r, 14), '#ffffff', 4, at(x, y, 0)); dot(0.72, 0, 0);
    for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.28 + R() * 0.4, d = 0.62 + R() * 0.2; dot(0.2 + R() * 0.2, Math.cos(a) * d, Math.sin(a) * d); if (i % 2) dot(0.05 + R() * 0.08, Math.cos(a) * (1.05 + R() * 0.3), Math.sin(a) * (1.05 + R() * 0.3)); }
    b.box(-0.3, -0.85, 0, 0.13, 0.7, 0.001, '#ffffff', 4).box(0.25, -0.95, 0, 0.1, 0.9, 0.001, '#ffffff', 4); dot(0.09, -0.3, -1.2); dot(0.075, 0.25, -1.4); // drips
this.blob = b.build();
    this.goo = Object.fromEntries(SPLATS.map((k) => { const g = this.blob.clone(), c = new THREE.Color(GOO[k]), a = g.attributes.color.clone(); for (let i = 0; i < a.count; i++) a.setXYZ(i, c.r, c.g, c.b); g.setAttribute('color', a); return [k, g]; }));
    // furious passenger, popping out of the roof and facing you
    b = new Builder(); b.frustum(0, 0, 0, 0.5, 0.32, 0.6, 0.62, 0.34, 0, '#c94f7c'); b.box(0, 0.68, 0, 0.16, 0.14, 0.16, '#e9a87f').box(0, 0.92, 0, 0.36, 0.4, 0.34, '#f4b88f').box(0, 1.13, -0.03, 0.4, 0.12, 0.38, '#3b2a52');
    for (const s of [-1, 1]) { b.box(s * 0.09, 0.94, 0.175, 0.09, 0.08, 0.02, '#ffffff', 4).box(s * 0.09, 0.93, 0.19, 0.04, 0.05, 0.02, '#241d38', 4); b.quad([s * 0.03, 0.98, 0.195], [s * 0.17, 1.05, 0.195], [s * 0.17, 1.09, 0.195], [s * 0.03, 1.02, 0.195], '#3b2a52', 4); }
    b.box(0, 0.8, 0.18, 0.17, 0.08, 0.02, '#7a1f2e', 4); const body = b.build();
    b = new Builder(); b.rod([0, 0, 0], [0, 0.55, 0], 0.09, 0.075, '#f4b88f', 0, 6); ball(b, 0.12, '#f4b88f', 0, 0.62, 0); b.box(0, 0.8, 0, 0.055, 0.26, 0.055, '#f4b88f'); const arm = b.build();
    b = new Builder(); b.rod([0, 0, -0.8], [0, 0, 0.7], 0.17, 0.17, '#4f5c3d').rod([0, 0, 0.7], [0, 0, 0.85], 0.17, 0.24, '#3a4430'); const tube = b.build();
    const M = (g, p) => { const m = new THREE.Mesh(g, mat); m.frustumCulled = false; p?.add(m); return m; }; this.M = M;
    this.man = new THREE.Group(); this.man.scale.setScalar(1.9); M(body, this.man); this.arms = [-1, 1].map((s) => { const a = M(arm, this.man); a.position.set(s * 0.32, 0.5, 0); return a; });
    this.tube = M(tube, this.man); this.tube.position.set(0.36, 0.85, 0.1); this.held = M(this.geo.egg, this.man);
    // lane warning strip: many short pieces so it follows the bend in the road
    b = new Builder(); for (let i = 0; i < 45; i++) { const z = -4 - i * 4; b.quad([-1.35, 0.06, z], [0, 0.06, z - 1.5], [0, 0.06, z - 3], [-1.35, 0.06, z - 1.5], '#ff3322', 1).quad([1.35, 0.06, z], [0, 0.06, z - 1.5], [0, 0.06, z - 3], [1.35, 0.06, z - 1.5], '#ff3322', 1); }
    this.warn = M(b.build(), scene); this.warn.visible = false;
    b = new Builder(); b.geom(new THREE.TorusGeometry(1.35, 0.14, 4, 18).rotateX(Math.PI / 2), '#ff3322', 1); this.ring = b.build();
    const glow = (c) => { const q = new Builder(); q.geom(new THREE.IcosahedronGeometry(1, 1), c, 1); return q.build(); }; this.puffG = ['#ffe27a', '#ff8a3c', '#e2452f', '#6d5a78'].map(glow);
    this.drops = Object.fromEntries(SPLATS.map((k) => [k, glow(GOO[k])]));
    this.puffs = Array.from({ length: 44 }, () => { const m = M(this.puffG[0], scene); m.visible = false; return { m, t: 1, T: 1 }; }); this.pi = 0;
    this.shots = []; this.glass = []; this.pool = []; this.reset();
  }
  reset() {
    for (const o of this.shots) this.#drop(o); this.shots = []; for (const g of this.glass) this.cockpit.scene.remove(g.o); this.glass = [];
    this.endAttack(); this.wait = 2; this.stage = 0; this.wipe = 0; this.warn.visible = false;
  }
  endAttack() { this.man.removeFromParent(); this.att = null; this.warn.visible = false; this.hooks.shout(null); }
  #drop(o) { this.scene.remove(o.m); if (o.ring) this.scene.remove(o.ring); }

  puff(x, y, s, r, T, k, v = [0, 0, 0], geo) { const p = this.puffs[this.pi++ % this.puffs.length]; Object.assign(p, { x, y, s, r, T, t: 0, v }); p.m.geometry = geo || this.puffG[k]; p.g = geo ? G : 0; p.m.visible = true; p.m.rotation.set(R() * 6, R() * 6, 0); }
  explode(x, y, s, big = 1) {
    for (let i = 0; i < 13; i++) { const a = R() * 6.28, q = R() * 5 * big; this.puff(x, y + 0.4, s, (0.6 + R() * 1.3) * big, 0.45 + R() * 0.45, i < 4 ? 0 : i < 8 ? 1 : i < 10 ? 2 : 3, [Math.cos(a) * q, 1 + R() * 5, Math.sin(a) * q]); }
    this.hooks.boom(x);
    for (const c of this.traffic.cars) if (Math.abs(c.s - s) < 7 && Math.abs(c.x - x) < 3) this.traffic.launch(c, Math.sign(c.x - x) || 1);
  }

  begin(kind, p) {
    if (p.y > 1) return false;
    const close = Math.max(4, p.v - 26), room = ROAD.has(kind) ? p.v * 0.75 + 8 : 0, ok = this.traffic.cars.filter((c) => !c.air && !c.drive && c.type !== 'ramp' && c.l < 6 && c.s - p.s > 24 + close * 1.2 + room && c.s - p.s < 80 + close * 1.6 + room && Math.abs(c.x - p.x) < 8);
    if (!ok.length) return false;
    const c = ok.sort((a, b) => a.s - b.s)[0], h = c.type === 'van' ? 2.05 : 1.4;
    this.att = { kind, c, t: 0, h, lock: p.x, T: kind === 'rocket' ? 1.7 : 1.05, fired: false };
    c.mesh.add(this.man); this.held.geometry = this.geo[kind]; this.held.visible = true; this.tube.visible = kind === 'rocket'; c.v0 = Math.max(c.v0, p.v * 0.9);
    this.hooks.shout(pick(LINES[kind]), c, h + 2.6); this.hooks.windup(kind); return true;
  }

  #attack(dt, p, time) {
    const a = this.att; if (!a) return;
    if (!this.traffic.cars.includes(a.c) || a.c.air || a.c.s < p.s + 7) { this.endAttack(); return; }
    a.t += dt; const up = Math.min(1, a.t / 0.25), rocket = a.kind === 'rocket', w = Math.min(1, a.t / a.T);
    this.man.position.set(0, a.h - 0.35 - 2.2 * (1 - up), 0.3);
    this.arms[0].rotation.set(0, 0, a.fired ? 0.25 : 0.7 + Math.sin(time * 16) * 0.35); // shaking a fist, then the finger
    this.arms[1].rotation.set(a.fired ? (rocket ? 0.4 : 1.5) : rocket ? 0.9 : -0.2 - w * 0.9, 0, rocket ? 0.2 : -0.15);
    this.held.position.set(rocket ? 0.36 : 0.36, rocket ? 0.85 : 1.35, rocket ? 0.9 : -0.35 * w); this.held.rotation.set(0, 0, time * 3 * (rocket ? 0 : 1)); this.held.visible = !a.fired;
    if (rocket && !a.fired) { // tracks you, then commits: that is the moment to move
      if (a.t < 1.0) a.lock += (p.x - a.lock) * (1 - Math.exp(-9 * dt));
      this.warn.visible = a.t < 1.0 ? time * 7 % 1 < 0.6 : true; this.warn.position.set(a.lock, 0, 0);
      const b = Math.floor(a.t * (a.t < 1 ? 5 : 11)); if (b !== a.b) { a.b = b; this.hooks.beep(a.t >= 1); }
    }
    if (!a.fired && a.t > a.T) { a.fired = true; this.#throw(a, p); }
    if (a.t > a.T + 1.5) this.endAttack();
  }

  // Everything thrown is a real object in the world: it has its own speed, falls, and bounces off whatever is in the way.
  #throw(a, p) {
    const { kind, c } = a, rocket = kind === 'rocket'; this.hooks.toss(kind);
    const make = (T, tx, ts, ty) => {
      const o = { kind, from: c, t: 0, T, tx, x: c.x + 0.6, y: a.h + (rocket ? 1.26 : 1.8), s: c.s, live: true, land: 0, g: rocket || ROAD.has(kind) ? G : HURL, wx: 5 + R() * 5, wz: 2 + R() * 3, rx: 0, rz: 0, m: this.M(this.geo[kind], this.scene) };
      o.x0 = o.x; o.y0 = o.y; o.vx = (tx - o.x) / T; o.vs = (ts - o.s) / T; o.vy = (ty - o.y) / T + o.g * T / 2;
      o.m.scale.setScalar(kind === 'banana' ? 1.5 : kind === 'grenade' ? 1.7 : rocket ? 1.4 : 1.25); this.shots.push(o); return o;
    };
    if (rocket) { make(0.62, a.lock, p.s + p.v * 0.62 + GLASS, 1.15); return; }
    if (ROAD.has(kind)) { // dropped on the road behind the thrower, for you to steer around
      const n = kind === 'banana' ? (this.stage > 3 ? 3 : 2) : 1, ln = laneOf(p.x), lanes = [ln, ...[ln - 1, ln + 1].filter((l) => l >= 0 && l < 4).sort(() => R() - 0.5)];
      const T = 0.75, s1 = Math.min(p.s + p.v * (kind === 'grenade' ? 2 : 1.75) + 6, c.s + c.v * T - c.l / 2 - 4);
      for (let i = 0; i < Math.min(n, lanes.length); i++) {
        const o = make(T, laneX(lanes[i]) + (R() - 0.5) * 0.5, s1 - i * 4, RAD);
        if (kind === 'grenade') { o.ring = this.M(this.ring, this.scene); o.ring.scale.setScalar(1.7); o.s1 = s1; }
      }
      return;
    }
    const d0 = c.s - p.s, T = Math.min(1.35, Math.max(0.85, d0 / (Math.max(5, p.v - c.v) + 32))); make(T, p.x, p.s + p.v * T + GLASS, 1.05);
  }

  // From the police helicopter, down one lane.
  missile(src, lane, p) {
    const T = 0.8, o = { kind: 'rocket', from: src, t: 0, T, tx: lane, x: src.x, y: src.y - 1, s: src.s, live: true, land: 0, g: 0, k: 1.5, wx: 0, wz: 0, rx: 0, rz: 0, vx: 0, vy: 0, m: this.M(this.geo.rocket, this.scene) };
    o.x0 = o.x; o.y0 = o.y; o.vs = (p.s + p.v * T + GLASS - o.s) / T; o.m.scale.setScalar(1.7); this.shots.push(o); this.hooks.toss('rocket');
  }

  // Did this item touch a car on its way from its last position? Tested against the car's real shape, so windscreens deflect upward.
  #touch(o, h) {
    for (const c of this.traffic.cars) {
      if (c.air || (c === o.from && (o.kind === 'rocket' || o.t < 0.3))) continue;
      const cs = c.s - c.v * this.lag, dx = o.x - c.x, dz = cs - o.s; if (Math.abs(dx) > c.w / 2 + 1.2 || Math.abs(dz) > c.l / 2 + 2.5 || o.y > 4.6) continue;
      const v = V.set(o.vx - (c.vx || 0), o.vy, c.v - o.vs), step = v.length() * h; if (step < 1e-5) continue; v.normalize();
      c.mesh.updateMatrixWorld(); ray.near = 0; ray.far = step + RAD * 2; ray.ray.direction.copy(v);
      ray.ray.origin.set(o.x, o.y - LOW, c.mesh.position.z + dz).addScaledVector(v, -step - RAD); // start just behind where it was
      const hit = ray.intersectObject(c.mesh, false)[0];
      if (hit) { const n = N.copy(hit.face.normal).transformDirection(c.mesh.matrixWorld); if (n.dot(v) > 0) n.negate(); return { c, cs, n, at: hit.point }; }
      if (Math.abs(dx) < c.w / 2 - 0.2 && Math.abs(dz) < c.l / 2 - 0.3 && o.y < 0.8) return { c, cs, n: N.set(Math.sign(dx) || 1, 0.5, 0).normalize(), at: null }; // a car drove over it
    }
    return null;
  }
  #smear(o, q) { // leave a mess on the bodywork; it stays there as the car drives on
    if (!q.at || q.c.goo.length > 5) return; const g = this.M(this.goo[o.kind], q.c.mesh); q.c.goo.push(g);
    g.position.copy(q.c.mesh.worldToLocal(q.at.clone())); const n = q.n.clone().transformDirection(q.c.mesh.matrixWorld.clone().invert());
    g.quaternion.setFromUnitVectors(Z, n); g.position.addScaledVector(n, 0.03); g.scale.setScalar(0.32 + R() * 0.15);
  }
  #spray(o, x, y, s, v) { for (let i = 0; i < 9; i++) this.puff(x, y, s, 0.07 + R() * 0.1, 0.5 + R() * 0.3, 0, [(R() - 0.5) * 7, 1 + R() * 4, v + (R() - 0.5) * 7], this.drops[o.kind]); }
  #ricochet(o, q, p) {
    const { c, n } = q, d = o.s - p.s, e = SOFT.has(o.kind) ? 0.25 : 0.5;
    let vx = o.vx - (c.vx || 0), vy = o.vy, vz = c.v - o.vs; const vn = vx * n.x + vy * n.y + vz * n.z, first = !o.hitCar, hard = Math.abs(vn) > 2.5;
    if (vn < 0) { const k = (1 + e) * vn, f = hard ? 0.6 : 0.97; vx = (vx - k * n.x) * f; vy = vy - k * n.y; vz = (vz - k * n.z) * f; }
    o.vx = vx + (c.vx || 0); o.vy = vy; o.vs = c.v - vz;
    if (q.at) { o.x = q.at.x + n.x * RAD; o.y = Math.max(RAD, q.at.y + LOW + Math.max(0, n.y) * (RAD - LOW)); o.s = q.cs - (q.at.z - c.mesh.position.z) - n.z * RAD; } else { o.x = c.x + Math.sign(n.x) * (c.w / 2 + RAD); o.vx += n.x * 5; o.vy += 3; }
    if (hard) { o.wx = (R() - 0.5) * 18; o.wz = (R() - 0.5) * 18; }
    if (!first) return true;
    o.hitCar = true; c.spin += (Math.sign(o.x - c.x) || 1) * -0.07; this.hooks.thud(o.kind, o.x, d);
    if (o.live && !ROAD.has(o.kind) && d > 0 && d < 45 && Math.abs(o.tx - p.x) < 1.3) this.hooks.bonus('HUMAN SHIELD', 80);
    if (o.kind === 'banana' && o.land) { c.spin += (R() < 0.5 ? -1 : 1) * 0.45; c.shove = R() - 0.5; } // they slip too
    o.live = false;
    if (GOO[o.kind]) { this.#smear(o, q); this.#spray(o, o.x, o.y, o.s, c.v); }
    return !MUSH.has(o.kind);
  }
  #detonate(o, p) {
    const d = o.s - p.s; this.explode(o.x, 0.4, o.s);
    if (d < 7.5 && d > -4) { if (Math.abs(p.x - o.x) < 2.45 && p.y < 2.5) this.hooks.hurt((o.x - p.x) / 2, 'grenade'); else this.hooks.bonus('GRENADE DODGED', 120); } else if (d > 0) this.hooks.bonus('FRIENDLY FIRE', 150);
    return false;
  }
  #splashRoad(o) { this.#spray(o, o.x, 0.2, o.s, 0); o.live = false; o.flat = true; o.vx = o.vs = o.vy = 0; o.y = 0.05; o.m.geometry = this.goo[o.kind]; o.m.rotation.set(-Math.PI / 2, 0, R() * 6); o.m.scale.setScalar(0.75); }

  // One short physics step. Returns false when the item is used up.
  #move(o, h, p) {
    o.t += h;
    if (o.flat) return true;
    if (o.kind === 'rocket') {
      const f = o.t / o.T, k = Math.min(1, f * (o.k || 4)); o.s += o.vs * h; o.x = o.x0 + (o.tx - o.x0) * k; o.y = o.y0 + (1.15 - o.y0) * k;
      const q = this.#touch(o, h); if (q) { this.explode(q.c.x, 1, q.c.s, 1.2); if (o.s > p.s) this.hooks.bonus('FRIENDLY FIRE', 250); return false; }
    } else {
      o.vy -= (o.live ? o.g : G) * h; o.x += o.vx * h; o.y += o.vy * h; o.s += o.vs * h; o.rx += o.wx * h; o.rz += o.wz * h;
      if (Math.abs(o.x) > WALL - 0.3 && o.y < 4 && o.x * o.vx > 0) { o.vx *= -0.45; o.x = Math.sign(o.x) * (WALL - 0.3); }
      const q = this.#touch(o, h);
      if (q) { if (o.kind === 'grenade') return this.#detonate(o, p); if (!this.#ricochet(o, q, p)) return false; }
      if (o.y < RAD) {
        o.y = RAD; if (!ROAD.has(o.kind)) o.live = false;
        if (MUSH.has(o.kind)) { this.#splashRoad(o); return true; }
        if (!o.land++ && ROAD.has(o.kind) && !o.hitCar) { o.vs *= 0.3; o.vx *= 0.2; o.wx *= 0.3; o.wz = 0; }
        if (o.vy < -1.5) { o.vy *= o.kind === 'banana' ? -0.15 : -0.42; o.vs *= 0.8; o.vx *= 0.75; } else { const k = Math.exp(-3.5 * h); o.vy = 0; o.vs *= k; o.vx *= k; o.wx *= k; o.wz *= k; }
        if (ROAD.has(o.kind)) o.tx = o.x;
      }
    }
    const d = o.s - p.s + p.v * this.lag, was = o.d ?? 1e9, dx = Math.abs(p.x - (o.kind === 'rocket' ? o.tx : o.x)); o.d = d;
    if (o.kind === 'grenade') return o.land && d < 7 ? this.#detonate(o, p) : true;
    if (o.kind === 'banana' && o.live) { if (o.land && was > 2 && d <= 2 && dx < 1.15 && p.y < 0.6) { this.hooks.slip(Math.sign(o.x - p.x) || 1); return false; } return true; }
    if (o.live && was > GLASS && d <= GLASS + 0.02) { // reached the windscreen
      o.live = false; const rocket = o.kind === 'rocket';
      if (dx < (rocket ? 1.45 : 1.3) && o.y - p.y > 0.6 && o.y - p.y < 2.3) { if (rocket) { this.explode(o.x, 1, p.s + 3, 0.9); this.hooks.hurt((o.x - p.x) / 2, 'rocket'); } else this.splat(o.kind); return false; }
      this.hooks.bonus(rocket ? 'ROCKET DODGED' : 'DODGED', rocket ? 200 : 60); o.past = true;
    } else if (!o.live && !o.past && was > 2.4 && d <= 2.4 && dx < 1.15 && o.y < 2) { // debris: your bumper knocks it aside
      o.past = true; o.vs = p.v + 3 + R() * 4; o.vx = (Math.sign(o.x - p.x) || 1) * (4 + R() * 3); o.vy = 2 + R() * 3; o.wx = 12; this.hooks.thud(o.kind, o.x, 2);
    }
    return true;
  }

  #shots(dt, p, time) {
    const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n;
    this.shots = this.shots.filter((o) => {
      for (let i = 0; i < n; i++) if (this.lag = (n - 1 - i) * h, !this.#move(o, h, p)) // lag: cars have already moved a full frame, items catch up in steps
        { this.#drop(o); return false; }
      const d = o.s - p.s, m = o.m; if (d < -30 || d > 320 || o.t > 14) { this.#drop(o); return false; }
      m.position.set(o.x, o.kind === 'banana' && o.land && o.y <= RAD + 0.01 ? 0.02 : o.y, -d);
      if (o.kind === 'rocket') { m.rotation.set(0, 0, time * 8); this.puff(o.x, o.y, o.s + 1, 0.28 + R() * 0.2, 0.5, R() < 0.3 ? 1 : 3); }
      else if (!o.flat) o.kind === 'banana' && o.land && o.live ? m.rotation.set(0, o.rz, 0) : m.rotation.set(o.rx, 0, o.rz);
      if (o.ring) { o.ring.position.set(o.tx, 0.08, p.s - (o.land ? o.s : o.s1)); o.ring.visible = time * 6 % 1 < 0.65; }
      return true;
    });
  }

  // Something lands on the windscreen, right in your line of sight.
  splat(kind) {
    if (this.glass.length > 2) this.#clean(this.glass.shift());
    const o = new THREE.Group(), y = -0.04 + R() * 0.12, x = -0.2 + R() * 0.42, goo = this.M(this.goo[kind], o), it = this.M(this.geo[kind], o);
    goo.scale.setScalar(0.17 + R() * 0.05); goo.position.z = -0.12; goo.scale.multiplyScalar(kind === 'egg' ? 0.9 : 1.15); it.scale.setScalar(kind === 'egg' ? 0.3 : 0.32); it.rotation.z = (R() - 0.5) * 1.6; if (kind === 'plunger') it.rotation.set(0.5, Math.PI * 0.7, 0.3);
    o.rotation.x = 0.648; this.cockpit.scene.add(o); this.glass.push({ o, x, y, t: 0, it, kind }); this.hooks.splat(kind);
  }
  #clean(g) { this.cockpit.scene.remove(g.o); }
  wipeGlass() { if (this.glass.length && this.wipe <= 0) { this.wipe = 0.75; this.hooks.wipe(); } }
  #glass(dt) {
    if (this.wipe > 0) { this.wipe -= dt; const k = 1 - Math.max(0, this.wipe) / 0.75; this.cockpit.setWipers(Math.sin(k * Math.PI)); if (k > 0.45) for (const g of this.glass) g.fly ??= 0.0001; }
    this.glass = this.glass.filter((g) => {
      g.t += dt; if (g.fly) g.fly += dt; else g.y -= dt * 0.014; const pop = Math.min(1, g.t * 9), f = g.fly || 0;
      g.o.position.set(g.x + f * 2.2, g.y + f * 0.9, -0.92 + (g.y + 0.3) * 0.7575 - 0.015 - f * 0.5); g.o.scale.setScalar(pop * (1 + 0.25 * Math.max(0, 1 - g.t * 5))); g.it.rotation.z += f * dt * 20;
      if (g.t > 6.5 && !g.fly) this.wipeGlass(); if (f > 0.5) { this.#clean(g); return false; } return true;
    });
  }

  update(dt, p, dist, time, on) {
    if (on) {
      let i = 0; while (i + 1 < STAGES.length && dist >= STAGES[i + 1].at) i++;
      if (i !== this.stage) { this.stage = i; this.wait = 2.5; this.hooks.stage(i, STAGES[i]); }
      const S = STAGES[i]; if (S.every && !this.att && (this.wait -= dt) < 0) { const k = pick(S.kinds); this.wait = this.begin(k, p) ? S.every * (0.75 + R() * 0.5) * Math.max(0.55, 1 - Math.max(0, dist - 6300) / 25000) : 0.4; }
    } else if (this.att) this.endAttack();
    this.#attack(dt, p, time); this.#shots(dt, p, time); this.#glass(dt);
    for (const q of this.puffs) if (q.m.visible) { q.t += dt; const k = q.t / q.T; if (k >= 1) { q.m.visible = false; continue; } q.v[1] -= q.g * dt; q.x += q.v[0] * dt; q.y += q.v[1] * dt; q.s += q.v[2] * dt; q.m.position.set(q.x, q.y, p.s - q.s); q.m.scale.setScalar(q.r * Math.sin(Math.min(1, k * 1.15 + 0.12) * Math.PI * 0.92 + 0.05)); }
  }
  // screen position for the shout bubble
  project(c, h, cam) { const v = c.mesh.position, d = -v.z; this.v ??= new THREE.Vector3(); this.v.set(v.x + U.uBend.value.x * d * d, h + U.uBend.value.y * d * d, v.z).project(cam); return this.v; }
}
