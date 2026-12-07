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
  stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }
  });
  video = document.createElement('video');
  video.className = 'camera-ar-video';
  video.setAttribute('playsinline', ''); video.setAttribute('muted', ''); video.setAttribute('autoplay', '');
  video.muted = true; video.playsInline = true;
  video.srcObject = stream;
  document.body.prepend(video);
  await video.play().catch(() => {});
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

window.CameraAR = {
  supported, start, stop, gyro, applyGyro, quickLook, quickLookSupported,
  get active() { return !!stream; }
};
})();
