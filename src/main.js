import * as THREE from 'three';
import { U, setNight, LANE } from './shading.js';
import { World } from './world.js';
import { Cockpit } from './cockpit.js';
import { Traffic, laneX, laneOf } from './traffic.js';
import { Tracker } from './tracker.js';
import { HeadInput, MODES } from './head.js';
import { Sound } from './audio.js';
import { Music } from './music.js';
import { Chaos } from './chaos.js';
import { Ads } from './ads.js';
import { Launcher } from './launcher.js';
import { HandAim } from './hand.js';

const GOAL = 10000; // metres in the main mode

const $ = (id) => document.getElementById(id), body = document.body;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (r, dt) => 1 - Math.exp(-r * dt);
const EYE = { x: -0.36, y: 1.28 }, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

// --- renderer -------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance', stencil: false });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // shaders already output display colours
renderer.autoClear = false;
let scale = Math.min(devicePixelRatio, 1.75);
const cam = new THREE.PerspectiveCamera(62, 1, 0.6, 1500), cab = new THREE.PerspectiveCamera(62, 1, 0.03, 8);
cam.rotation.order = cab.rotation.order = 'YXZ';
let baseFov = 62;
function resize() {
  const w = innerWidth, h = innerHeight, a = w / h;
  renderer.setPixelRatio(scale); renderer.setSize(w, h, false);
  baseFov = a > 1.5 ? 63 : Math.min(84, 63 + (1.5 - a) * 28);
  cam.aspect = cab.aspect = a;
}
addEventListener('resize', resize); resize();

const world = new World(renderer), cockpit = new Cockpit(renderer), traffic = new Traffic(world.scene, world.mat), sound = new Sound(), music = new Music();
const head = new HeadInput(), tracker = new Tracker($('video'));
tracker.onPose = (p) => head.push(p);
const hand = new HandAim(), mouse = { on: false, x: 0, y: 0 }; tracker.onHandError = () => { $('help').textContent = "Hand tracking couldn't load. Hold the mouse button on a car instead."; $('help').classList.add('on'); setTimeout(() => $('help').classList.remove('on'), 6000); };
tracker.onHand = (d) => hand.push(d, head.pts && 1 - head.pts[4]);

// --- settings -------------------------------------------------------------
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('headway.' + k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('headway.' + k, JSON.stringify(v)); } catch { /* private mode */ } } };
for (const k in MODES) $('mode').add(new Option(MODES[k].label, k));
const settings = { play: store.get('play', 'trip'), ads: store.get('ads', true), mode: store.get('mode', 'natural'), sens: store.get('sens', 1), pedal: store.get('pedal', 1), dead: store.get('dead', 0.08), hold: store.get('hold', true), guns: store.get('guns', true), aimS: store.get('aimS', 1), music: store.get('music', 0.6), mute: store.get('mute', false), showCam: store.get('showCam', true) };
if (!MODES[settings.mode]) settings.mode = 'natural';
function applySettings() {
  head.mode = $('mode').value = settings.mode; head.sens = $('sens').value = settings.sens; $('sensO').value = Number(settings.sens).toFixed(2) + '×';
  head.pedalSens = $('pedal').value = settings.pedal; $('pedalO').value = Number(settings.pedal).toFixed(2) + '×'; head.dead = $('dead').value = settings.dead; $('deadO').value = Math.round(settings.dead * 100) + '%';
  body.dataset.play = settings.play; for (const r of document.getElementsByName('play')) r.checked = r.value === settings.play; $('ads').checked = settings.ads; $('guns').checked = settings.guns; hand.sens = $('aimS').value = settings.aimS; $('aimSO').value = Number(settings.aimS).toFixed(2) + '×';
  $('hold').checked = settings.hold; music.vol = $('music').value = settings.music; $('musicO').value = Math.round(settings.music * 100) + '%'; music.apply();
  sound.muted = $('mute').checked = settings.mute; $('showCam').checked = settings.showCam;
  body.classList.toggle('cam', settings.showCam && !!tracker.stream);
  for (const k in settings) store.set(k, settings[k]);
}
$('mode').onchange = (e) => { settings.mode = e.target.value; applySettings(); };
$('sens').oninput = (e) => { settings.sens = +e.target.value; applySettings(); };
for (const k of ['pedal', 'dead', 'music', 'aimS']) $(k).oninput = (e) => { settings[k] = +e.target.value; applySettings(); };
for (const r of document.getElementsByName('play')) r.onchange = () => { settings.play = r.value; applySettings(); };
$('ads').onchange = (e) => { settings.ads = e.target.checked; ads.reset(); applySettings(); };
$('guns').onchange = (e) => { settings.guns = e.target.checked; applySettings(); };
$('hold').onchange = (e) => { settings.hold = e.target.checked; applySettings(); };
$('mute').onchange = (e) => { settings.mute = e.target.checked; applySettings(); };
$('showCam').onchange = (e) => { settings.showCam = e.target.checked; applySettings(); };
applySettings();

