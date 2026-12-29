import * as THREE from 'three';
import { U, WALL } from './shading.js';
import { Builder } from './builder.js';
import { LEN } from './bridge.js';

// Big roadside billboards. Original jokes, painted onto canvases at load time.
const W = 1024, H = 512, INK = '#241d38', FONT = '"Arial Black","Avenir Next Condensed",Impact,sans-serif';
const fill = (x, c) => { x.fillStyle = c; x.fillRect(0, 0, W, H); };
const rays = (x, a, b, cx = 760, cy = 270) => { fill(x, a); x.fillStyle = b; for (let i = 0; i < 24; i += 2) { x.beginPath(); x.moveTo(cx, cy); x.arc(cx, cy, 1200, i * Math.PI / 12, (i + 1) * Math.PI / 12); x.fill(); } };
// Lines of text, each shrunk to fit its box. [text, size, colour]
function say(x, lines, { cx = 330, w = 580, y = 0, line = '' } = {}) {
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
  let h = 0; const L = lines.map(([t, s, c]) => { x.font = `900 ${s}px ${FONT}`; const k = Math.min(s, s * w / x.measureText(t).width); h += k * 1.08; return [t, k, c]; });
  let at = (H - h) / 2 + y; for (const [t, k, c] of L) { x.font = `900 ${k}px ${FONT}`; at += k * 0.54; if (line) { x.strokeStyle = line; x.lineWidth = k * 0.16; x.strokeText(t, cx, at); } x.fillStyle = c; x.fillText(t, cx, at); at += k * 0.54; }
}
const emoji = (x, e, px, py, s, r = 0) => { x.save(); x.translate(px, py); x.rotate(r); x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `${s}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`; x.fillStyle = '#000'; x.fillText(e, 0, 0); x.restore(); };
const blob = (x, px, py, rx, ry, c, r = 0, lw = 9) => { x.beginPath(); x.ellipse(px, py, rx, ry, r, 0, 7); x.fillStyle = c; x.fill(); if (lw) { x.lineWidth = lw; x.strokeStyle = INK; x.stroke(); } };
const poly = (x, pts, c, lw = 9) => { x.beginPath(); pts.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](...p)); x.closePath(); x.fillStyle = c; x.fill(); if (lw) { x.lineWidth = lw; x.lineJoin = 'round'; x.strokeStyle = INK; x.stroke(); } };
const eyes = (x, px, py, s, dx = 0, dy = 0) => { for (const k of [-1, 1]) { blob(x, px + k * s * 1.05, py, s, s * 1.15, '#fff', 0, 7); blob(x, px + k * s * 1.05 + dx, py + dy, s * 0.32, s * 0.32, INK, 0, 0); } };
const scream = (x, px, py, w, h) => { blob(x, px, py, w, h, '#7a1f2e'); blob(x, px, py + h * 0.5, w * 0.6, h * 0.32, '#e86a78', 0, 0); };

