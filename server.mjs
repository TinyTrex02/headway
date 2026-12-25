// Tiny static server. Bound to loopback: camera access needs a secure origin, and localhost counts as one.
import http from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import { join, normalize, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { exec } from 'node:child_process';

const root = fileURLToPath(new URL('.', import.meta.url));
const port = Number(process.env.PORT) || 5188;
const mime = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.css': 'text/css', '.wasm': 'application/wasm', '.json': 'application/json',
};
// The browser itself refuses any connection except the one model download.
// This also blocks the usage metrics MediaPipe would otherwise send.
const csp = [
  "default-src 'self'", "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'", "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:", "media-src 'self' blob:", "worker-src 'self' blob:",
  "connect-src 'self' https://storage.googleapis.com/mediapipe-models/",
].join('; ');

const server = http.createServer((req, res) => {
  let path;
  try { path = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400).end(); return; }
  if (path.endsWith('/')) path += 'index.html';
  const file = normalize(join(root, path));
  let st;
  try { st = statSync(file); } catch { /* not found */ }
  if (!file.startsWith(root.endsWith(sep) ? root : root + sep) || !st?.isFile()) { res.writeHead(404).end('Not found'); return; }
  res.writeHead(200, {
    'Content-Type': mime[extname(file)] || 'application/octet-stream', 'Content-Length': st.size,
    'Content-Security-Policy': csp,
    'Cache-Control': path.startsWith('/node_modules/') ? 'max-age=86400' : 'no-cache',
  });
  createReadStream(file).pipe(res);
});
const url = `http://localhost:${port}`;
const open = () => { if (process.argv.includes('--open')) exec(`open -a "Google Chrome" ${url} || open ${url}`); };
server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') { console.log(`Already running at ${url}`); open(); } else throw e;
});
server.listen(port, 'localhost', () => { console.log(`HEADWAY is running at ${url}  (Ctrl+C to stop)`); open(); });