// --- game state -----------------------------------------------------------
const p = { s: 0, x: laneX(1), v: 36, vx: 0, w: 1.72, l: 4.3 };
let state = 'menu', useHead = false, run, time = 0, clock = 0, stateAt = 0, shake = 0, cruise = 36, steer = 0, throttle = 0, countdown = 0, lostFor = 0, mouthArmed = false, roll = 0, pitchG = 0, afterCal = 'play';
const keys = new Set();
const setState = (s) => { state = body.dataset.state = s; stateAt = time; };
const newRun = () => ({ dist: 0, score: 0, combo: 0, comboT: 0, near: 0, top: 0, hits: 0, safe: 0, set: 32, slip: 0, slipDir: 1, time: 0, shots: 0, trip: settings.play === 'trip', won: false });
run = newRun(); traffic.reset(0);
let resumeTo = "play", shout = null;
const chaos = new Chaos(world.scene, world.mat, cockpit, traffic, {
  shout: (t, c, h) => { shout = t && { c, h, until: time + 2.2 }; $('shout').textContent = t || ''; $('shout').classList.toggle('on', !!t); },
  windup: (k) => sound.tone(k === 'rocket' ? 180 : 330, 0.25, 0.12), beep: (hot) => sound.tone(hot ? 1500 : 1000, 0.06, 0.09),
  toss: (k) => (k === 'rocket' ? sound.jet() : sound.toss()), boom: (x) => { sound.boom(clamp((x - p.x) / 6, -1, 1)); shake = Math.max(shake, 0.45); },
  hurt: (x, why) => { run.why = why; damage(clamp(x, -0.8, 0.8)); }, wipe: () => sound.toss(),
  thud: (k, x, d) => { if (d < 90) sound.thud(clamp((x - p.x) / 6, -1, 1), clamp(1 - d / 90, 0.1, 1)); },
  splat: () => { sound.splat(); shake = Math.max(shake, 0.3); run.combo = 0; combo(); hint('Shake your head to clear the glass', 'Press X to clear the glass'); },
  slip: (d) => { run.slip = 1.2; run.slipDir = d; p.vx += d * 5; shake = Math.max(shake, 0.3); sound.screech(); run.combo = 0; combo(); pop('SLIPPED!'); },
  bonus: (t, n) => { if (state !== 'play') return; const v = Math.round(n * mult()); run.score += v; pop(`${t} +${v}`); sound.tone(760, 0.14, 0.1); },
  stage: (i, s) => { music.stage = i; if (!i) return; if (s.warn) { banner('WARNING', 'You may encounter strange obstacles.'); sound.tone(392, 0.4, 0.14); } else if (run.hits > 0) { run.hits--; hits(); pop('REPAIRED'); } },
});
const launcher = new Launcher(world.scene, world.mat, traffic, chaos, {
  tick: (n) => sound.tick(n), fire: () => { sound.launch(); shake = Math.max(shake, 0.4); run.shots++; }, reload: () => { if (armed()) sound.reload(); },
  hit: ({ n, d, clean, wrong, mouth, near }) => {
    shake = Math.max(shake, 0.35 + near * 0.55); if (state !== 'play') return; run.combo++; run.comboT = 6; combo();
    const v = Math.round((120 + d * 1.5 + Math.max(0, n - 1) * 200 + (clean ? 150 : 0) + (mouth ? 200 : 0)) * mult()); run.score += v;
    pop(`${wrong ? 'WRONG CAR, STILL FUNNY' : mouth ? 'SHUT HIM UP' : n > 2 ? 'PILE-UP' : n > 1 ? 'TWO FOR ONE' : clean ? 'BULLSEYE' : d > 120 ? 'LONG SHOT' : 'DIRECT HIT'} +${v}`);
  },
});
const armed = () => settings.guns && !run.trip && state === 'play';
const ads = new Ads($('adbox'), () => sound.tone(1320, 0.07, 0.05));
const hits = () => document.querySelectorAll('#hits i').forEach((e, i) => e.classList.toggle('gone', i >= 3 - run.hits));
function banner(a, b) { $('stageN').textContent = a; $('stageS').textContent = b; const e = $('stage'); e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); }
let hinted = 0; function hint(h, k) { if (hinted++ > 2) return; const e = $('help'); e.textContent = useHead ? h : k; e.classList.add('on'); setTimeout(() => e.classList.remove('on'), 3500); }

