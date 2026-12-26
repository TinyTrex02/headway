// The browser itself refuses any connection except the one model download.
// This also blocks the usage metrics MediaPipe would otherwise send.
export const csp = [
  "default-src 'self'", "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'", "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:", "media-src 'self' blob:", "worker-src 'self' blob:",
  "connect-src 'self' https://storage.googleapis.com/mediapipe-models/",
].join('; ');