function leader(x, cx = 780) { // a very important man with a very large hat
  poly(x, [[cx - 210, 520], [cx - 180, 390], [cx - 60, 350], [cx + 60, 350], [cx + 180, 390], [cx + 210, 520]], '#f3efe2');
  for (const k of [-1, 1]) { poly(x, [[cx + k * 110, 372], [cx + k * 215, 392], [cx + k * 220, 425], [cx + k * 115, 402]], '#f0b63a', 6); for (let i = 0; i < 6; i++) blob(x, cx + k * (70 + (i % 3) * 42), 435 + (i > 2 ? 44 : 0), 15, 15, ['#f0b63a', '#d8402e', '#4f9a94'][i % 3], 0, 5); }
  blob(x, cx, 245, 98, 122, '#d99a6c'); poly(x, [[cx - 96, 245], [cx - 60, 285], [cx, 275], [cx + 60, 285], [cx + 96, 245], [cx + 78, 345], [cx, 395], [cx - 78, 345]], '#33264a'); blob(x, cx, 312, 30, 10, '#a8433f', 0, 5);
  for (const k of [-1, 1]) blob(x, cx + k * 43, 218, 40, 29, '#1d1830', 0, 7); poly(x, [[cx - 8, 212], [cx + 8, 212], [cx + 8, 220], [cx - 8, 220]], INK, 0); for (const k of [-1, 1]) blob(x, cx + k * 43 - 12, 208, 11, 6, '#8d86c8', -0.4, 0);
  poly(x, [[cx - 108, 168], [cx - 150, 60], [cx, 18], [cx + 150, 60], [cx + 108, 168]], '#55663c'); poly(x, [[cx - 118, 186], [cx - 105, 148], [cx + 105, 148], [cx + 118, 186], [cx, 206]], '#2b2440'); emoji(x, '🐔', cx, 98, 74);
}
function frank(x, cx = 790) { // a hot dog who has just found out
  blob(x, cx, 330, 205, 118, '#d9954e', -0.12); blob(x, cx, 270, 235, 72, '#cf5a3c', -0.12); blob(x, cx + 8, 345, 208, 78, '#efb56a', -0.12);
  x.beginPath(); x.moveTo(cx - 190, 262); for (let i = 1; i < 9; i++) x.lineTo(cx - 190 + i * 44, 262 - i * 7 + (i % 2 ? -22 : 16)); x.lineWidth = 17; x.strokeStyle = '#ffd23d'; x.lineCap = 'round'; x.stroke();
  eyes(x, cx, 185, 48, 6, 8); scream(x, cx, 332, 46, 54); for (const k of [-1, 1]) emoji(x, '💧', cx + k * 165, 150, 52, k * 0.5);
}
function spud(x, cx = 790) { blob(x, cx, 280, 150, 195, '#c99a5b', 0.15); for (const [a, b] of [[-90, 330], [80, 400], [95, 200], [-60, 420]]) blob(x, cx + a, b, 13, 9, '#9a6f3a', 0, 0); eyes(x, cx, 215, 46, -14, 4); scream(x, cx, 345, 52, 64); poly(x, [[cx - 205, 90], [cx - 175, 75], [cx - 100, 225], [cx - 130, 240]], '#c9d3dc'); poly(x, [[cx - 245, 20], [cx - 205, 0], [cx - 172, 78], [cx - 210, 96]], '#d8402e'); }
function cone(x, cx = 790) { // regrets everything
  poly(x, [[cx - 185, 480], [cx - 185, 440], [cx + 185, 440], [cx + 185, 480]], '#e8602c'); poly(x, [[cx - 125, 440], [cx - 34, 90], [cx + 34, 90], [cx + 125, 440]], '#ff7a38'); poly(x, [[cx - 104, 360], [cx - 82, 275], [cx + 82, 275], [cx + 104, 360]], '#fff4e6'); poly(x, [[cx - 57, 180], [cx - 43, 125], [cx + 43, 125], [cx + 57, 180]], '#fff4e6');
  eyes(x, cx, 235, 40, 0, -10); x.beginPath(); x.moveTo(cx - 48, 392); x.quadraticCurveTo(cx, 345, cx + 48, 392); x.lineWidth = 11; x.strokeStyle = INK; x.stroke(); for (const k of [-1, 1]) { x.beginPath(); x.moveTo(cx + k * 20, 190); x.lineTo(cx + k * 84, 172); x.lineWidth = 13; x.stroke(); }
}
function vortex(x, cx = 815, cy = 256) { for (let i = 9; i > 0; i--) blob(x, cx + Math.sin(i) * 7, cy, i * 21, i * 25, i % 2 ? '#7ef25a' : '#2fae5c', i * 0.4, 0); x.lineWidth = 12; x.strokeStyle = '#e9ffd0'; x.beginPath(); for (let a = 0; a < 26; a += 0.2) x.lineTo(cx + Math.cos(a) * a * 7, cy + Math.sin(a) * a * 8.4); x.stroke(); }
const raccoon = (x, cx, cy, s) => { emoji(x, '🦝', cx, cy, s); poly(x, [[cx - s * 0.6, cy + s * 1.1], [cx - s * 0.42, cy + s * 0.5], [cx, cy + s * 0.72], [cx + s * 0.42, cy + s * 0.5], [cx + s * 0.6, cy + s * 1.1]], '#eef4f7'); };