function startRun() {
  run = newRun(); p.x = laneX(1); p.vx = 0; p.v = 24; steer = 0; keys.clear();
  p.auto = run.trip; ads.reset(); world.finish.visible = false; chaos.reset(); launcher.reset(); hand.reset(); mouse.on = false; music.stage = 0; throttle = 0; traffic.reset(p.s + 60); cockpit.clearCracks(); countdown = 3.0; lastBeep = 4; lostFor = 0; setState('play');
  document.querySelectorAll('#hits i').forEach((i) => i.classList.remove('gone')); combo();
  $('help').innerHTML = run.trip || !settings.guns ? '<kbd>Esc</kbd> pause and settings <kbd>C</kbd> re-centre' : useHead ? 'Point a finger at a car and hold it there to fire a rocket' : 'Hold the mouse button on a car to fire a rocket';
  $('help').classList.add('on'); setTimeout(() => $('help').classList.remove('on'), 7500);
}
let lastBeep = 0;
function calibrate(then) { afterCal = then; head.beginCalibration(); setState('calib'); }
function pop(t) { const e = $('pop'); e.textContent = t; e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); }
function combo() { $('combo').textContent = run.combo > 1 ? `×${mult()}` : ''; }
const mult = () => 1 + Math.min(9, run.combo) * 0.5;

function damage(x, big) {
  if (state !== 'play' || (run.safe > 0 && !big)) return; if (big) run.why = '';
  run.safe = run.trip ? 2 : 1.1; run.hits++; run.combo = 0; combo(); shake = big ? 1 : 0.55; $('flash').style.opacity = big ? 0.6 : 0.35;
  cockpit.addCrack(x); document.querySelectorAll('#hits i').forEach((e, i) => e.classList.toggle('gone', big || i >= 3 - run.hits));
  if (big || run.hits >= 3) { if (big) { cockpit.addCrack(-0.2); cockpit.addCrack(0.7); } sound.crash(true); wreck(); } else sound.crash(false);
}
const clockText = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
function win() {
  run.won = true; run.why = 'win'; run.score += 5000; sound.fanfare();
  for (let i = 0; i < 30; i++) chaos.puff(p.x + (Math.random() - 0.5) * 12, 1 + Math.random() * 4, p.s + 14 + Math.random() * 16, 0.3 + Math.random() * 0.3, 1.4, i % 3, [(Math.random() - 0.5) * 5, 2 + Math.random() * 4, p.v * 0.6]);
  const b = store.get('bestTime', null); wreck(); if (b === null || run.time < b) store.set('bestTime', run.time);
  $('fBest').textContent = `Finished in ${clockText(run.time)}${b === null || run.time < b ? '. Best time' : `. Best time ${clockText(b)}`}`; shake = 0;
}
function wreck() {
  ads.reset();
  $('overT').textContent = { win: 'You actually made it', rocket: 'Blown to bits', grenade: 'Blown up' }[run.why] || 'Wrecked'; shake = 1; const bk = run.trip ? 'bestTrip' : 'best', best = store.get(bk, 0), sc = Math.round(run.score); if (sc > best) store.set(bk, sc);
  $('fScore').textContent = sc.toLocaleString('en-US'); $('fBest').textContent = sc > best ? 'New best' : `Best ${best.toLocaleString('en-US')}`;
  $('fDist').textContent = (run.dist / 1000).toFixed(1) + ' km'; $('fTop').textContent = Math.round(run.top * 3.6) + ' km/h'; $('fNear').textContent = run.near;
  $('overHint').style.display = useHead ? '' : 'none'; mouthArmed = false; setState('over');
}

function autopilot() { // drives behind the menu
  let best = laneOf(p.x), bs = -1; const here = best;
  for (let i = 0; i < 4; i++) {
    let g = 160; for (const c of traffic.cars) if ((c.lane === i || c.to === i) && c.s > p.s - 9) g = Math.min(g, c.s - p.s - c.l / 2);
    if (Math.abs(i - here) > 1) g *= 0.3; if (i === here) g += 25; if (g > bs) { bs = g; best = i; }
  }
  return { steer: clamp((laneX(best) - p.x) * 0.22 - p.vx * 0.03, -0.6, 0.6), throttle: bs < 35 ? -0.7 : 0 };
}

