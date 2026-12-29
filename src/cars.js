import * as THREE from 'three';
import { Builder } from './builder.js';

const GLASS = '#3b3a5a', DARK = '#2c2640', TYRE = '#221d33', TAIL = '#ff4a3a', AMBER = '#ffa640', HEAD = '#fff0c8', PLATE = '#e6dccb';
export const RAMP = 2.4; // height of a ramp truck's top edge
export const TYPES = {
  police: { h: 1.6, brake: .76, w: 1.8, l: 4.6, weight: 0, colors: ['#f2f0f6'] },
  ramp: { h: 2.4, brake: .5, w: 2.7, l: 9, weight: 0, colors: ['#ffc23d'] },
  sedan: { h: 1.42, brake: 0.76, w: 1.8, l: 4.6, weight: 5, colors: ['#5f8fc4', '#d9d3dc', '#b9554c', '#4a4f7e', '#c98f9d', '#8d86a8'] },
  hatch: { h: 1.48, brake: 0.78, w: 1.74, l: 3.9, weight: 3, colors: ['#d98a96', '#69a59b', '#e0b266', '#cfc9d6'] },
  taxi: { h: 1.5, brake: 0.76, w: 1.8, l: 4.6, weight: 1.5, colors: ['#f0b84a'] },
  van: { h: 2.08, brake: 0.9, w: 2.0, l: 5.2, weight: 2, colors: ['#dcd5df', '#7fa3c9', '#c7674f'] },
  bus: { h: 3.0, brake: 0.95, w: 2.5, l: 11, weight: 1.2, colors: ['#5f94d6', '#cfc6da'] },
  box: { h: 3.5, brake: 0.72, w: 2.4, l: 8, weight: 1.6, colors: ['#e0573c', '#c9bfd2', '#5a8f96'] },
  semi: { h: 4.0, brake: 0.82, w: 2.5, l: 15.5, weight: 1.2, colors: ['#a89bc0', '#d85c3f', '#6f8db8'] },
};
const cache = new Map();
// Brake lights: a hot core in a wide glow, shown only while slowing.
export function brakeGeometry(type) {
  const key = 'brake' + type, { w, l, brake } = TYPES[type];
  if (!cache.has(key)) { const b = new Builder(); for (const s of [-1, 1]) b.box(s * (w / 2 - 0.27), brake, l / 2 + 0.035, 0.52, 0.24, 0.06, '#ff2a1c', 1).box(s * (w / 2 - 0.27), brake, l / 2 + 0.05, 0.36, 0.12, 0.06, '#ffd9b8', 1); cache.set(key, b.build()); }
  return cache.get(key);
}

function wheels(b, x, zs, r = 0.33) {
  for (const z of zs) for (const s of [-1, 1]) {
    b.rod([s * (x - 0.2), r, z], [s * x, r, z], r, r, TYRE, 0, 12).rod([s * x, r, z], [s * (x + 0.02), r, z], r * 0.55, r * 0.5, '#a79db5', 0, 8);
  }
}
function lights(b, w, zBack, zFront, y, h = 0.15, lw = 0.38) {
  for (const s of [-1, 1]) {
    b.box(s * (w / 2 - lw / 2 - 0.07), y, zBack + 0.015, lw, h, 0.06, TAIL, 1).box(s * (w / 2 - 0.1), y, zBack + 0.02, 0.12, h, 0.07, AMBER, 2);
    b.box(s * (w / 2 - 0.25), y - 0.08, -zFront - 0.01, 0.34, 0.17, 0.06, HEAD, 1);
  }
  b.box(0, y - 0.1, zBack + 0.02, 0.5, 0.13, 0.05, PLATE);
}
const shadow = (b, w, l) => b.quad([-w / 2 - 0.12, 0.02, l / 2 + 0.15], [w / 2 + 0.12, 0.02, l / 2 + 0.15], [w / 2 + 0.12, 0.02, -l / 2], [-w / 2 - 0.12, 0.02, -l / 2], '#54405a', 4);