const Y = '#ffe14a', C = '#fff8ec', R = '#d8322e';
const BOARDS = [ // [painter, effect] effect: 0 chasing bulbs, 1 neon flicker, 2 woozy wobble
  [(x) => { rays(x, '#c9302c', '#e2483a'); leader(x); say(x, [['VOTE FOR ME', 100, Y], ['OR FOR ME', 100, C], ['(it is one box)', 48, C]], { line: INK }); }, 0],
  [(x) => { rays(x, '#e0a52e', '#f2c04a'); leader(x); say(x, [["WORLD'S BEST LOVER", 90, R], ['Source: me, my mum', 54, INK], ['and state television', 54, INK]]); }, 0],
  [(x) => { rays(x, '#2f7d6e', '#3d9482'); leader(x); say(x, [['SPEED LIMIT', 90, C], ['IS HOW I FEEL', 90, Y], ['Today I feel 400', 54, C]], { line: INK }); }, 0],
  [(x) => { fill(x, '#f6d94a'); frank(x); say(x, [['THEY', 130, INK], ['EAT US,', 130, INK], ['GREG', 150, R]], { cx: 285, w: 480 }); }, 0],
  [(x) => { fill(x, '#7cc7d9'); spud(x); say(x, [['THE PEELER', 100, INK], ['SAID IT WAS', 80, INK], ['A MASSAGE', 110, R]], { cx: 295, w: 500 }); }, 0],
  [(x) => { fill(x, '#f2a0b8'); emoji(x, '🍩', 790, 256, 330); eyes(x, 790, 190, 38, 9, 4); say(x, [["YES, IT'S A HOLE", 90, INK], ['GROW UP', 130, R]]); }, 0],
  [(x) => { fill(x, '#3a2f63'); emoji(x, '🌮', 790, 250, 330, -0.15); eyes(x, 790, 215, 46, -16, 6); say(x, [['THE TACO', 110, Y], ['KNOWS WHAT', 90, C], ['YOU DID', 130, Y]]); }, 1],
  [(x) => { fill(x, '#8fd2c4'); cone(x); say(x, [['I TURNED MYSELF', 80, INK], ['INTO A TRAFFIC', 80, INK], ['CONE, KAREN', 110, R], ["and I can't turn back", 44, INK]]); }, 0],
  [(x) => { fill(x, '#1d1838'); vortex(x); raccoon(x, 815, 215, 150); say(x, [['DIMENSION 69', 100, '#7ef25a'], ['Same traffic.', 66, C], ['More butts.', 66, C]], { cx: 312, w: 530 }); }, 2],
  [(x) => { fill(x, '#22133d'); vortex(x); emoji(x, '🛏️', 815, 256, 190, 0.3); say(x, [['NOTHING', 110, '#7ef25a'], ['MATTERS', 110, '#7ef25a'], ['BUY A MATTRESS', 74, C]], { cx: 312, w: 530 }); }, 2],
  [(x) => { fill(x, '#fdfaf4'); say(x, [["size doesn't matter", 34, INK], ["(it's cold out here, ok?)", 20, '#7d7690']], { cx: 512, w: 900 }); }, 0],
  [(x) => { rays(x, '#ff7eb0', '#ff96c0', 800, 300); emoji(x, '🩲', 800, 260, 300, 0.2); say(x, [["HONK IF YOU'RE", 80, C], ['NOT WEARING', 90, C], ['PANTS', 170, Y]], { line: INK }); }, 1],
  [(x) => { fill(x, '#2f57a0'); x.fillStyle = '#e9e4f2'; x.fillRect(620, 110, 330, 330); x.fillStyle = '#b9b3cc'; for (let i = 0; i < 5; i++) x.fillRect(640, 130 + i * 62, 290, 48); say(x, [["CAN'T GET", 100, C], ['IT UP?', 140, Y], ['CALL DAVE', 80, C], ['Garage doors since 1987', 42, C]], { cx: 310, w: 540 }); }, 0],
  [(x) => { fill(x, '#141024'); say(x, [["WE'VE SEEN YOUR", 84, C], ['SEARCH HISTORY', 110, '#ff5a8a'], ['Holy shit, Kevin.', 78, Y]], { cx: 512, w: 920 }); }, 1],
  [(x) => { fill(x, '#ffb02e'); eyes(x, 512, 165, 118, 0, 46); say(x, [['WE SAW YOU PICK YOUR NOSE', 80, INK]], { cx: 512, w: 940, y: 165 }); }, 0],
  [(x) => { fill(x, '#9ad9e8'); emoji(x, '🚽', 790, 270, 330); say(x, [['DRIVE-THRU', 100, INK], ['COLON CLEANSE', 100, R], ["You won't need to stop", 46, INK]]); }, 0],
  [(x) => { rays(x, '#d92c6a', '#ea4a82', 800, 260); emoji(x, '🧀', 800, 260, 310, -0.2); say(x, [['HOT SINGLES', 105, Y], ['IN YOUR AREA', 90, C], ["They're cheese slices", 48, C]], { line: INK }); }, 1],
  [(x) => { fill(x, '#fdf3d8'); say(x, [['LOST:', 90, INK], ['ONE TESTICLE', 140, R], ['Sentimental value. Answers to "Lefty".', 54, INK]], { cx: 512, w: 930 }); }, 0],
  [(x) => { fill(x, '#1a1230'); say(x, [['STRIPPERS', 180, '#ff4fa0'], ['paint and wallpaper only, you animal', 48, C]], { cx: 512, w: 930 }); }, 1],
  [(x) => { fill(x, '#ff5a36'); say(x, [["IF YOU CAN READ THIS", 100, C], ["YOU'RE ABOUT TO", 80, C], ['CRASH, DUMBASS', 130, Y]], { cx: 512, w: 940, line: INK }); }, 0],
  [(x) => { x.translate(W, H); x.rotate(Math.PI); fill(x, '#4fae7a'); emoji(x, '🍺', 830, 256, 270, 0.4); say(x, [['THE GUY WHO', 85, C], ['HUNG THIS IS', 85, C], ['SHITFACED', 120, Y]], { line: INK }); }, 0],
  [(x) => { fill(x, '#e8dcff'); emoji(x, '🐐', 790, 256, 340); say(x, [['YOUR MUM SAYS HI', 90, INK], ["She's with me now", 70, R], ['- Goat', 60, INK]]); }, 0],
  [(x) => { rays(x, '#5b3fa8', '#6c50bc', 800, 256); emoji(x, '🍑', 800, 256, 310); say(x, [['GOT CRACK?', 120, Y], ['Phil fixes', 70, C], ['windscreens', 80, C]], { line: INK }); }, 0],
  [(x) => { fill(x, '#20483c'); emoji(x, '🦆', 800, 256, 330); say(x, [['NO ADVERT.', 100, C], ['JUST A DUCK.', 100, Y], ['His name is Bastard.', 56, C]]); }, 2],
];
const FW = 26, FH = 13, GAP = 140;

