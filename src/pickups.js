import * as THREE from 'three';
import { Builder } from './builder.js';
import { laneX } from './traffic.js';
const R = Math.random;

// Things worth swerving for. What appears depends on what you need.
export class Pickups {
  constructor(scene, mat) {
    this.scene = scene; this.mat = mat; const ring = (b, c) => b.geom(new THREE.TorusGeometry(1.05, 0.09, 5, 22), c, 1).rod([0, 1.2, 0], [0, 6.5, 0], 0.045, 0.01, c, 1, 5);
    const g = {}; let b = new Builder(); b.box(0, 0, 0, 0.36, 1.15, 0.3, '#ffffff', 1).box(0, 0, 0, 1.15, 0.36, 0.3, '#ffffff', 1).box(0, 0, 0, 0.24, 1.0, 0.36, '#3fc46a', 1).box(0, 0, 0, 1.0, 0.24, 0.36, '#3fc46a', 1); ring(b, '#6dff94'); g.repair = b.build();
    b = new Builder(); const s = new THREE.Shape([[0, -0.72], [0.55, -0.2], [0.55, 0.48], [0, 0.66], [-0.55, 0.48], [-0.55, -0.2]].map((p) => new THREE.Vector2(...p))), at = (k, z, d) => { const q = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); q.scale(k, k, 1); q.translate(0, 0, z); return q; };
    b.geom(at(1, -0.12, 0.24), '#ffffff', 1).geom(at(0.8, -0.16, 0.32), '#3f9fe0', 1); ring(b, '#7fe0ff'); g.shield = b.build();
    b = new Builder(); b.rod([0, -0.6, 0], [0, 0.35, 0], 0.22, 0.22, '#fff1e2', 1, 10).rod([0, 0.35, 0], [0, 0.85, 0], 0.22, 0.02, '#ff4b33', 1, 10).box(0, -0.48, 0, 0.95, 0.3, 0.05, '#ff4b33', 1).box(0, -0.48, 0, 0.05, 0.3, 0.95, '#ff4b33', 1); ring(b, '#ffb03c'); g.rocket = b.build();
    this.geo = g; this.a = []; this.reset(0);
  }
  reset(s) { for (const q of this.a) this.scene.remove(q.m); this.a = []; this.next = s + 260; }
  add(kind, x, y, s) { const m = new THREE.Mesh(this.geo[kind], this.mat); m.frustumCulled = false; this.scene.add(m); this.a.push({ kind, x, y, s, m, t: R() * 6 }); }
  // need: { hp, shield, ammo, armed, fight }
  choose(n) {
    const w = { repair: n.hp < 35 ? 5 : n.hp < 70 ? 2.2 : n.hp < 100 ? 0.8 : 0, shield: n.shield ? 0 : 1, rocket: !n.armed || n.ammo >= 5 ? 0 : (n.ammo ? (n.ammo < 3 ? 2 : 1) : 4) * (n.fight ? 3 : 1) };
    let r = R() * (w.repair + w.shield + w.rocket); for (const k in w) if ((r -= w[k]) < 0) return k; return null;
  }
  update(dt, p, need, bridge, onTake) {
    while (this.next < p.s + 330) { const k = this.choose(need); if (k && !(bridge.covers(this.next) && this.next > bridge.s + 480)) this.add(k, laneX((R() * 4) | 0), 0, this.next); this.next += (need.fight ? 85 : 165) + R() * (need.fight ? 40 : 110); }
    this.a = this.a.filter((q) => {
      const d = q.s - p.s, near = Math.abs(p.y - q.y) < 2.2; q.t += dt; if (d < 14 && d > 0 && near && Math.abs(q.x - p.x) < 2.4) q.x += (p.x - q.x) * Math.min(1, 7 * dt); // a gentle pull, so a near miss counts
      if (d < 1.5 && d > -4 && near && Math.abs(q.x - p.x) < 1.7) { onTake(q.kind); this.scene.remove(q.m); return false; }
      if (d < -12) { this.scene.remove(q.m); return false; }
      q.m.position.set(q.x, q.y + 1.35 + Math.sin(q.t * 3) * 0.12, -d); q.m.rotation.y = Math.sin(q.t * 1.8) * 0.7; q.m.visible = d < 420; return true;
    });
  }
}