function car(b, t, paint, { roof, cabin, tail }) {
  const { w, l } = t, z = l / 2, x = w / 2;
  b.extrude([[z - 0.06, 0.3], [z, 0.55], [z - 0.05, tail], [-z * 0.32, tail - 0.02], [-z + 0.14, tail - 0.16], [-z, 0.55], [-z + 0.08, 0.3]], -x, x, paint);
  b.box(0, 0.42, z, w * 0.98, 0.2, 0.12, DARK).box(0, 0.42, -z, w * 0.98, 0.2, 0.12, DARK).box(0, 0.3, 0, w * 1.01, 0.12, l * 0.62, DARK);
  const [z0, z1, t0, t1] = cabin, q = b.frustum(0, tail - 0.02, (z0 + z1) / 2, w * 0.94, z0 - z1, roof, w * 0.76, t0 - t1, (t0 + t1) / 2 - (z0 + z1) / 2, paint);
  b.inset(q[0], 0.08, 0.14, 0.92, 0.88, GLASS).inset(q[2], 0.06, 0.1, 0.94, 0.9, GLASS);
  for (const s of [q[1], q[3]]) b.inset(s, 0.08, 0.12, 0.47, 0.88, GLASS).inset(s, 0.52, 0.12, 0.92, 0.88, GLASS);
  for (const s of [-1, 1]) b.box(s * (x + 0.08), tail + 0.05, z1 + 0.25, 0.16, 0.13, 0.09, paint);
  lights(b, w, z, z, tail - 0.17); wheels(b, x + 0.01, [z * 0.62, -z * 0.62]);
}

