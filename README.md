# HEADWAY

A highway driving game you play with your head. Your webcam tracks how you tilt, lean and look around, and the car follows. Other drivers are not happy about it.

![First-person view from the driver's seat, with traffic ahead at sunset](docs/screenshot.jpg)

**[Play it in your browser](https://tinytrex02.github.io/headway/)** (Chrome or Brave on a computer with a webcam)

![A rocket hits a car ahead while the driver points through the windscreen](docs/rocket.jpg)

Contains swearing and crude humour.

## Run it yourself

You need [Node.js](https://nodejs.org), a webcam and Chrome.

```bash
git clone https://github.com/TinyTrex02/headway.git
cd headway
npm install
npm start
```

Then open http://localhost:5188 in Chrome and allow the camera. On a Mac you can double-click `Play.command` instead.

The first launch needs an internet connection to download the face-tracking model (about 4 MB, plus 8 MB for hand tracking in Free Play).

## Modes

- **The Commute**: the car speeds up by itself. Survive 10 km to finish.
- **Free Play**: you control the speed, and the road never ends.

Cars block things thrown at you, so you can hide behind one.

You wreck after three hits. In Free Play, one hard rear-end crash is enough.

## Controls

| Head | Keyboard | Action |
|---|---|---|
| Tilt or lean | Left / Right or A / D | Steer |
| Nudge forward | Up or W | Speed up (Free Play) |
| Head back | Down or S | Slow down (Free Play) |
| Point a finger at a car | Hold the mouse button on a car | Lock on and fire a rocket (Free Play) |
| Look around | | Look around the cabin |
| Open your mouth | Space | Honk |
| Shake your head | X | Wipe the windscreen |

**Rockets:** keep your finger on a car for three ticks and the rocket fires itself. The aiming circle shrinks as you go faster, you carry two rockets, and each takes about three seconds to reload.

Other keys: `Esc` pause and settings, `C` re-centre your head, `M` mute, `T` performance stats.

If steering feels too jumpy or too slow, press `Esc` and adjust the sensitivity while watching the dot.

## Privacy

Video is processed on your computer and never uploaded. A security policy only lets the page connect to its own site and to the model download, which also blocks the usage metrics MediaPipe normally sends.

## How it works

- [three.js](https://threejs.org) draws the game. All art, sound and music is generated in code.
- [MediaPipe Face Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker) tracks your head in a web worker, so tracking never blocks rendering. Hand Landmarker runs in a second worker, so aiming doesn't slow steering.
- `src/head.js` smooths the head pose and predicts slightly ahead to hide camera delay.
