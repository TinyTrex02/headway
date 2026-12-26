// Copies the game and only the library files it uses into dist/, ready for any static host.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { csp } from './csp.mjs';

const mp = 'node_modules/@mediapipe/tasks-vision/', three = 'node_modules/three/';
rmSync('dist', { recursive: true, force: true }); mkdirSync('dist');
for (const f of ['style.css', 'src', three + 'LICENSE', three + 'build/three.module.js', three + 'build/three.core.js',
  mp + 'LICENSE', mp + 'NOTICE', mp + 'vision_bundle.mjs', mp + 'wasm/vision_wasm_module_internal.js', mp + 'wasm/vision_wasm_module_internal.wasm']) cpSync(f, 'dist/' + f, { recursive: true });
// Static hosts can't send our security header, so the page carries the policy itself.
const html = readFileSync('index.html', 'utf8'), out = html.replace('<meta charset="utf-8">', `$&\n<meta http-equiv="Content-Security-Policy" content="${csp}">`);
if (out === html) throw new Error('Could not add the security policy to index.html');
writeFileSync('dist/index.html', out);