function control(dt) {
  if (state === 'menu' || state === 'calib') return autopilot();
  if (state === 'over') return { steer: 0, throttle: -1 };
  const k = (...a) => (a.some((c) => keys.has(c)) ? 1 : 0), ks = k('ArrowRight', 'KeyD') - k('ArrowLeft', 'KeyA'), kt = k('ArrowUp', 'KeyW') - k('ArrowDown', 'KeyS');
  if (ks || kt || !useHead) return { steer: steer + (ks * 0.8 - steer) * ease(ks ? 9 : 14, dt), throttle: kt };
  return { steer: head.steer, throttle: head.lean };
}

function step(dt) {
  const c = control(dt); steer = c.steer; if (state === 'play' && run.trip) c.throttle = 0; throttle += (c.throttle - throttle) * ease(8, dt);
  const level = state === 'play' ? clamp(run.dist / 7500, 0, 1) : 0.25;
  // speed
  // Your head nudges a set speed up or down; back at neutral, the car holds it. The floor rises as you go.
  const floor = 27 + 15 * level, top = 60 + 15 * level;
  if (state !== 'play') run.set = 34;
  else if (run.trip) run.set = 31 + 25 * Math.pow(clamp(run.dist / GOAL, 0, 1), 0.85); // no pedals: it only ever gets faster
  else if (!settings.hold && useHead) run.set = floor + 5;
  else run.set += (throttle > 0 ? throttle * 13 : throttle * 26) * dt;
  run.set = cruise = state === 'play' && run.trip ? run.set : clamp(run.set, floor, top);
  const jam = state === 'play' && run.trip && traffic.wall(p, 3, 16 + Math.max(0, p.v - 26) * 1.3); // last resort if every lane is blocked
  const target = state === 'over' ? 0 : jam ? Math.min(cruise, ...jam.map((c) => c.v)) : throttle >= 0 ? Math.min(top + 4, cruise + throttle * (settings.hold || !useHead ? 5 : 26)) : cruise + throttle * (cruise - 11);
  const dv = target - p.v, acc = dv > 0 ? Math.min(dv * 0.9, 11) : Math.max(dv * 1.6, state === 'over' ? -26 : -17);
  p.v += acc * dt; pitchG += (acc * 0.0011 - pitchG) * ease(5, dt);
  // steering: head angle sets sideways speed directly, which feels immediate
  let tx = steer * (6.5 + p.v * 0.1) * Math.min(1, p.v / 14);
  if (Math.abs(steer) < 0.06 && state !== 'over') tx += clamp((laneX(laneOf(p.x)) - p.x) * 0.8, -0.9, 0.9); // settle into the lane
  if (run.slip > 0) { run.slip -= dt; tx = tx * 0.25 + run.slipDir * Math.sin(run.slip * 9) * 4.5; }
  p.vx += (tx - p.vx) * ease(state === 'over' ? 2 : 10, dt); p.x += p.vx * dt;
  if (Math.abs(p.x) > 8.3) {
    const s = Math.sign(p.x); p.x = s * 8.3;
    if (p.vx * s > 5.5 && state === 'play') { damage(s * 0.9); p.vx = -s * 4; } else if (p.vx * s > 0) { p.vx = 0; if (state === 'play') { p.v -= 9 * dt; shake = Math.max(shake, 0.12); } }
  }
  const ds = p.v * dt; p.s += ds; world.update(p.s, ds); traffic.update(dt, p, level, time);
  chaos.update(dt, p, run.dist, time, state === 'play' && countdown <= 0);
  launcher.update(dt, p);
  if (state === 'play') rules(dt, ds);
}