const BUILD = {
  sedan: (b, t, c) => car(b, t, c, { roof: 1.42, tail: 0.93, cabin: [1.55, -0.95, 0.85, -0.25] }),
  taxi(b, t, c) { BUILD.sedan(b, t, c); b.box(0, 1.5, 0.3, 0.5, 0.17, 0.2, '#ffe9a8', 1).box(0, 0.7, 0, 1.83, 0.1, 2.6, DARK); },
  police(b, t, c) { BUILD.sedan(b, t, c); b.box(0, 0.66, 0, 1.83, 0.34, 1.9, '#2d3561').box(0, 0.6, 2.32, 1.1, 0.12, 0.04, '#2d3561').box(0, 1.47, 0.25, 1.4, 0.08, 0.42, DARK).box(0, 0.55, -2.36, 1.3, 0.5, 0.12, DARK); },
  ramp(b, t, c) { // a flatbed that is all ramp
    const { w, l } = t, z = l / 2, x = w / 2; b.extrude([[z, 0.12], [z, 0.24], [-z, RAMP], [-z, RAMP - 0.35]], -x, x, '#6a5a78');
    for (const s of [-1, 1]) b.extrude([[z - 0.1, 0.2], [z - 0.1, 0.42], [-z, RAMP + 0.18], [-z, RAMP - 0.5]], s > 0 ? x - 0.14 : -x, s > 0 ? x : -x + 0.14, c);
    const Y = (q) => 0.24 + (z - q) / l * (RAMP - 0.24) + 0.03; for (let i = 0; i < 4; i++) { const q = z - 1.2 - i * 2; for (const s of [-1, 1]) b.quad([s * 0.95, Y(q), q], [0, Y(q - 1.1), q - 1.1], [0, Y(q - 1.7), q - 1.7], [s * 0.95, Y(q - 0.6), q - 0.6], '#ffd257', 1, [0, -20, q]); }
    b.box(0, 0.75, -z + 1.3, w * 0.9, 1.1, 2.4, c).box(0, 0.98, -z + 0.08, w * 0.8, 0.45, 0.06, GLASS).box(0, 0.62, -0.4, 1.1, 0.4, l - 3, DARK); lights(b, w, z - 0.1, z, 0.5, 0.16, 0.3); wheels(b, x, [z - 2.6, z - 3.6, -z + 1.3], 0.42);
  },
  hatch: (b, t, c) => car(b, t, c, { roof: 1.48, tail: 0.95, cabin: [1.88, -0.85, 1.45, -0.15] }),
  van(b, t, c) {
    const { w, l } = t, z = l / 2;
    b.extrude([[z, 0.35], [z, 1.95], [z - 0.15, 2.08], [-z + 1.5, 2.08], [-z + 0.6, 1.2], [-z, 1.0], [-z, 0.35]], -w / 2, w / 2, c);
    b.box(0, 1.6, z, w * 0.8, 0.5, 0.04, GLASS).box(0, 0.42, z, w, 0.2, 0.14, DARK).box(0, 1.1, z + 0.01, 0.03, 1.4, 0.04, DARK);
    for (const s of [-1, 1]) b.box(s * w / 2, 1.55, -z + 1.75, 0.03, 0.5, 0.9, GLASS);
    b.quad([-0.9, 1.25, -z + 0.62], [0.9, 1.25, -z + 0.62], [0.9, 2.0, -z + 1.38], [-0.9, 2.0, -z + 1.38], GLASS, 0, [0, 1, 0]);
    lights(b, w, z, z, 0.9, 0.34, 0.2); wheels(b, w / 2 + 0.01, [z * 0.6, -z * 0.62], 0.36);
  },
  bus(b, t, c) {
    const { w, l } = t, z = l / 2;
    b.frustum(0, 0.4, 0, w, l, 2.95, w * 0.96, l * 0.99, 0, c); b.box(0, 3.0, 0, w * 0.86, 0.14, l * 0.9, c);
    b.box(0, 0.5, 0, w + 0.03, 0.34, l + 0.08, DARK).box(0, 2.2, z, w * 0.84, 0.85, 0.04, GLASS).box(0, 1.95, -z, w * 0.9, 1.3, 0.06, GLASS);
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) b.box(s * (w / 2 - 0.015), 2.1, z - 1.2 - i * 1.7, 0.06, 0.85, 1.45, GLASS);
    b.box(0, 1.25, z, w * 0.5, 0.45, 0.05, DARK);
    lights(b, w, z, z, 0.95, 0.32, 0.26); wheels(b, w / 2 + 0.01, [z * 0.55, -z * 0.6], 0.48);
  },
  box(b, t, c) {
    const { w, l } = t, z = l / 2;
    b.box(0, 2.15, 1.05, w, 2.7, l - 2.2, c).box(0, 2.15, z + 0.0, w * 0.9, 2.4, 0.06, c).box(0, 2.15, z + 0.03, 0.05, 2.4, 0.05, DARK).box(0, 0.65, 0.4, w * 0.8, 0.35, l - 1, DARK);
    const q = b.frustum(0, 0.5, -z + 0.95, w * 0.94, 1.8, 2.5, w * 0.88, 1.4, 0.2, '#ddd4e2'); b.inset(q[2], 0.08, 0.5, 0.92, 0.9, GLASS).inset(q[1], 0.2, 0.5, 0.8, 0.88, GLASS).inset(q[3], 0.2, 0.5, 0.8, 0.88, GLASS);
    b.box(0, 0.55, z, w, 0.16, 0.16, DARK); lights(b, w, z, z, 0.72, 0.16, 0.3); wheels(b, w / 2, [z * 0.55, -z * 0.7], 0.46);
  },
  semi(b, t, c) {
    const { w, l } = t, z = l / 2;
    b.box(0, 2.6, 1.6, w, 2.8, l - 3.3, c).box(0, 2.6, z + 0.0, w * 0.92, 2.55, 0.06, c).box(0, 2.6, z + 0.04, 0.05, 2.5, 0.05, DARK).box(0, 1.0, 1.2, w * 0.55, 0.4, l - 3, DARK);
    const q = b.frustum(0, 0.6, -z + 1.25, w * 0.96, 2.4, 3.2, w * 0.9, 2.0, 0.2, '#e0573c'); b.inset(q[2], 0.08, 0.5, 0.92, 0.86, GLASS).inset(q[1], 0.35, 0.5, 0.85, 0.84, GLASS).inset(q[3], 0.15, 0.5, 0.65, 0.84, GLASS);
    b.box(0, 0.62, z, w, 0.18, 0.14, DARK); lights(b, w, z, z, 0.82, 0.18, 0.34);
    wheels(b, w / 2, [z - 1.1, z - 2.3, -z + 3.6, -z + 1.0], 0.5);
  },
};

export function carGeometry(type, color) {
  const key = type + color;
  if (!cache.has(key)) { const b = new Builder(), t = TYPES[type]; BUILD[type](b, t, color); shadow(b, t.w, t.l); cache.set(key, b.build()); }
  return cache.get(key);
}
export function pickType() {
  let r = Math.random() * Object.values(TYPES).reduce((a, t) => a + t.weight, 0);
  for (const k in TYPES) if ((r -= TYPES[k].weight) < 0) return k;
  return 'sedan';
}