export class Billboards {
  constructor(renderer, scene, mat) {
    this.t0 = performance.now(); this.T = { value: 0 };
    this.skins = BOARDS.map(([paint, fx]) => {
      const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.save(); paint(x); x.restore();
      const t = new THREE.CanvasTexture(c); t.anisotropy = 8; renderer.initTexture(t); // upload now, so nothing hitches mid-race
      return new THREE.ShaderMaterial({
        uniforms: { ...U, t: { value: t }, T: this.T, fx: { value: fx } },
        vertexShader: 'uniform vec2 uBend; varying vec2 v; varying float d; void main(){ v=uv; vec4 w=modelMatrix*vec4(position,1.); d=-w.z; w.x+=uBend.x*d*d; w.y+=uBend.y*d*d; gl_Position=projectionMatrix*viewMatrix*w; }',
        fragmentShader: /* glsl */`
          uniform sampler2D t; uniform vec3 u_fog; uniform float uNight,T,fx; varying vec2 v; varying float d;
          void main(){
            vec2 q = v; if(fx > 1.5) q += vec2(sin(v.y*9.+T*3.), cos(v.x*8.+T*2.4))*.009;
            vec3 c = texture2D(t, clamp(q,.004,.996)).rgb*mix(1.,.9,uNight);
            if(fx > .5 && fx < 1.5) c *= .82+.18*step(.12, fract(sin(floor(T*11.))*43.7));
            vec2 e = min(v,1.-v)*vec2(${FW}.,${FH}.); float m = min(e.x,e.y);
            if(m < .42){                                            // ring of bulbs chasing round the edge
              float a = e.x < e.y ? v.y*${FH}. : v.x*${FW}.; vec2 b = vec2(fract(a/.75)-.5, (m-.21)/.75);
              float on = mod(floor(a/.75)+floor(T*7.),3.) < 1. ? 1. : .45;
              c = mix(vec3(.16,.12,.24), vec3(1.,.86,.5)*on, 1.-smoothstep(.2,.24,length(b)));
            }
            gl_FragColor = vec4(mix(c,u_fog,(1.-exp(-pow(abs(d)*.0021,1.6)))*.75),1.);
          }`,
      });
    });
    const b = new Builder(), P = '#4a3d5c';
    b.box(0, 0, -0.35, FW + 0.7, FH + 0.7, 0.5, '#3a2f4f').box(0, -FH / 2 - 0.55, 0.5, FW, 0.16, 1.3, P);
    for (const x of [-8, 8]) b.rod([x, -24, -0.8], [x, FH / 2 - 1, -0.8], 0.42, 0.36, P).rod([x, -FH / 2 - 0.6, 1.1], [x, -FH / 2 + 0.05, 1.5], 0.08, 0.2, '#ffedc4', 1);
    const frame = b.build(), plane = new THREE.PlaneGeometry(FW, FH, 6, 2);
    this.bag = []; this.next = 160; this.side = 1;
    this.boards = Array.from({ length: 7 }, () => {
      const o = new THREE.Group(), f = new THREE.Mesh(frame, mat), face = new THREE.Mesh(plane, this.skins[0]); f.frustumCulled = face.frustumCulled = false; o.add(f, face); scene.add(o); return { o, face, s: -1e9 };
    });
  }
  update(dist, signs, bridge) {
    const over = (s) => s > bridge.s + 20 && s < bridge.s + LEN + 20, left = (b) => { b.right = false; b.o.position.set(-42, 20.8, 0); b.o.rotation.y = 0.38; };
    this.T.value = (performance.now() - this.t0) / 1000 % 1000;
    for (const b of this.boards) {
      if (b.s < dist - 60) {
        if (this.next < dist - 60) this.next = dist + 120;
        while (signs.some((g) => Math.abs(this.next - g.s) < 38)) this.next += 20; // keep clear of bridges and road signs
        if (!this.bag.length) this.bag = this.skins.slice().sort(() => Math.random() - 0.5);
        b.s = this.next; b.face.material = this.bag.pop(); const right = this.side > 0; this.side *= -1; this.next += GAP * (0.85 + Math.random() * 0.3);
        b.o.position.set(right ? WALL + 11 : -42, right ? 14.4 : 20.8, 0); b.o.rotation.y = right ? -0.3 : 0.38; b.right = right;
      }
      if (b.right && over(b.s)) left(b); // the bridge needs the room
      b.o.position.z = dist - b.s; b.o.visible = b.s - dist < 800;
    }
  }
}