function rules(dt, ds) {
  run.dist += ds; run.time += dt; run.top = Math.max(run.top, p.v); if (settings.ads && run.dist > 700) ads.update(dt, clamp(run.dist / 7500, 0, 1));
  if (run.trip) { const left = GOAL - run.dist; world.finish.visible = left < 800; world.finish.position.z = -left; if (left <= 0) { win(); return; } } run.safe -= dt; run.score += ds * mult() * (0.5 + p.v / 60);
  if (run.combo && (run.comboT -= dt) < 0) { run.combo = 0; combo(); }
  for (const c of traffic.cars) {
    if (c.air) continue;
    const dx = c.x - p.x, gap = Math.abs(dx) - (c.w + p.w) / 2, rs = c.s - p.s, over = (c.l + p.l) / 2 - Math.abs(rs), close = p.v - c.v;
    if (gap < 0 && over > 0) {
      const side = Math.sign(dx) || 1;
      if (-gap < over * 0.8 || rs < 0) { // sideswipe
        run.why = ''; damage(side * 0.8); p.vx = -side * 5; p.x += side * gap; c.shove = side * 4; c.spin = -side * 0.12; c.hit = 1; p.v *= 0.93;
      } else { // ran into the back
        if (run.trip && close > 13) { // no brakes here, so a rear-ender costs a hit instead of the run
          run.why = ''; traffic.launch(c, side); sound.boom(0); damage(clamp(dx / 2, -0.8, 0.8)); p.v *= 0.62; if (state !== 'play') return; continue;
        }
        const hard = close > 13; c.hit = 1; damage(clamp(dx / 2, -0.8, 0.8), hard); c.v += close * 0.6; c.spin = side * 0.35; p.v = hard ? Math.min(p.v, c.v) * 0.7 : c.v - 5; p.s = c.s - (c.l + p.l) / 2 - 0.05;
        if (hard) return;
      }
      if (state !== 'play') return;
    }
    if (!c.passed && rs < 0) {
      c.passed = true;
      if (gap < 1.05 && close > 5 && !c.hit) {
        run.near++; run.combo++; run.comboT = 6; const pts = Math.round((60 + (1.05 - gap) * 120) * mult()); run.score += pts; combo();
        pop(`${gap < 0.4 ? 'SHAVED IT' : 'NEAR MISS'} +${pts}`); sound.whoosh(Math.sign(dx) * 0.8); sound.tone(480 + Math.min(run.combo, 10) * 60, 0.16, 0.1);
      }
    }
  }
}

// --- camera: your head is the camera ---------------------------------------
function placeCamera(dt) {
  const h = useHead && state !== 'menu' ? head.pose : null, turnMode = settings.mode === 'turn', soft = (v, d) => Math.sign(v) * Math.max(0, Math.abs(v) - d);
  const hx = h ? clamp(h.x * 0.011, -0.24, 0.24) : steer * 0.03, hy = h ? clamp(h.y * 0.010, -0.12, 0.11) : 0, hz = h ? clamp(-h.z * 0.010, -0.16, 0.16) : 0;
  const yaw = h ? clamp(-soft(h.yaw, 3) * (turnMode ? 0.5 : 1.45) * Math.PI / 180, -1.2, 1.2) : 0, pit = h ? clamp(soft(h.pitch, 2) * 0.3 * Math.PI / 180, -0.5, 0.4) : 0;
  const carYaw = -p.vx / Math.max(18, p.v) * 0.6 + (run.slip > 0 ? Math.sin(run.slip * 9) * 0.16 * Math.min(1, run.slip) : 0); roll += (p.vx * 0.0035 - roll) * ease(7, dt);
  const hr = h ? -h.roll * 0.3 * Math.PI / 180 : 0;
  shake *= Math.exp(-3.2 * dt); const q = (calm ? 0.25 : 1), j = (f, a) => (Math.sin(time * f) + Math.sin(time * f * 1.71 + a)) * 0.5 * q;
  const buzz = clamp(p.v / 70, 0, 1) ** 2 * 0.0011 + shake * 0.03, by = j(47, 1) * buzz, bx = j(39, 4) * buzz;
  cab.position.set(hx + bx * 0.4, hy + by * 0.4, hz); cab.rotation.set(-0.135 + pit + by * 0.3, yaw, hr);
  cam.position.set(p.x + EYE.x + hx, EYE.y + hy + by * 0.5, hz);
  cam.rotation.set(-0.135 + pit + pitchG + by, yaw + carYaw + bx, hr + roll);
  const f = baseFov + (calm ? 0 : clamp((p.v - 34) / 30, 0, 1) * 7 + launcher.shot * 3);
  cam.fov += (f - cam.fov) * ease(3, dt); cab.fov = baseFov + (cam.fov - baseFov) * 0.35; cam.updateProjectionMatrix(); cab.updateProjectionMatrix();
  return carYaw;
}

