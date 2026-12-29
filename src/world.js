import * as THREE from 'three';
import { U, solid, roadMaterial, skyMaterial, bakeSky, WALL } from './shading.js';
import { Builder } from './builder.js';
import { Billboards } from './billboards.js';
import { Bridge } from './bridge.js';

const rnd = ((s) => () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 | 0) >>> 0) / 4294967296)(77);
const mod = (a, b) => ((a % b) + b) % b;
const bendAt = (s) => (Math.sin(s / 310) * 0.62 + Math.sin(s / 127 + 1) * 0.38) * 0.00026 * Math.min(1, s / 300);
const hillAt = (s) => Math.sin(s / 430 + 2) * 0.00005;

export class World {
  constructor(renderer) {
    this.scene = new THREE.Scene(); this.scene.matrixWorldAutoUpdate = true;
    this.mat = solid(); this.farMat = solid({ bend: 0, fog: 0.42 });
    this.loops = [];

    const sky = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), skyMaterial(bakeSky(renderer)));
    sky.renderOrder = -10; sky.frustumCulled = false; this.scene.add(sky);

    const g = new THREE.PlaneGeometry(170, 1100, 1, 220).rotateX(-Math.PI / 2).translate(-10, 0, -340);
    this.add(new THREE.Mesh(g, roadMaterial()));
    this.#skyline(); this.#roadside(); this.#buildings(); this.#finish(); this.bridge = new Bridge(this.scene, this.mat, (t, c) => this.#signMaterial(t, c)); this.boards = new Billboards(renderer, this.scene, this.mat);
  }
  add(m) { m.frustumCulled = false; this.scene.add(m); return m; }

  // Everything repeating is one instanced mesh that slides by one period: no per-instance updates.
  #loop(geo, period, from, to, phase = 0) {
    const n = Math.floor((to - from) / period), m = new THREE.InstancedMesh(geo, this.mat, n), M = new THREE.Matrix4();
    for (let i = 0; i < n; i++) m.setMatrixAt(i, M.makeTranslation(0, 0, -(from + i * period)));
    geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(n), 1));
    this.add(m); this.loops.push([m, period, phase]); return m;
  }

  #roadside() {
    let b = new Builder(); const T = '#4f9a94', T2 = '#3f807f', L = '#e8c3a6';
    // right: tall teal noise barrier
    b.box(WALL + 0.35, 0.45, 0, 0.7, 0.9, 12.02, L).box(WALL + 0.5, 2.5, 0, 0.16, 3.3, 12.02, T).box(WALL + 0.5, 4.2, 0, 0.3, 0.16, 12.02, '#6db3a8');
    b.box(WALL + 0.42, 2.5, 6, 0.3, 3.5, 0.24, T2).box(WALL + 0.42, 2.5, 0, 0.24, 3.5, 0.14, T2);
    this.right = this.#loop(b.build(), 12, -190, 830); b = new Builder();
    // left: low median, then the far wall of the oncoming side
    b.box(-WALL - 0.4, 0.4, 0, 0.7, 0.8, 12.02, L).box(-WALL - 0.4, 1.15, 0, 0.14, 0.7, 12.02, T2).box(-WALL - 0.4, 0.95, 6, 0.24, 1.2, 0.2, '#35666c');
    b.box(-30.8, 1.6, 0, 0.5, 3.2, 12.02, T2).box(-30.8, 3.3, 0, 0.7, 0.2, 12.02, '#6db3a8').box(-30.6, 1.6, 6, 0.5, 3.2, 0.3, '#35666c');
    this.#loop(b.build(), 12, -190, 830);

    b = new Builder(); const P = '#6f6484'; // street lamps
    b.rod([-WALL - 0.4, 0.8, 0], [-WALL - 0.4, 9, 0], 0.13, 0.08, P).rod([-WALL - 0.4, 8.9, 0], [-WALL + 2.4, 9.5, 0], 0.07, 0.06, P);
    b.rod([-WALL - 0.4, 8.9, 0], [-WALL - 3.2, 9.5, 0], 0.07, 0.06, P);
    for (const x of [-WALL + 2.5, -WALL - 3.3]) b.geom(new THREE.IcosahedronGeometry(0.34, 1), '#ffedc4', 1, new THREE.Matrix4().makeTranslation(x, 9.4, 0));
    this.#loop(b.build(), 48, -144, 830, -8);

    b = new Builder(); // power lines on the left
    b.rod([-35, 0, 0], [-35, 13, 0], 0.2, 0.13, '#4a3d5c').box(-35, 12, 0, 4.4, 0.18, 0.18, '#4a3d5c').box(-35, 10.6, 0, 3.4, 0.18, 0.18, '#4a3d5c');
    for (const [x, y] of [[-37, 12], [-33, 12], [-36.5, 10.6], [-33.5, 10.6]]) for (let i = 0; i < 6; i++) {
      const sag = (t) => y - 2.2 * (1 - (2 * t - 1) ** 2);
      b.rod([x, sag(i / 6), -i * 10], [x, sag((i + 1) / 6), -(i + 1) * 10], 0.035, 0.035, '#4a3d5c', 0, 3);
    }
    this.#loop(b.build(), 60, -120, 600);

    // signs and overpasses, reused as they pass
    this.signs = ['POOR CHOICES ↗|300 m', 'YOUR MOM ↑|2 km', 'NOWHERE ↗|500 m'].map((t, i) => {
      const o = new THREE.Group(), s = new Builder();
      s.rod([WALL + 0.4, 0, 0], [WALL + 0.4, 8.6, 0], 0.18, 0.18, P).box(WALL - 3, 8.5, 0, 7.4, 0.25, 0.25, P).box(WALL - 3.4, 7, 0.02, 5.4, 3, 0.12, '#2f57a0');
      const frame = new THREE.Mesh(s.build(), this.mat); frame.frustumCulled = false; o.add(frame);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 2.8, 4, 1), this.#signMaterial(t)); face.position.set(WALL - 3.4, 7, 0.1); face.frustumCulled = false; o.add(face);
      this.scene.add(o); return { o, s: 420 + i * 700, gap: 2100 };
    });
    b = new Builder();
    b.box(-10, 8.2, 0, 62, 1.5, 9, '#8a7490').box(-10, 9.4, 4.5, 62, 1.1, 0.25, '#b592a0').box(-10, 9.4, -4.5, 62, 1.1, 0.25, '#b592a0');
    for (const x of [-32.5, -9.8, 11.2]) b.box(x, 3.8, 0, 1, 7.6, 5, '#776484');
    const br = this.add(new THREE.Mesh(b.build(), this.mat)); this.signs.push({ o: br, s: 900, gap: 1700 });
  }

  #finish() {
    const b = new Builder(); for (const x of [-WALL, WALL]) b.box(x, 4, 0, 0.7, 8, 0.7, '#ff6a45');
    for (let r = 0; r < 3; r++) for (let c = 0; c < 20; c++) b.box(-9 + c * 0.95, 6.2 + r * 0.95, 0, 0.95, 0.95, 0.3, (r + c) % 2 ? '#fff4e6' : '#241d38', 4);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 15; c++) { const x = -7.2 + c * 0.96, z = r * 1.1; b.quad([x, 0.05, z], [x + 0.96, 0.05, z], [x + 0.96, 0.05, z - 1.1], [x, 0.05, z - 1.1], (r + c) % 2 ? '#fff4e6' : '#241d38', 4); }
    this.finish = this.add(new THREE.Mesh(b.build(), this.mat)); this.finish.visible = false;
  }
  // Open the right-hand barrier where the exit is.
  #openWall(dist) {
    const k = Math.floor(dist / 12), key = k + this.bridge.s; if (key === this.wallKey) return; this.wallKey = key; const M = new THREE.Matrix4();
    for (let i = 0; i < this.right.count; i++) { const s = k * 12 - 190 + i * 12; this.bridge.gap(s) ? M.makeScale(0, 0, 0) : M.makeTranslation(0, 0, 190 - i * 12); this.right.setMatrixAt(i, M); } this.right.instanceMatrix.needsUpdate = true;
  }
  #signMaterial(text, bg = '#2f57a0') {
    const c = document.createElement('canvas'); c.width = 512; c.height = 276; const x = c.getContext('2d');
    x.fillStyle = bg; x.fillRect(0, 0, 512, 276); x.strokeStyle = '#e9e4f2'; x.lineWidth = 8; x.strokeRect(12, 12, 488, 252);
    x.fillStyle = '#f4effa'; x.textAlign = 'center'; x.font = '700 82px "DIN Condensed","Avenir Next Condensed",sans-serif';
    text.split('|').forEach((t, i) => x.fillText(t, 256, 118 + i * 100, 450));
    const t = new THREE.CanvasTexture(c); t.anisotropy = 8;
    return new THREE.ShaderMaterial({
      uniforms: { ...U, t: { value: t } },
      vertexShader: 'uniform vec2 uBend; varying vec2 v; varying float d; void main(){ v=uv; vec4 w=modelMatrix*vec4(position,1.); d=-w.z; w.x+=uBend.x*d*d; w.y+=uBend.y*d*d; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: 'uniform sampler2D t; uniform vec3 u_fog; uniform float uNight; varying vec2 v; varying float d; void main(){ gl_FragColor=vec4(mix(texture2D(t,v).rgb*mix(.95,.8,uNight),u_fog,1.-exp(-pow(abs(d)*.0021,1.6))),1.); }',
    });
  }

  #towerGeo() { const b = new Builder(); b.frustum(0, 0, 0, 1, 1, 1, 1, 1, 0, '#6b587f', 3); return b.build(); }

  #buildings() {
    const N = 90, geo = this.#towerGeo(); this.L = 1800;
    geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: N }, rnd), 1));
    this.city = this.add(new THREE.InstancedMesh(geo, this.mat, N)); this.city.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.plots = Array.from({ length: N }, (_, i) => {
      const left = i % 2, w = 14 + rnd() * 16, tall = rnd() < 0.16;
      return { s: (i / N) * this.L, x: left ? -(72 + rnd() * 130) : 52 + rnd() * 130, w, d: 14 + rnd() * 16, h: tall ? 36 + rnd() * 34 : 7 + rnd() * 17 };
    });
  }

  #skyline() {
    const far = this.far = new THREE.Group(), N = 130, geo = this.#towerGeo(), M = new THREE.Matrix4();
    geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: N }, rnd), 1));
    const m = new THREE.InstancedMesh(geo, this.farMat, N);
    for (let i = 0; i < N; i++) {
      const front = i < 80, a = front ? (rnd() - 0.5) * 1.5 : rnd() * Math.PI * 2, r = 900 + rnd() * 260, core = front ? Math.exp(-((a - 0.12) ** 2) * 9) : 0.2;
      const h = 18 + rnd() * 45 + core * rnd() * 95, w = 14 + rnd() * 22;
      m.setMatrixAt(i, M.makeRotationY(-a).setPosition(Math.sin(a) * r, -12, -Math.cos(a) * r).scale(new THREE.Vector3(w, h + 12, w)));
    }
    m.frustumCulled = false; far.add(m);
    const b = new Builder(), G = '#75607f', K = '#54476b', S = (y, r) => [0, y, 0].concat(r);
    b.rod([0, -12, 0], [0, 118, 0], 7, 3, G).rod([0, 112, 0], [0, 119, 0], 6, 13, K).rod([0, 119, 0], [0, 125, 0], 13, 9, G).rod([0, 125, 0], [0, 150, 0], 2.6, 1.8, G).rod([0, 150, 0], [0, 178, 0], 1, 0.5, K);
    b.geom(new THREE.IcosahedronGeometry(2.1, 0), '#ff5a4a', 1, new THREE.Matrix4().makeTranslation(0, 179, 0));
    const t = new THREE.Mesh(b.build(), this.farMat); t.position.set(75, 0, -960); t.frustumCulled = false; far.add(t);
    this.scene.add(far);
  }

  update(dist, ds) {
    const k = bendAt(dist);
    U.uBend.value.set(k, hillAt(dist)); U.uDist.value = dist % 1536;
    U.uHeading.value += 2 * k * ds; U.uHeading.value *= 1 - Math.min(0.5, Math.abs(ds) * 0.0004);
    this.far.rotation.y = U.uHeading.value;
    for (const [m, p, ph] of this.loops) m.position.z = mod(dist - ph, p);
    for (const o of this.signs) { while (o.s < dist - 180) o.s += o.gap; o.o.position.z = dist - o.s; o.o.visible = o.s - dist < 800 && !this.bridge.covers(o.s); }
    this.bridge.update(dist); this.#openWall(dist); this.boards.update(dist, this.signs, this.bridge);
    const M = new THREE.Matrix4();
    this.plots.forEach((p, i) => this.city.setMatrixAt(i, M.makeScale(p.w, p.h, p.d).setPosition(p.x, -1, -(mod(p.s - dist + 200, this.L) - 200))));
    this.city.instanceMatrix.needsUpdate = true;
    return k;
  }
}
