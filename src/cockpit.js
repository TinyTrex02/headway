import * as THREE from 'three';
import { U, solid } from './shading.js';
import { Builder } from './builder.js';

const BODY = '#ff6a45', IN = '#40375c', IN2 = '#352d4f', INK = '#241d38', TRIM = '#a08e9e', PANEL = '#7d6353', BONE = '#c9b59c', SKIN = '#f4b88f', SLEEVE = '#c9bda6';
const WHEEL = { y: -0.30, z: -0.54, r: 0.185, tilt: -0.3 };

// Everything the driver sits in. Origin = resting eye position, metres, -z forward.
export class Cockpit {
  constructor(renderer) {
    this.scene = new THREE.Scene();
    this.mat = solid({ bend: 0, fog: 0, sun: new THREE.Vector3(-0.35, 0.8, 0.5) });
    this.#shell(); this.#dash(); this.#wheel(); this.#mirrors(renderer); this.#glass(); this.#pod(); this.#wounds();
  }
  mesh(b, parent = this.scene) { const m = new THREE.Mesh(b.build(), this.mat); m.frustumCulled = false; parent.add(m); return m; }

  #shell() {
    const b = new Builder(), beam = (a, c, w, d, col) => { // slab between two points: w across x, d along z
      const q = (p, s, t) => [p[0] + s * w / 2, p[1], p[2] + t * d / 2], i = a.map((v, k) => (v + c[k]) / 2);
      const A = [q(a, -1, 1), q(a, 1, 1), q(a, 1, -1), q(a, -1, -1)], C = [q(c, -1, 1), q(c, 1, 1), q(c, 1, -1), q(c, -1, -1)];
      for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; b.quad(A[k], A[j], C[j], C[k], col, 0, i); }
    };
    // windscreen pillars, roof lining
    beam([-0.66, -0.30, -0.92], [-0.52, 0.36, -0.42], 0.085, 0.10, INK); beam([-0.605, -0.30, -0.93], [-0.468, 0.36, -0.43], 0.022, 0.07, TRIM);
    beam([1.34, -0.30, -0.92], [1.20, 0.36, -0.42], 0.085, 0.10, INK); beam([1.285, -0.30, -0.93], [1.148, 0.36, -0.43], 0.022, 0.07, TRIM);
    b.box(0.34, 0.375, -0.36, 1.8, 0.10, 0.2, INK).box(0.34, 0.322, -0.45, 1.66, 0.022, 0.05, TRIM).box(0.34, 0.45, 0.2, 2.0, 0.08, 1.2, IN2);
    // doors and side-window frames
    for (const [x, s] of [[-0.68, -1], [1.36, 1]]) {
      b.box(x + s * 0.03, -0.62, -0.1, 0.1, 0.6, 1.7, INK).box(x - s * 0.02, -0.315, -0.1, 0.12, 0.03, 1.7, IN2).box(x - s * 0.05, -0.5, -0.25, 0.06, 0.05, 0.5, IN);
      beam([x, -0.30, -0.42], [x + (-s) * 0.12, 0.40, -0.10], 0.03, 0.055, TRIM);
      b.box(x, 0.05, 0.42, 0.1, 0.8, 0.14, INK);
    }
    // bonnet, cowl and wipers
    b.quad([-0.62, -0.335, -1.02], [1.30, -0.335, -1.02], [1.24, -0.365, -1.75], [-0.56, -0.365, -1.75], BODY, 0, [0.3, -2, -1.2]);
    b.quad([-0.56, -0.365, -1.75], [1.24, -0.365, -1.75], [1.16, -0.46, -2.05], [-0.48, -0.46, -2.05], '#d9502f', 0, [0.3, -2, -1.2]);
    b.quad([-0.36, -0.318, -1.03], [1.04, -0.318, -1.03], [0.92, -0.338, -1.72], [-0.24, -0.338, -1.72], '#ff7650', 0, [0.3, -2, -1.2]);
    b.quad([-0.36, -0.318, -1.03], [-0.24, -0.338, -1.72], [-0.30, -0.366, -1.74], [-0.44, -0.337, -1.02], '#c9472c', 0, [0.3, -2, -1.2]);
    b.quad([1.04, -0.318, -1.03], [0.92, -0.338, -1.72], [0.98, -0.366, -1.74], [1.12, -0.337, -1.02], '#c9472c', 0, [0.3, -2, -1.2]);
    b.box(0.34, -0.322, -0.955, 2.0, 0.02, 0.05, BONE);
    this.wipers = [-0.12, 0.58].map((x) => { // pivots lie in the plane of the glass
      const g = new THREE.Group(), w = new THREE.Group(), q = new Builder(); g.position.set(x, -0.294, -0.965); g.rotation.x = 0.648; g.add(w); this.scene.add(g);
      q.rod([0, 0, 0], [0.63, 0.012, 0], 0.008, 0.005, INK, 0, 5).rod([0, 0, 0], [0.34, 0.012, 0.004], 0.012, 0.009, INK, 0, 5); this.mesh(q, w); return w;
    });
    this.mesh(b);
  }

  #dash() {
    const b = new Builder();
    b.extrude([[-0.96, -0.32], [-0.70, -0.305], [-0.655, -0.33], [-0.63, -0.56], [-0.70, -0.9], [-0.96, -0.9]], -0.64, 1.32, IN);
    b.box(0.34, -0.60, -0.64, 1.96, 0.02, 0.05, INK);
    // binnacle
    b.box(0, -0.386, -0.635, 0.52, 0.205, 0.05, INK).box(0, -0.388, -0.612, 0.47, 0.17, 0.02, PANEL);
    // vents, radio, glovebox
    for (let i = 0; i < 5; i++) b.box(-0.36 - i * 0.026, -0.46, -0.638, 0.014, 0.1, 0.03, TRIM);
    b.box(0.47, -0.47, -0.635, 0.26, 0.085, 0.03, PANEL).box(0.47, -0.47, -0.62, 0.115, 0.04, 0.012, BONE).box(0.47, -0.47, -0.613, 0.1, 0.027, 0.008, '#4c4461');
    for (const x of [0.375, 0.565]) b.rod([x, -0.47, -0.63], [x, -0.47, -0.595], 0.018, 0.015, BONE, 0, 8);
    b.box(0.95, -0.46, -0.64, 0.42, 0.14, 0.02, IN2).box(0.95, -0.405, -0.628, 0.08, 0.014, 0.014, TRIM);
    // tunnel and gear lever
    b.box(0.42, -0.78, -0.35, 0.2, 0.25, 0.6, IN2).box(0.42, -0.655, -0.42, 0.14, 0.02, 0.2, INK);
    b.rod([0.42, -0.65, -0.42], [0.43, -0.505, -0.44], 0.011, 0.009, TRIM).geom(new THREE.IcosahedronGeometry(0.034, 1), INK, 0, new THREE.Matrix4().makeTranslation(0.43, -0.49, -0.44));
    this.mesh(b);

    const dial = (r, x, y, ticks, red, label) => {
      const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.translate(128, 128);
      g.fillStyle = '#2e2748'; g.beginPath(); g.arc(0, 0, 128, 0, 7); g.fill();
      for (let i = 0; i <= ticks; i++) {
        const a = (-220 + (260 * i) / ticks) * Math.PI / 180, big = i % 2 === 0; g.strokeStyle = i / ticks >= red ? '#ff5a3c' : '#efe2d2'; g.lineWidth = big ? 8 : 5;
        g.beginPath(); g.moveTo(Math.cos(a) * 108, Math.sin(a) * 108); g.lineTo(Math.cos(a) * (big ? 84 : 94), Math.sin(a) * (big ? 84 : 94)); g.stroke();
      }
      g.fillStyle = '#cbbccb'; g.font = '600 25px "Avenir Next Condensed",sans-serif'; g.textAlign = 'center'; g.fillText(label, 0, 74);
      const t = new THREE.CanvasTexture(c); t.anisotropy = 8;
      const f = new THREE.Mesh(new THREE.CircleGeometry(r, 12), new THREE.MeshBasicMaterial({ map: t })); f.position.set(x, y, -0.6); this.scene.add(f); (this.faces ??= []).push(f);
      const ring = new Builder(); ring.geom(new THREE.TorusGeometry(r, r * 0.11, 4, 10), BONE, 0, new THREE.Matrix4().makeTranslation(x, y, -0.597)); this.mesh(ring);
      const n = new Builder(); n.box(r * 0.34, 0, 0, r * 0.95, r * 0.11, 0.003, '#ff5a3c', 1).rod([0, 0, -0.002], [0, 0, 0.005], r * 0.12, r * 0.1, INK);
      const needle = this.mesh(n); needle.position.set(x, y, -0.592); return needle;
    };
    this.rpm = dial(0.066, -0.13, -0.385, 16, 0.8, 'RPM'); this.spd = dial(0.066, 0.13, -0.385, 14, 2, 'KM/H'); this.boost = dial(0.034, 0, -0.355, 6, 0.8, '');
  }

  #wheel() {
    const pivot = new THREE.Group(); pivot.position.set(0, WHEEL.y - 0.065, WHEEL.z + 0.02); pivot.rotation.x = WHEEL.tilt; this.scene.add(pivot);
    const w = this.wheel = new THREE.Group(); pivot.add(w);
    const b = new Builder(), r = WHEEL.r;
    b.geom(new THREE.TorusGeometry(r, 0.0135, 6, 18), INK);
    for (const s of [-1, 1]) b.rod([s * 0.03, -0.01, -0.01], [s * r * 0.95, 0.035, 0], 0.012, 0.012, '#1d1730').geom(new THREE.IcosahedronGeometry(0.018, 1), INK, 0, new THREE.Matrix4().makeTranslation(s * r * 0.72, 0.026, 0.004));
    b.rod([0, -0.03, -0.01], [0, -r * 0.95, 0], 0.012, 0.012, '#1d1730').rod([0, 0, -0.03], [0, 0, 0.018], 0.05, 0.036, IN2, 0, 8);
    this.mesh(b, w);
    const col = new Builder(); col.rod([0, 0, -0.18], [0, 0, -0.02], 0.045, 0.04, IN2, 0, 6).rod([0, 0, -0.06], [-0.13, 0.02, -0.06], 0.007, 0.009, INK, 0, 5); this.mesh(col, pivot);
    // hands ride the rim; forearms are re-aimed at the shoulders every frame
    this.arms = [-1, 1].map((s) => {
      const grip = new THREE.Group(); grip.position.set(s * r * 0.97, -0.03, 0.004); w.add(grip);
      const h = new Builder(); h.geom(new THREE.IcosahedronGeometry(0.027, 1), SKIN, 0, new THREE.Matrix4().makeScale(1.05, 1.35, 1)).rod([0, 0.018, 0.012], [-s * 0.036, 0.034, 0.017], 0.012, 0.009, SKIN, 0, 6);
      for (let i = 0; i < 4; i++) h.rod([s * 0.01, 0.024 - i * 0.017, 0.014], [-s * 0.014, 0.026 - i * 0.017, 0.019], 0.009, 0.0085, SKIN, 0, 5);
      this.mesh(h, grip);
      const a = new Builder(); a.rod([0, 0, 0], [0, 0.42, 0], 0.021, 0.034, SKIN, 0, 7).rod([0, 0.42, 0], [0, 1, 0], 0.052, 0.062, SLEEVE, 0, 7);
      const arm = this.mesh(a); return { grip, arm, shoulder: new THREE.Vector3(s * 0.25, -0.5, 0.08) };
    });
  }

  // Twin rocket tubes that rise out of the bonnet when you raise a finger.
  #pod() {
    const O = [0.36, -0.335, -1.42], hatch = new Builder(); hatch.box(O[0], O[1] + 0.012, O[2], 0.34, 0.012, 0.34, INK); this.hatch = this.mesh(hatch);
    this.pod = new THREE.Group(); this.pod.position.set(...O); this.scene.add(this.pod); const b = new Builder();
    b.rod([0, -0.1, 0], [0, 0.03, 0], 0.05, 0.035, IN2, 0, 8); this.mesh(b, this.pod); this.gun = new THREE.Group(); this.gun.position.y = 0.055; this.pod.add(this.gun);
    const g = new Builder(); g.box(0, 0, 0, 0.07, 0.05, 0.2, IN).box(0, 0.032, -0.02, 0.03, 0.018, 0.1, TRIM);
    for (const s of [-1, 1]) g.rod([s * 0.062, 0, 0.17], [s * 0.062, 0, -0.17], 0.04, 0.04, '#5d5480', 0, 10).rod([s * 0.062, 0, -0.16], [s * 0.062, 0, -0.19], 0.046, 0.046, BODY, 0, 10).rod([s * 0.062, 0, 0.15], [s * 0.062, 0, 0.18], 0.046, 0.046, INK, 0, 10).rod([s * 0.062, 0, 0.176], [s * 0.062, 0, 0.184], 0.03, 0.03, '#1a1428', 0, 10);
    this.mesh(g, this.gun);
    const led = (c) => [-1, 1].map((s) => { const q = new Builder(); q.box(s * 0.062, 0.046, 0.1, 0.022, 0.012, 0.05, c, 1); return this.mesh(q, this.gun); }); this.ready = led('#8dff7a'); this.empty = led('#ff3b22');
    // your pointing hand: fist, thumb, and one straight finger
    this.point = [-1, 1].map((s) => {
      const h = new Builder(); h.geom(new THREE.IcosahedronGeometry(0.03, 1), SKIN, 0, new THREE.Matrix4().makeScale(0.95, 1.1, 1.25)).rod([0, 0.016, -0.02], [0, 0.019, -0.062], 0.0098, 0.009, SKIN, 0, 7).rod([0, 0.019, -0.062], [0, 0.02, -0.1], 0.009, 0.0068, SKIN, 0, 7).rod([-s * 0.016, 0.022, 0.006], [-s * 0.022, 0.052, -0.012], 0.0095, 0.007, SKIN, 0, 6);
      for (let i = 0; i < 3; i++) h.rod([-s * 0.004, 0.002 - i * 0.0145, -0.034], [-s * 0.03, 0.002 - i * 0.0145, -0.026], 0.0088, 0.008, '#eaa67f', 0, 6);
      const m = this.mesh(h); m.visible = false; return m;
    }); this.raise = [0, 0];
  }

  // What a beaten-up car looks like from inside.
  #wounds() {
    const b = new Builder(); b.geom(new THREE.IcosahedronGeometry(1, 1), '#a08d9f', 0); const g = b.build(); this.fumes = Array.from({ length: 16 }, (_, i) => { const m = new THREE.Mesh(g, this.mat); m.frustumCulled = false; m.visible = false; this.scene.add(m); return { m, k: i / 16, x: Math.random() }; });
    const w = new Builder(); w.box(0, -0.315, -0.6, 0.05, 0.02, 0.01, '#ff2b1c', 1).box(-0.2, -0.325, -0.6, 0.03, 0.014, 0.01, '#ffb03c', 1).box(0.2, -0.325, -0.6, 0.03, 0.014, 0.01, '#ffb03c', 1); this.alarm = this.mesh(w); this.alarm.visible = false;
  }
  setHealth(hp, dt, time) {
    const bad = Math.max(0, (45 - hp) / 45), flick = hp < 22 && Math.sin(time * 31) * Math.sin(time * 7.3) > 0.35 ? 0.35 : 1; for (const f of this.faces) f.material.color.setScalar(flick); this.alarm.visible = hp < 30 && time * 2.4 % 1 < 0.55;
    for (const f of this.fumes) { f.m.visible = bad > 0; if (!bad) continue; f.k += dt * 0.95; if (f.k > 1) { f.k -= 1; f.x = Math.random(); } f.m.position.set(0.5 + f.x * 0.22 + f.k * 0.28, -0.4 + f.k * 0.34, -1.6 + f.k * 0.4); f.m.scale.setScalar((0.02 + 0.05 * f.k) * Math.min(1, (1 - f.k) * 3) * (0.45 + bad * 0.75)); f.m.rotation.set(f.x * 6, f.k * 3, 0); }
  }

  #mirrors(renderer) {
    const make = (w, h, fov, yaw) => {
      const rt = new THREE.WebGLRenderTarget(w, h, { samples: 2 }), cam = new THREE.PerspectiveCamera(fov, w / h, 0.5, 260);
      cam.rotation.set(-0.03, Math.PI + yaw, 0, 'YXZ'); return { rt, cam };
    };
    const mount = (rt, w, h, cut, casing, pos, rot) => {
      const g = new THREE.Group(), oct = (W, H, C) => { const x = W / 2, y = H / 2; return new THREE.Shape([[-x + C, -y], [x - C, -y], [x, -y + C], [x, y - C], [x - C, y], [-x + C, y], [-x, y - C], [-x, -y + C]].map((p) => new THREE.Vector2(...p))); };
      const b = new Builder(); b.geom(new THREE.ExtrudeGeometry(oct(w + 0.024, h + 0.024, cut + 0.006), { depth: 0.03, bevelEnabled: false }), casing, 0, new THREE.Matrix4().makeTranslation(0, 0, -0.032)); this.mesh(b, g);
      const geo = new THREE.ShapeGeometry(oct(w, h, cut)), p = geo.attributes.position, uv = geo.attributes.uv;
      for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 - p.getX(i) / w, 0.5 + p.getY(i) / h); // flipped: it is a mirror
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: rt.texture })); m.position.z = 0.001; g.add(m);
      g.position.set(...pos); g.rotation.set(rot[0], rot[1], 0, 'YXZ'); this.scene.add(g); return g;
    };
    this.rear = make(512, 144, 15, 0); this.side = make(192, 144, 22, -0.16);
    mount(this.rear.rt, 0.27, 0.074, 0.018, INK, [0.40, 0.165, -0.60], [0.1, -0.42]);
    mount(this.side.rt, 0.125, 0.092, 0.022, BODY, [-0.80, -0.225, -0.86], [0.08, 0.55]);
    const s = new Builder(); s.rod([0.40, 0.2, -0.62], [0.38, 0.33, -0.5], 0.012, 0.016, INK, 0, 6).box(0.40, 0.112, -0.605, 0.03, 0.022, 0.02, INK);
    s.rod([-0.78, -0.275, -0.87], [-0.69, -0.34, -0.82], 0.02, 0.028, BODY, 0, 6); this.mesh(s);
  }

  #glass() {
    this.crackCanvas = document.createElement('canvas'); this.crackCanvas.width = 1024; this.crackCanvas.height = 512;
    this.crackTex = new THREE.CanvasTexture(this.crackCanvas);
    const g = new THREE.PlaneGeometry(1.72, 0.82), m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: this.crackTex, transparent: true, depthWrite: false }));
    m.position.set(0.34, 0.02, -0.70); m.rotation.x = 0.65; m.visible = false; this.crack = m; this.scene.add(m);
  }
  setWipers(k) { for (const w of this.wipers) w.rotation.z = k * 1.8; }
  addCrack(x) { // x: -1..1 across the windscreen
    const c = this.crackCanvas, g = c.getContext('2d'), cx = (0.4 + x * 0.3) * c.width, cy = (0.35 + Math.random() * 0.35) * c.height;
    g.lineJoin = 'round';
    for (let i = 0; i < 15; i++) {
      let a = (i / 15) * 6.283 + Math.random() * 0.3, px = cx, py = cy; const n = 3 + Math.random() * 5;
      g.beginPath(); g.moveTo(px, py);
      for (let j = 0; j < n; j++) { a += (Math.random() - 0.5) * 0.55; const l = 14 + Math.random() * 40; g.lineTo((px += Math.cos(a) * l), (py += Math.sin(a) * l)); }
      g.strokeStyle = 'rgba(255,240,235,.75)'; g.lineWidth = 1.2 + Math.random() * 2; g.stroke();
    }
    for (const r of [16, 34]) { g.beginPath(); for (let i = 0; i <= 11; i++) { const a = (i / 11) * 6.283, q = r * (0.75 + Math.random() * 0.5); g.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); } g.strokeStyle = 'rgba(255,240,235,.6)'; g.lineWidth = 2; g.stroke(); }
    this.crackTex.needsUpdate = true; this.crack.visible = true;
  }
  clearCracks() { this.crackCanvas.getContext('2d').clearRect(0, 0, 1024, 512); this.crack.visible = false; }

  update({ steer, kmh, rpm, boost, aim, dt = 0.016 }) {
    this.wheel.rotation.z = -steer * 1.35;
    const a = (f) => (220 - 260 * Math.min(1, Math.max(0, f))) * Math.PI / 180;
    this.rpm.rotation.z = a(rpm); this.spd.rotation.z = a(kmh / 280); this.boost.rotation.z = a(boost);
    const p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3();
    this.wheel.parent.updateMatrixWorld(true);
    const up_ = aim?.up || 0; this.pod.visible = this.hatch.visible = up_ > 0.02;
    if (this.pod.visible) { this.pod.position.y = -0.45 + 0.115 * up_; this.gun.rotation.set(aim.y * 0.32 - 0.02 + aim.kick * 0.25, -aim.x * 0.75, 0, 'YXZ'); this.gun.position.z = aim.kick * 0.07; for (const i of [0, 1]) { this.ready[i].visible = aim.ammo > i; this.empty[i].visible = aim.ammo <= i; } }
    this.arms.forEach(({ grip, arm, shoulder }, i) => {
      grip.rotation.z = steer * 0.8; grip.getWorldPosition(p);
      const want = aim?.hand && (i === 1) === aim.right ? 1 : 0, k = this.raise[i] += (want - this.raise[i]) * (1 - Math.exp(-12 * dt)), q = this.point[i], s = i ? 1 : -1; // hand off the wheel
      grip.visible = k < 0.12; q.visible = !grip.visible;
      if (q.visible) { const e = k * k * (3 - 2 * k); p.lerp(d.set(s * 0.27 + aim.x * 0.09, -0.165 + aim.y * 0.07 + aim.kick * 0.025, -0.56), e); q.position.copy(p); q.rotation.set(0.12 + aim.y * 0.35 + aim.kick * 0.5, -aim.x * 0.6 + s * 0.22, 0, 'YXZ'); }
      d.copy(shoulder).sub(p);
      arm.position.copy(p); arm.scale.set(1, d.length(), 1); arm.quaternion.setFromUnitVectors(up, d.normalize());
    });
  }

  // One mirror per frame is plenty.
  renderMirrors(renderer, world, eye, yaw, frame) {
    const m = frame % 2 ? this.side : this.rear;
    m.cam.position.set(eye.x + (m === this.side ? -0.6 : 0.36), eye.y + (m === this.side ? -0.1 : 0.2), m === this.side ? 0 : 2.2);
    m.cam.rotation.y = Math.PI + yaw + (m === this.side ? -0.12 : 0);
    renderer.setRenderTarget(m.rt); renderer.clear(); renderer.render(world, m.cam); renderer.setRenderTarget(null);
  }
}