// --- rocket launcher ---------------------------------------------------------
const aimer = () => (hand.on ? hand : mouse);
function reticle() {
  const on = armed() && countdown <= 0, a = aimer(), t = on && launcher.target, H = innerHeight, W = innerWidth, px = (x, y) => `translate(${(x * 0.5 + 0.5) * W}px,${(0.5 - y * 0.5) * H}px)`;
  body.classList.toggle('armed', armed()); const e = $('aim'), l = $('lock'); e.classList.toggle('on', on && a.on); l.classList.toggle('on', !!t);
  if (!armed()) return; e.classList.toggle('dry', !launcher.ammo); e.classList.toggle('busy', !!t); e.style.setProperty('--r', `${(launcher.radius || 0.12) * H / 2}px`); e.style.transform = px(a.x, a.y);
  if (t) { // brackets close in on the car as the lock builds
    const q = launcher.screen(t, cam); if (q) { const k = clamp(launcher.lock, 0, 1), m = 14 + 90 * (1 - k) ** 2, w = Math.max(26, q.w * W) + m, h = Math.max(26, q.h * H) + m; l.style.width = w + 'px'; l.style.height = h + 'px'; l.style.transform = `${px(q.x, q.y)} translate(-50%,-50%) rotate(${(1 - k) ** 2 * 20}deg)`; }
    l.classList.toggle('hot', launcher.tick > 1); $('lockD').textContent = `${Math.round(t.s - p.s)} m`; l.querySelectorAll('u').forEach((u, i) => u.classList.toggle('on', launcher.tick > i));
  }
  document.querySelectorAll('#ammo i').forEach((r, i) => { r.classList.toggle('full', launcher.ammo > i); r.firstChild.style.transform = `scaleY(${launcher.ammo > i ? 1 : launcher.ammo === i ? launcher.load : 0})`; });
}
addEventListener('pointermove', (e) => { mouse.x = e.clientX / innerWidth * 2 - 1; mouse.y = 1 - e.clientY / innerHeight * 2; });
addEventListener('pointerdown', (e) => { if (state === 'play' && e.button === 0) mouse.on = true; }); addEventListener('pointerup', () => { mouse.on = false; });

// --- HUD ------------------------------------------------------------------
const ov = $('overlay').getContext('2d'); let hudT = 0, shown = {};
const text = (id, v) => { if (shown[id] !== v) $(id).textContent = shown[id] = v; };
function hud(dt) {
  if (state === 'paused' && useHead) $('dot').style.transform = `translate(${head.steer * 62}px,${-head.lean * 34}px)`;
  const mk = clamp((cruise * 3.6) / 280, 0, 1); $('set').style.transform = `scaleX(${mk})`; $('pedalUp').style.opacity = clamp(throttle * 1.5, 0, 1); $('pedalDn').style.opacity = clamp(-throttle * 1.5, 0, 1);
  if (shout) { if (time > shout.until) { shout = null; $('shout').classList.remove('on'); } else { const v = chaos.project(shout.c, shout.h, cam); $('shout').style.transform = `translate(-50%,-100%) translate(${clamp(v.x * 0.5 + 0.5, 0.16, 0.84) * innerWidth}px,${clamp(0.5 - v.y * 0.5, 0.2, 0.7) * innerHeight}px)`; } }
  reticle();
  text('score', Math.round(run.score).toLocaleString('en-US')); text('kmh', String(Math.round(p.v * 3.6))); text('dist', (run.dist / 1000).toFixed(1) + (run.trip ? ` of ${GOAL / 1000} km` : ' km')); $('prog').style.transform = `scaleX(${run.trip ? clamp(run.dist / GOAL, 0, 1) : 0})`;
  const fl = $('flash'), o = +fl.style.opacity || 0; if (o > 0) fl.style.opacity = o < 0.01 ? 0 : o * Math.exp(-6 * dt);
  if ((hudT += dt) < 0.033) return; hudT = 0;
  if (useHead && settings.showCam) {
    ov.clearRect(0, 0, 320, 240);
    const q = head.pts, seen = head.visible(); ov.lineCap = 'round';
    if (q && seen) { // eye line and centre line, so you can see exactly what is tracked
      ov.strokeStyle = head.mouthOpen ? '#ffc36b' : '#ff6a45'; ov.lineWidth = 5; ov.beginPath(); const X = (i) => q[i * 2] * 320, Y = (i) => q[i * 2 + 1] * 240;
      ov.moveTo(X(0), Y(0)); ov.lineTo(X(1), Y(1)); ov.moveTo(X(3), Y(3)); ov.lineTo(X(2), Y(2)); ov.lineTo(X(4), Y(4)); ov.stroke();
    }
    if (performance.now() - hand.seenAt < 200 && armed()) { const h = hand.pts; ov.strokeStyle = hand.on ? '#8dff7a' : '#c5b2c9'; ov.lineWidth = 6; ov.beginPath(); for (let i = 0; i < 4; i++) ov.lineTo(h[i * 2] * 320, h[i * 2 + 1] * 240); ov.stroke(); }
    ov.fillStyle = '#241d38cc'; ov.fillRect(0, 222, 320, 18); ov.fillStyle = '#ffc36b'; ov.fillRect(160, 226, -head.steer * 156, 10); ov.fillStyle = '#ffeeda'; ov.fillRect(158, 222, 4, 18);
  }
  if (body.classList.contains('stats')) $('stats').textContent = `${(1000 / frameMs).toFixed(0)} fps  res ${scale.toFixed(2)}x  draws ${renderer.info.render.calls}\ncamera ${tracker.hz.toFixed(0)} Hz  model ${tracker.ms.toFixed(1)} ms (${tracker.delegate ?? '-'})  hand ${tracker.handMs?.toFixed(1) ?? '-'} ms\ncamera frame to pose ${head.lag.toFixed(1)} ms`;
}

