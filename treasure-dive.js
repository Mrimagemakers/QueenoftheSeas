/* Treasure Dive uses the same mission in desktop, VR and AR. */
(async () => {
'use strict';
const T = window.THREE, R = window.DiveRules;
const byId = id => document.getElementById(id);
const status = byId('status'), count = byId('count'), replay = byId('replay');
const vr = byId('vr'), ar = byId('ar');
let renderer, cameraMode = false;
try {
  renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
} catch {
  status.textContent = 'This dive needs WebGL. You can return to the expedition map above.';
  replay.disabled = true;
  return;
}
document.body.append(renderer.domElement);
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local');

const scene = new T.Scene(), camera = new T.PerspectiveCamera(62, 1, 0.04, 50);
scene.add(new T.HemisphereLight(0xaeefff, 0x304861, 2));
const key = new T.DirectionalLight(0xffdfab, 2.1);
key.position.set(3, 5, 4);
scene.add(key);

const reef = new T.Group(), ocean = new T.Group();
scene.add(reef);
reef.add(ocean);
let janice;
const guideTargets = [];
const bioButton = byId('janice-profile');
const dialog = window.JaniceProfile.bind(bioButton);
const xrProfile = window.JaniceProfile.immersive(reef, () => janice);
xrProfile.mesh.position.set(0, 0.06, 0.67);
const turnLeft = byId('janice-left'), turnRight = byId('janice-right');
turnLeft.onclick = () => window.JaniceProfile.rotate(janice, 1);
turnRight.onclick = () => window.JaniceProfile.rotate(janice, -1);
void window.loadJaniceModel(1.52, { mode: 'swim' }).then(guide => {
  janice = guide;
  guide.position.set(1.35, -0.9, -0.85);    // floating above the rocks so her swimming shows
  guide.rotation.y = -0.16;
  reef.add(guide);
  turnLeft.disabled = turnRight.disabled = false;
  guide.traverse(node => {
    if (node.isMesh) { node.userData.action = 'guide'; guideTargets.push(node); }
  });
  setTimeout(() => guide.userData.janice?.greet(), 900);    // she waves hello as the dive opens
  setTimeout(prepareQuickLook, 4000);
}).catch(error => console.warn('Janice 3D guide unavailable', error));
const fog = new T.FogExp2(0x041d31, 0.105);
const picture = new T.TextureLoader().load('assets/bg_midnight_trench.webp');
picture.colorSpace = T.SRGBColorSpace;
const backdrop = new T.Mesh(new T.SphereGeometry(26, 32, 16), new T.MeshBasicMaterial({
  map: picture, color: 0x8ca6b7, side: T.BackSide, fog: false
}));
scene.add(backdrop);

function mesh(geometry, material, parent, x, y, z) {
  const node = new T.Mesh(geometry, material);
  node.position.set(x, y, z);
  parent.add(node);
  return node;
}
const stone = new T.MeshStandardMaterial({ color: 0x183b47, roughness: 0.94 });
const patina = new T.MeshStandardMaterial({ color: 0x32605f, roughness: 0.85 });
const metal = new T.MeshStandardMaterial({ color: 0x4d4831, roughness: 0.65, metalness: 0.4 });
const rockGeo = new T.DodecahedronGeometry(0.7);
const pillarGeo = new T.CylinderGeometry(0.16, 0.25, 1, 7);
const ringGeo = new T.TorusGeometry(0.25, 0.032, 8, 24);
const sand = mesh(new T.CircleGeometry(15, 32), stone, ocean, 0, -1.25, -4);
sand.rotation.x = -Math.PI / 2;
for (let i = 0; i < 27; i++) {
  const x = Math.sin(i * 2.4) * (2 + i * 0.12);
  const rock = mesh(rockGeo, i % 2 ? stone : patina, ocean, x, -1.1, -0.7 - i * 0.39);
  rock.scale.setScalar(0.55 + 0.62 * (i % 4));
  rock.rotation.set(i, i * 0.6, i * 0.4);
}
const sites = [new T.Group(), new T.Group(), new T.Group()];
sites.forEach(group => reef.add(group));
for (let i = 0; i < 16; i++) {
  const side = i % 2 ? 1 : -1;
  const coral = mesh(pillarGeo, patina, sites[0], side * (1.1 + i % 5 * 0.17), -0.77, -0.5 - i * 0.14);
  coral.scale.set(0.35, 0.35 + i % 5 * 0.15, 0.35);
  coral.rotation.z = side * (0.1 + i % 4 * 0.17);
}
for (let i = 0; i < 5; i++) {
  const rib = mesh(ringGeo, metal, sites[1], 0, -0.82, -0.65 - i * 0.48);
  rib.scale.set(5.8, 2.8, 2.7);
}
for (const x of [-1.52, 1.52]) {
  const pillar = mesh(pillarGeo, stone, sites[2], x, -0.18, -0.74);
  pillar.scale.set(1.5, 1.9, 1.5);
}
const arch = mesh(ringGeo, metal, sites[2], 0, 0.39, -0.8);
arch.scale.setScalar(5.2);

const motes = new T.BufferGeometry();
const particles = new Float32Array(126);
for (let i = 0; i < particles.length; i += 3) {
  particles[i] = Math.sin(i * 4.13) * 4;
  particles[i + 1] = (i * 0.091) % 4 - 1.25;
  particles[i + 2] = -0.6 - (i * 0.127) % 7;
}
motes.setAttribute('position', new T.BufferAttribute(particles, 3));
const bubbles = new T.Points(motes, new T.PointsMaterial({
  color: 0x8cdef4, size: 0.038, opacity: 0.55, transparent: true, depthWrite: false
}));
ocean.add(bubbles);

function panel(x, y, z, width, height, action) {
  const canvas = document.createElement('canvas');
  canvas.width = 768; canvas.height = 216;
  const ctx = canvas.getContext('2d'), texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  const node = mesh(new T.PlaneGeometry(width, height), new T.MeshBasicMaterial({ map: texture, fog: false }), reef, x, y, z);
  node.userData.action = action;
  let last = '';
  return {
    node,
    write(title, subtitle = '', detail = '') {
      const signature = [title, subtitle, detail].join('|');
      if (signature === last) return;
      last = signature;
      ctx.fillStyle = '#082c37';
      ctx.fillRect(0, 0, 768, 216);
      ctx.strokeStyle = '#d5ae59';
      ctx.lineWidth = 6;
      ctx.strokeRect(5, 5, 758, 206);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffdf97';
      ctx.font = 'bold 48px Georgia';
      ctx.fillText(title, 384, subtitle ? 57 : 108, 714);
      ctx.fillStyle = '#cff7f7';
      ctx.font = 'bold 34px sans-serif';
      if (subtitle) ctx.fillText(subtitle, 384, detail ? 113 : 147, 714);
      if (detail) ctx.fillText(detail, 384, 169, 714);
      texture.needsUpdate = true;
    }
  };
}
const heading = panel(0, 0.93, 0.02, 2.54, 0.49);
const advance = panel(0, -0.8, 0.26, 1.19, 0.29, 'next');
const bio = panel(1.38, 0.46, 0.07, 0.60, 0.22, 'guide');
bio.write('Meet Janice');
bio.node.visible = false;
const exit = panel(1.06, -0.8, 0.18, 0.67, 0.26, 'exit');
exit.write('Home');
exit.node.visible = false;

const targetGeo = [new T.IcosahedronGeometry(0.17), new T.OctahedronGeometry(0.18), new T.DodecahedronGeometry(0.16)];
const jewelMats = [0x57d7ee, 0xca7cff, 0xffb650].map(color => new T.MeshStandardMaterial({
  color, emissive: color, emissiveIntensity: 0.32, metalness: 0.25, roughness: 0.4
}));
const targetPositions = [
  [[-1.06, 0.12, -0.2], [0.88, 0.27, -0.5], [0.15, -0.32, 0.06]],
  [[0.88, 0.19, 0], [-0.97, -0.26, -0.25], [-0.05, 0.31, -0.43]],
  [[-1.02, 0.27, -0.24], [0.93, 0.17, -0.32], [0.05, -0.34, -0.34]]
];
const targets = targetGeo.map((geometry, index) => {
  const node = mesh(geometry, jewelMats[index], reef, 0, 0, 0);
  node.userData.index = index;
  node.userData.action = 'target';
  return node;
});
const seals = targets.map((_, index) => {
  const seal = panel(0, 0, 0, 0.34, 0.28, 'target');
  seal.node.userData.index = index;
  seal.write(String(index + 1));
  return seal.node;
});
const ivory = new T.MeshStandardMaterial({ color: 0xffecbf, emissive: 0xffc66a, emissiveIntensity: 0.38, roughness: 0.28 });
const pearl = mesh(new T.SphereGeometry(0.105, 12, 10), ivory, reef, -0.35, 0.44, 0.05);
pearl.userData.action = 'pearl';

const patrol = new T.Group();
reef.add(patrol);
const eelSkin = new T.MeshStandardMaterial({ color: 0x4b7883, roughness: 0.72 });
const eye = new T.MeshBasicMaterial({ color: 0xff855f });
const segment = new T.SphereGeometry(1, 9, 7);
const segments = Array.from({ length: 7 }, (_, i) => {
  const body = mesh(segment, eelSkin, patrol, -i * 0.107, 0, 0);
  body.scale.set(0.14, 0.12 - i * 0.011, 0.12 - i * 0.011);
  body.userData.action = 'patrol';
  return body;
});
for (const z of [-0.108, 0.108]) mesh(segment, eye, patrol, 0.065, 0.04, z).scale.setScalar(0.025);

let session = null, placed = true, launchPending = false, dive = R.createDive();
let returningHome = false;
let lastFrame = null, notice = '', noticeUntil = 0, lastHud = '';
const recordKey = 'qos_treasure_dive_v2';
const ranks = ['Bronze', 'Silver', 'Gold'];
let best = null;
try {
  const saved = JSON.parse(localStorage.getItem(recordKey));
  if (ranks.includes(saved?.medal) && Number.isFinite(saved.time) && saved.time >= 0) best = saved;
} catch {}
function saveBest() {
  const medal = R.medal(dive), time = R.seconds(dive);
  if (best && (ranks.indexOf(best.medal) > ranks.indexOf(medal) || (best.medal === medal && best.time <= time))) return;
  best = { medal, time };
  try { localStorage.setItem(recordKey, JSON.stringify(best)); } catch {}
}
function refresh() {
  const site = R.sites[dive.site];
  const time = R.seconds(dive), pearls = R.count(dive.pearls), recovered = R.count(dive.mask);
  const message = performance.now() < noticeUntil ? notice : '';
  const nextVisible = dive.mask === 7;
  const objective = dive.complete ? R.medal(dive) + ' medal' :
    message || (nextVisible ? (dive.site === 2 ? 'Vault recovered' : 'Station cleared') : site.objective);
  const progress = (dive.complete ? 'Total ' : recovered + ' / 3 · ') + pearls + ' / 3 pearls · ' + time + 's';
  const title = dive.complete ? 'Dive complete' : site.name;
  heading.write(title, objective, progress);
  const html = title + ' · ' + objective + ' · ' + progress + (best ? ' · Best ' + best.medal + ' ' + best.time + 's' : '');
  if (html !== lastHud) { count.textContent = html; lastHud = html; }
  advance.node.visible = nextVisible;
  advance.write(dive.complete ? 'Dive again' : dive.site === 2 ? 'Finish dive' : 'Next station');
  sites.forEach((group, index) => { group.visible = index === dive.site; });
  targets.forEach((node, index) => {
    const visible = !dive.complete && !(dive.mask & (1 << index));
    node.visible = visible && dive.site !== 1;
    seals[index].visible = visible && dive.site === 1;
  });
  pearl.visible = !dive.complete && !nextVisible && !(dive.pearls & (1 << dive.site));
  patrol.visible = dive.site === 2 && !nextVisible;
}
function placeTargets() {
  targetPositions[dive.site].forEach(([x, y, z], index) => {
    targets[index].position.set(x, y, z);
    seals[index].position.set(x, y, z);
  });
}
function reset() {
  dive = R.createDive();
  noticeUntil = 0;
  placeTargets();
  refresh();
}
reset();
replay.addEventListener('click', reset);

const ray = new T.Raycaster(), origin = new T.Vector3(), direction = new T.Vector3();
const forward = new T.Vector3(), rotation = new T.Quaternion(), pointer = new T.Vector2();
function aim() {
  const candidates = xrProfile.open ? [xrProfile.mesh, exit.node, ...guideTargets] :
    [...targets, ...seals, pearl, advance.node, exit.node, bio.node].filter(node => node.visible)
      .concat(guideTargets, patrol.visible ? segments : []);
  return ray.intersectObjects(candidates, false)[0];
}
function select() {
  if (!placed || returningHome) return;
  const hit = aim();
  if (!hit) return;
  if (hit.object === xrProfile.mesh) { xrProfile.select(hit.uv); return; }
  const { action, index } = hit.object.userData;
  if (action === 'guide') {
    janice?.userData.janice?.wave();
    if (session) xrProfile.show(!xrProfile.open);
    else bioButton.click();
    return;
  }
  if (action === 'exit') {
    if (!session) return;
    returningHome = true;
    exit.write('Returning');
    session.end().catch(() => { returningHome = false; exit.write('Home'); });
    return;
  }
  if (action === 'next' && dive.complete) { reset(); return; }
  const penalty = dive.penalty;
  if (!R.select(dive, action, index)) return;
  const guide = janice?.userData.janice;
  if (action === 'next') {
    noticeUntil = 0;
    placeTargets();
    if (dive.complete) { saveBest(); guide?.cheer(); }
  } else if (penalty !== dive.penalty) {
    guide?.react('worried');
    notice = action === 'patrol' ? 'Patrol hit · +3 seconds' : 'Wrong seal · +2 seconds';
    noticeUntil = performance.now() + 1400;
  } else if (action === 'pearl') {
    guide?.cheer();
    notice = 'Bonus pearl recovered';
    noticeUntil = performance.now() + 1100;
  }
  refresh();
}
renderer.domElement.addEventListener('pointerup', event => {
  if (session) return;
  const bounds = renderer.domElement.getBoundingClientRect();
  pointer.set((event.clientX - bounds.left) / bounds.width * 2 - 1,
    1 - (event.clientY - bounds.top) / bounds.height * 2);
  ray.setFromCamera(pointer, camera);
  select();
});

const controllers = [];
function controllerRay(controller) {
  controller.getWorldPosition(origin);
  controller.getWorldQuaternion(rotation);
  ray.set(origin, direction.set(0, 0, -1).applyQuaternion(rotation));
}
for (let i = 0; i < 2; i++) {
  const controller = renderer.xr.getController(i);
  const line = new T.Line(new T.BufferGeometry().setFromPoints([
    new T.Vector3(), new T.Vector3(0, 0, -1)
  ]), new T.LineBasicMaterial({ color: 0x8ce7dd, transparent: true, opacity: 0.62 }));
  line.visible = false;
  controller.add(line);
  scene.add(controller);
  controllers.push({ controller, line });
  controller.addEventListener('connected', event => {
    line.visible = event.data.targetRayMode === 'tracked-pointer';
  });
  controller.addEventListener('disconnected', () => { line.visible = false; });
  controller.addEventListener('selectstart', () => {
    controllerRay(controller);
    select();
  });
}
async function prepareQuickLook() {
  const C = window.CameraAR, link = byId('janice-room');
  if (!C?.quickLookSupported || !link) return;
  try {
    const model = await window.loadJaniceStatic(1.6);
    const { url } = await C.quickLook(model, 'dr-janice-miller');
    link.href = url;
    link.hidden = false;
  } catch (error) { console.warn('AR Quick Look unavailable', error); }
}
function environment(immersiveAR) {
  backdrop.visible = ocean.visible = !immersiveAR;
  scene.fog = immersiveAR ? null : fog;
}
function preview() {
  reef.position.set(0, innerHeight < 620 ? -0.28 : -0.12, -Math.max(3.3, 2.64 / (innerWidth / innerHeight)));
  reef.rotation.y = 0;
  reef.visible = true;
  environment(false);
  exit.node.visible = false;
  bio.node.visible = false;
  xrProfile.show(false);
  placed = true;
}
function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  if (!session) preview();
}
resize();
addEventListener('resize', resize);
let clockStamp = '';
renderer.setAnimationLoop((time, frame) => {
  if (session && !placed && frame) {
    const reference = renderer.xr.getReferenceSpace();
    const pose = reference && frame.getViewerPose(reference);
    if (pose) {
      const { position, orientation } = pose.transform;
      forward.set(0, 0, -1).applyQuaternion(orientation);
      forward.y = 0;
      if (forward.lengthSq() < 0.001) forward.set(0, 0, -1);
      forward.normalize();
      reef.position.set(position.x + forward.x * 2.45, position.y - 0.13, position.z + forward.z * 2.45);
      reef.rotation.y = Math.atan2(-forward.x, -forward.z);
      reef.visible = true;
      placed = true;
    }
  }
  const running = placed && (session ? session.visibilityState === 'visible' : !document.hidden);
  if (running && !xrProfile.open && !dialog.open && lastFrame !== null) R.tick(dive, Math.min(0.25, Math.max(0, (time - lastFrame) / 1000)));
  lastFrame = running ? time : null;
  const positions = targetPositions[dive.site];
  targets.forEach((node, i) => {
    node.rotation.y = time * 0.001 + i;
    node.position.y = positions[i][1] + Math.sin(time * 0.002 + i) * (dive.site === 2 ? 0.12 : 0.055);
    node.position.x = positions[i][0] + (dive.site === 2 ? Math.sin(time * 0.0016 + i) * 0.21 : 0);
  });
  pearl.position.y = -0.3 + Math.sin(time * 0.0033) * 0.13;
  pearl.position.x = -0.77 + Math.cos(time * 0.00125) * 0.25;
  if (ocean.visible) bubbles.position.y = 0.22 + Math.sin(time * 0.00047) * 0.22;
  if (patrol.visible) {
    const angle = time * 0.0018;
    patrol.position.set(1.2 * Math.sin(angle), -0.06 + 0.18 * Math.sin(angle * 2), 0.29);
    patrol.rotation.y = Math.cos(angle) < 0 ? Math.PI : 0;
    segments.forEach((node, i) => { node.position.y = Math.sin(time * 0.009 - i * 0.65) * 0.048; });
  }
  if (running && headingsChanged()) refresh();
  if (session && placed) {
    reef.updateMatrixWorld(true);
    for (const { controller, line } of controllers) {
      if (!line.visible) continue;
      controllerRay(controller);
      const hit = aim();
      line.scale.z = hit?.distance ?? 3.5;
      line.material.color.setHex(hit ? 0xffe099 : 0x8ce7dd);
    }
  }
  if (cameraMode) window.CameraAR.applyGyro(camera);
  window.JaniceAnim?.update(session ? renderer.xr.getCamera() : camera);
  renderer.render(scene, camera);
});
function headingsChanged() {
  const stamp = R.seconds(dive) + ':' + (performance.now() < noticeUntil);
  if (stamp === clockStamp) return false;
  clockStamp = stamp;
  return true;
}

const supports = async name => {
  try { return !!(await navigator.xr?.isSessionSupported(name)); } catch { return false; }
};
const [hasVR, hasAR] = await Promise.all([supports('immersive-vr'), supports('immersive-ar')]);
// iPad/iPhone Safari has no WebXR AR: fall back to the rear camera with motion look.
const cameraAR = !hasAR && !!window.CameraAR?.supported();
function buttons() {
  vr.disabled = !hasVR || launchPending || !!session || cameraMode;
  ar.disabled = !(hasAR || cameraAR) || launchPending || !!session;
  ar.textContent = cameraMode ? 'Exit AR' : 'Enter AR';
}
buttons();
status.textContent = hasVR || hasAR
  ? 'Use a controller trigger in XR, or tap targets on this screen.'
  : cameraAR ? 'Tap Enter AR to dive over your camera view, or tap targets here.'
  : 'Play here by clicking or tapping targets.';
async function enterCameraAR() {
  const C = window.CameraAR;
  if (cameraMode) { C.stop(); return; }
  launchPending = true; buttons();
  try {
    await C.start({ onStop: () => {
      cameraMode = false;
      look.hidden = true;
      camera.quaternion.identity();
      preview();
      buttons();
      status.textContent = 'AR ended. Tap Enter AR again or keep playing here.';
    } });
    cameraMode = true;
    environment(true);
    // Ask for motion access with its own tap: iOS can stall when two permission prompts overlap.
    const needsTap = typeof window.DeviceOrientationEvent?.requestPermission === 'function';
    if (needsTap) {
      look.hidden = false;
      status.textContent = 'Tap targets to play. Tap “Look around” to steer the view by moving your iPad.';
    } else {
      void C.gyro();
      status.textContent = 'Move your device to look around the reef. Tap targets to play.';
    }
  } catch (err) {
    C.stop();
    status.textContent = err && err.name === 'NotAllowedError'
      ? 'AR needs camera access. Allow the camera in Settings › Safari › Camera, then try again.'
      : err && err.name === 'TimeoutError'
        ? 'The camera did not start. Close other apps using the camera, reload, and try again.'
        : 'Could not open the camera for AR. Keep playing here.';
    window.CameraAR_log?.('AR start failed: ' + (err?.name || '') + ' ' + (err?.message || err));
  } finally {
    launchPending = false; buttons();
  }
}
async function enter(name) {
  if (session || launchPending) return;
  launchPending = true;
  buttons();
  let requested;
  try {
    requested = await navigator.xr.requestSession(name);
    session = requested;
    returningHome = false;
    exit.write('Home');
    lastFrame = null;
    requested.addEventListener('end', () => {
      session = null;
      if (returningHome) { location.replace(byId('main-screen').href); return; }
      lastFrame = null;
      resize(); buttons();
      status.textContent = 'Dive ended. Rejoin XR or continue here.';
    }, { once: true });
    placed = false;
    reef.visible = false;
    environment(name === 'immersive-ar');
    exit.node.visible = true;
    bio.node.visible = true;
    await renderer.xr.setSession(requested);
  } catch {
    if (requested) await requested.end().catch(() => {});
    session = null;
    resize();
    status.textContent = 'Could not start immersive mode. Check device permissions or continue here.';
  } finally {
    launchPending = false;
    buttons();
  }
}
vr.addEventListener('click', () => enter('immersive-vr'));
ar.addEventListener('click', () => hasAR ? enter('immersive-ar') : enterCameraAR());
const look = byId('look');
look.addEventListener('click', async () => {
  look.hidden = true;
  status.textContent = (await window.CameraAR.gyro())
    ? 'Move your iPad to look around the reef. Tap targets to play.'
    : 'Motion access is off. Turn on Settings › Safari › Motion & Orientation Access to look around.';
});
})();
