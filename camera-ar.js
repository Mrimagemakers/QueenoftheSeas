/* AR for devices without WebXR AR (iPad and iPhone Safari, most desktop browsers with a camera).
   - CameraAR.start(): shows the rear camera behind the transparent game canvas.
   - CameraAR.gyro(): optional device-orientation look, relative to where the device pointed at start.
   - CameraAR.quickLook(): exports a three.js object to USDZ and opens Apple's AR Quick Look. */
(() => {
'use strict';
const T = window.THREE;
const quickLookSupported = (() => {
  try { return document.createElement('a').relList.supports('ar'); } catch { return false; }
})();
let video = null, stream = null, exitBtn = null, onExit = null;
let orient = null, orientHandler = null, screenAngle = 0;

const style = document.createElement('style');
style.textContent = `
html.camera-ar, html.camera-ar body { background: transparent !important; }
.camera-ar-video { position: fixed; inset: 0; width: 100vw; height: 100vh; height: 100dvh; object-fit: cover; z-index: -1; pointer-events: none; background: #000; }
.camera-ar-exit { position: fixed; z-index: 50; top: calc(env(safe-area-inset-top, 0px) + 10px); right: 10px; padding: .55rem .9rem; border-radius: 999px; border: 2px solid #f6d985; background: #062a37e6; color: #ffe8b0; font: 700 15px system-ui, sans-serif; cursor: pointer; }
`;
document.head.append(style);

const supported = () => !!(window.isSecureContext && navigator.mediaDevices?.getUserMedia);

async function start({ onStop, exitButton = true } = {}) {
  if (stream) return true;
  if (!supported()) throw new Error('Camera not available');
  const request = navigator.mediaDevices.getUserMedia({
    audio: false,
    video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }
  });
  // Never leave the game waiting on a camera prompt that iOS didn't show.
  stream = await Promise.race([request, new Promise((_, no) => setTimeout(() => {
    request.then(s => s.getTracks().forEach(t => t.stop())).catch(() => {});
    no(Object.assign(new Error('Camera did not respond'), { name: 'TimeoutError' }));
  }, 15000))]);
  video = document.createElement('video');
  video.className = 'camera-ar-video';
  video.setAttribute('playsinline', ''); video.setAttribute('muted', ''); video.setAttribute('autoplay', '');
  video.muted = true; video.playsInline = true;
  video.srcObject = stream;
  document.body.prepend(video);
  // iOS can leave play() pending; don't wait on it for more than a moment.
  await Promise.race([video.play().catch(() => {}), new Promise(r => setTimeout(r, 1500))]);
  document.documentElement.classList.add('camera-ar');
  if (exitButton) {
    exitBtn = document.createElement('button');
    exitBtn.type = 'button'; exitBtn.className = 'camera-ar-exit'; exitBtn.textContent = '✕ Exit AR';
    exitBtn.addEventListener('click', () => stop());
    document.body.append(exitBtn);
  }
  onExit = onStop || null;
  return true;
}

function stop() {
  if (orientHandler) { removeEventListener('deviceorientation', orientHandler); orientHandler = null; }
  orient = null;
  if (!stream) return;
  stream.getTracks().forEach(t => t.stop());
  stream = null;
  video?.remove(); video = null;
  exitBtn?.remove(); exitBtn = null;
  document.documentElement.classList.remove('camera-ar');
  const cb = onExit; onExit = null;
  cb?.();
}

/* Must be called from the same tap as start() so iOS shows the motion permission prompt. */
async function gyro() {
  const D = window.DeviceOrientationEvent;
  if (!D) return false;
  try { if (typeof D.requestPermission === 'function' && await D.requestPermission() !== 'granted') return false; } catch { return false; }
  orient = { q: new T.Quaternion(), base: null, live: false };
  orientHandler = e => {
    if (e.alpha == null) return;
    screenAngle = (screen.orientation?.angle ?? window.orientation ?? 0) * Math.PI / 180;
    const euler = new T.Euler(e.beta * Math.PI / 180, e.alpha * Math.PI / 180, -e.gamma * Math.PI / 180, 'YXZ');
    const q = new T.Quaternion().setFromEuler(euler);
    q.multiply(new T.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5)));            // camera looks out the back
    q.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), -screenAngle));
    if (!orient.base) {
      const yaw = new T.Euler().setFromQuaternion(q, 'YXZ').y;
      orient.base = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), -yaw);
    }
    orient.q.copy(orient.base).multiply(q);
    orient.live = true;
  };
  addEventListener('deviceorientation', orientHandler);
  return true;
}
/* Copies the current device orientation onto a camera. Returns false until data arrives. */
const applyGyro = camera => {
  if (!orient?.live) return false;
  camera.quaternion.copy(orient.q);
  return true;
};

let exporter;
async function quickLook(object, name = 'model') {
  if (!exporter) {
    exporter = import('https://cdn.jsdelivr.net/npm/three@0.185.1/examples/jsm/exporters/USDZExporter.js')
      .then(({ USDZExporter }) => new USDZExporter());
  }
  const ex = await exporter;
  const data = ex.parseAsync ? await ex.parseAsync(object) : await ex.parse(object);
  const url = URL.createObjectURL(new Blob([data], { type: 'model/vnd.usdz+zip' }));
  return { url, filename: name + '.usdz' };
}

/* Add ?debug=1 to the address to show any script error on screen (for testing on iPad). */
if (/[?&]debug=1/.test(location.search)) {
  const box = document.createElement('pre');
  box.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:99999;margin:0;max-height:40vh;overflow:auto;padding:8px;background:#400c;color:#fff;font:12px/1.35 monospace;white-space:pre-wrap;pointer-events:none';
  const log = msg => { if (!box.isConnected) document.body.append(box); box.textContent += msg + '\n'; };
  addEventListener('error', e => log('Error: ' + e.message + ' @ ' + (e.filename || '').split('/').pop() + ':' + e.lineno));
  addEventListener('unhandledrejection', e => log('Promise: ' + (e.reason?.stack || e.reason)));
  window.CameraAR_log = log;
  log('debug on · ' + navigator.userAgent.slice(0, 90) + ' · xr=' + !!navigator.xr + ' · gUM=' + supported() + ' · quicklook=' + quickLookSupported);
}

window.CameraAR = {
  supported, start, stop, gyro, applyGyro, quickLook, quickLookSupported,
  get active() { return !!stream; }
};
})();