// --- loop -----------------------------------------------------------------
let last = performance.now(), frame = 0, frameMs = 16, slow = 0;
// Lower the resolution if the GPU can't keep up. If that doesn't help, pixels weren't the problem: put it back.
let before = null;
function adapt(dt) {
  if (before?.done || frameMs > 45) return;
  slow += dt;
  if (before && slow > 2.5) { if (frameMs > before.ms * 0.9) { scale = before.scale; before.done = true; resize(); } else before = null; slow = 0; }
  else if (!before) { if (frameMs < 19.5) slow = 0; else if (slow > 1.5 && scale > 0.8) { before = { ms: frameMs, scale }; scale = Math.max(0.75, scale * 0.8); slow = 0; resize(); } }
}
function loop(now) {
  requestAnimationFrame(loop);
  const raw = now - last; last = now; const dt = Math.min(raw / 1000, 0.05); time += dt; frame++;
  if (raw < 120) { frameMs += (raw - frameMs) * 0.05; adapt(dt); }
  if (useHead) head.update(dt); hand.update(); tracker.setHand(useHead && settings.guns && settings.play === 'free' && (state === 'play' || state === 'calib'));

  if (state === 'calib') {
    const seen = head.visible(), k = head.calibrate(); $('calB').style.transform = `scaleX(${k})`;
    $('calT').textContent = seen ? 'Look at the screen and hold still' : 'Move so the camera can see your face';
    if (k >= 1) { sound.tone(880, 0.2); if (afterCal === 'play') startRun(); else { setState('play'); lostFor = 0; } }
  }
  let sim = state !== 'paused';
  if (state === 'play') {
    const lost = useHead && !head.visible(); lostFor = lost ? lostFor + dt : 0; body.classList.toggle('lost', lostFor > 0.3);
    if (lostFor > 1.2) sim = false; // the world waits for you
    if (countdown > 0 && sim) { countdown -= dt; const n = Math.ceil(countdown); if (n < lastBeep) { lastBeep = n; text('count', n > 0 ? String(n) : ''); sound.tone(n > 0 ? 520 : 1040, n > 0 ? 0.12 : 0.35); } }
    const honk = sim && countdown <= 0 && (keys.has('Space') || (useHead && head.mouthOpen && head.visible())); sound.horn(honk); if (honk) traffic.honk(p);
    if (keys.has('KeyX') || (useHead && now - head.shakeAt < 200)) chaos.wipeGlass();
  } else { body.classList.remove('lost'); sound.horn(false); if (shown.count) text('count', ''); }
  if (state === 'over' && useHead && time - stateAt > 1.3) { if (!head.mouthOpen) mouthArmed = true; else if (mouthArmed) startRun(); }

  if (sim) {
    clock += dt; setNight(THREE.MathUtils.smoothstep(-Math.cos((clock / 170) * Math.PI * 2), -0.2, 0.6));
    const slow = launcher.slow > 0 && !calm ? 0.3 : 1; launcher.slow -= dt; // a hit hangs in the air for a moment
    if (armed() && countdown <= 0) launcher.aim(dt, aimer(), p, cam); else { launcher.target = null; launcher.up *= 0.9; }
    step(state === 'over' ? dt * 0.55 : dt * slow); U.uSpeed.value = p.v;
  }
  music.set((state === 'play' || state === 'over' || (state === 'paused' && resumeTo === 'play') || state === 'calib') && !settings.mute, state !== 'play' || !sim);
  const g = clamp(Math.ceil((p.v - 6) / 12), 1, 6), rpm = clamp(0.3 + ((p.v - 6) / 12 - (g - 1)) * 0.45 + throttle * 0.12, 0.15, 1);
  sound.set(sim && state !== 'menu', { rpm, v: p.v, load: Math.max(0, throttle), steer });
  const carYaw = placeCamera(dt);
  cockpit.update({ steer: clamp(p.vx / 9, -1, 1) * 0.75 + steer * 0.25, kmh: p.v * 3.6, rpm, boost: Math.max(0, throttle), dt, aim: { up: launcher.up, x: aimer().x, y: aimer().y, kick: launcher.shot, ammo: launcher.ammo, hand: armed() && hand.on, right: hand.right } });

  cockpit.renderMirrors(renderer, world.scene, cam.position, carYaw, frame);
  renderer.clear(); renderer.render(world.scene, cam); renderer.clearDepth(); renderer.render(cockpit.scene, cab);
  hud(dt);
}

