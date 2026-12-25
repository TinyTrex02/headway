import * as THREE from 'three';
const v = (a) => new THREE.Vector3(...a);

// Assembles flat-shaded, vertex-coloured low-poly geometry into a single draw call.
export class Builder {
  constructor() { this.p = []; this.n = []; this.c = []; this.f = []; this.m = null; }
  // `inside`: a point on the inner side, used to face the normal outward regardless of winding.
  tri(a, b, c, color, fx = 0, inside) {
    let [A, B, C] = [a, b, c].map((q) => (q.isVector3 ? q.clone() : v(q))), I = inside && (inside.isVector3 ? inside.clone() : v(inside));
    if (this.m) { [A, B, C].forEach((q) => q.applyMatrix4(this.m)); I?.applyMatrix4(this.m); }
    const n = B.clone().sub(A).cross(C.clone().sub(A)).normalize();
    if (I && n.dot(A.clone().add(B).add(C).divideScalar(3).sub(I)) < 0) n.negate();
    const k = new THREE.Color(color);
    for (const q of [A, B, C]) { this.p.push(q.x, q.y, q.z); this.n.push(n.x, n.y, n.z); this.c.push(k.r, k.g, k.b); this.f.push(fx); }
    return this;
  }
  quad(a, b, c, d, color, fx, inside) { return this.tri(a, b, c, color, fx, inside).tri(a, c, d, color, fx, inside); }
  // Box whose top may be a different size/position from its base.
  frustum(cx, y0, cz, w0, d0, y1, w1, d1, dz, color, fx = 0) {
    const f = (y, w, d, z) => [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([x, s]) => [cx + x * w / 2, y, cz + z + s * d / 2]);
    const b = f(y0, w0, d0, 0), t = f(y1, w1, d1, dz), i = [cx, (y0 + y1) / 2, cz + dz / 2], sides = [];
    for (let k = 0; k < 4; k++) { const j = (k + 1) % 4, q = [b[k], b[j], t[j], t[k]]; sides.push(q); this.quad(...q, color, fx, i); }
    this.quad(...t, color, fx, i).quad(...b, color, fx, i);
    return sides; // back(+z), right, front(-z), left
  }
  box(cx, cy, cz, w, h, d, color, fx = 0) { this.frustum(cx, cy - h / 2, cz, w, d, cy + h / 2, w, d, 0, color, fx); return this; }
  // Panel inset within a quad, lifted slightly off its surface.
  inset(q, u0, v0, u1, v1, color, fx = 0, lift = 0.012) {
    const [a, b, c, d] = q.map(v), at = (u, w) => a.clone().lerp(b, u).lerp(d.clone().lerp(c, u), w);
    const n = b.clone().sub(a).cross(d.clone().sub(a)).normalize().multiplyScalar(lift), P = [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)];
    const mid = P[0].clone().add(P[2]).multiplyScalar(0.5).sub(n.clone().multiplyScalar(5));
    P.forEach((q2) => q2.add(n));
    return this.quad(...P, color, fx, mid);
  }
  // Side profile [[z, y], ...] swept across x.
  extrude(profile, x0, x1, color, fx = 0) {
    const pts = profile.map(([z, y]) => new THREE.Vector2(z, y));
    if (THREE.ShapeUtils.area(pts) < 0) pts.reverse();
    for (const [x, s] of [[x0, -1], [x1, 1]]) for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(pts, []))
      this.tri(...[i, j, k].map((q) => [x, pts[q].y, pts[q].x]), color, fx, [x - s, pts[i].y, pts[i].x]);
    pts.forEach((a, i) => {
      const b = pts[(i + 1) % pts.length], mx = (a.x + b.x) / 2 - (b.y - a.y), my = (a.y + b.y) / 2 + (b.x - a.x);
      this.quad([x0, a.y, a.x], [x1, a.y, a.x], [x1, b.y, b.x], [x0, b.y, b.x], color, fx, [(x0 + x1) / 2, my, mx]);
    });
    return this;
  }
  geom(g, color, fx = 0, matrix) {
    g = g.index ? g.toNonIndexed() : g; if (matrix) g.applyMatrix4(matrix);
    const a = g.attributes.position, q = (i) => [a.getX(i), a.getY(i), a.getZ(i)];
    for (let i = 0; i < a.count; i += 3) this.tri(q(i), q(i + 1), q(i + 2), color, fx);
    return this;
  }
  // Cylinder between two points.
  rod(a, b, r0, r1, color, fx = 0, seg = 8) {
    const A = v(a), B = v(b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r1, r0, d.length(), seg);
    const m = new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1));
    return this.geom(g, color, fx, m);
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aFx', new THREE.Float32BufferAttribute(this.f, 1));
    g.computeBoundingSphere();
    return g;
  }
}