// --- input and screens ----------------------------------------------------
const msg = (t, err) => { $('msg').textContent = t; $('msg').classList.toggle('err', !!err); };
let starting = false;
const audio = () => { sound.start(); music.start(sound.ctx, sound.noise); };
async function playWithHead() {
  if (starting) return; audio();
  if (!tracker.stream) {
    starting = $('play').disabled = true; msg('Starting the camera and face tracker. The first time takes a few seconds.');
    try { await tracker.start(new URLSearchParams(location.search).get('delegate') || undefined); } catch (e) {
      msg(e.name === 'NotAllowedError' ? 'Camera access is blocked. Allow it from the icon in the address bar, then try again.' : e.name === 'NotFoundError' ? 'No camera found. Plug one in, or use the keyboard.' : `Could not start: ${e.message}`, true); return;
    } finally { starting = $('play').disabled = false; }
    msg('Your video stays on this computer.');
  }
  useHead = true; applySettings(); calibrate('play');
}
tracker.onError = (m) => { if (starting) return; tracker.stop(); useHead = false; body.classList.remove('cam'); setState('menu'); msg(`${m} You can start again or use the keyboard.`, true); };
$('play').onclick = playWithHead;
$('keys').onclick = () => { useHead = false; audio(); tracker.stop(); body.classList.remove('cam'); startRun(); };
$('again').onclick = startRun; $('toMenu').onclick = () => { world.finish.visible = false; chaos.reset(); p.auto = false; cockpit.clearCracks(); traffic.reset(p.s); setState('menu'); };
const openSettings = (from) => { resumeTo = from; body.classList.toggle('tune', useHead); $('pauseT').textContent = from === 'play' ? 'Paused' : 'Settings'; $('resume').textContent = from === 'play' ? 'Resume' : 'Done'; $('recal').hidden = !useHead || from !== 'play'; setState('paused'); };
const resume = () => setState(resumeTo);
$('resume').onclick = resume; $('recal').onclick = () => calibrate('play-resume'); $('openSet').onclick = () => openSettings('menu');
$('reset').onclick = () => { Object.assign(settings, { mode: 'natural', sens: 1, pedal: 1, dead: 0.08, hold: true, aimS: 1 }); applySettings(); };
const pause = () => { if (state === 'play') openSettings('play'); };
addEventListener('keydown', (e) => {
  if (e.target.matches?.('select,input')) { if (e.code === 'Escape') resume(); return; }
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.code === 'Escape' || e.code === 'KeyP') { if (state === 'paused') resume(); else pause(); }
  else if (e.code === 'KeyC' && useHead && (state === 'play' || (state === 'paused' && resumeTo === 'play'))) calibrate('play-resume');
  else if (e.code === 'KeyT') body.classList.toggle('stats');
  else if (e.code === 'KeyM') { settings.mute = !settings.mute; applySettings(); }
  else if (state === 'over' && (e.code === 'Space' || e.code === 'Enter') && time - stateAt > 0.8 && e.target.tagName !== 'BUTTON') startRun();
  else if (state === 'play') { keys.add(e.code); if (/Arrow|Space/.test(e.code)) e.preventDefault(); }
});
addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

tracker.preload(new URLSearchParams(location.search).get('delegate') || undefined).catch(() => {}); // any error is shown when Play is pressed
if (new URLSearchParams(location.search).has('debug')) window.game = { launcher, hand, mouse, chaos, ads, world, applySettings, music, settings, damage, p, head, tracker, traffic, cockpit, renderer, cam, cab, get run() { return run; }, get state() { return state; }, get fps() { return 1000 / frameMs; }, startRun, setClock: (v) => { clock = v; }, autopilot, setScale: (v) => { scale = v; resize(); }, step, fakeHead: (o) => { useHead = true; Object.assign(head.pose, o); head.update = () => {}; head.visible = () => true; } };
requestAnimationFrame(loop);
