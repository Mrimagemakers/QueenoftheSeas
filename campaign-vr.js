/* Play the current expedition in an immersive reef using the campaign's live board. */
(() => {
'use strict';
const Q = window.QOS, T = window.THREE;
const { S, B, U, Pop, Snd } = Q;
const vrButton = document.getElementById('campaign-vr');
const arButton = document.getElementById('campaign-ar');
const byId = id => document.getElementById(id);

/* iPad/iPhone Safari has no WebXR AR: play the live board over the rear camera instead. */
function setupCameraAR() {
  const C = window.CameraAR;
  if (!C?.supported()) return;
  arButton.disabled = false;
  arButton.title = 'Play the expedition over your camera view';
  if (location.hash === '#play-ar') arButton.focus();
  let saved = null;
  const restore = () => {
    if (!saved) return;
    S.bg.visible = true;
    S.composer = saved.composer;
    S.renderer.setClearAlpha(saved.alpha);
    saved = null;
    arButton.disabled = false;
    arButton.textContent = 'AR'; arButton.setAttribute('aria-label', 'Play in AR');
  };
  arButton.addEventListener('click', async () => {
    if (C.active) { C.stop(); return; }
    Snd.unlock();
    arButton.disabled = true;
    try {
      await C.start({ onStop: restore, exitButton: false });
      arButton.textContent = '✕'; arButton.setAttribute('aria-label', 'Exit AR');
      saved = { composer: S.composer, alpha: S.renderer.getClearAlpha() };
      S.bg.visible = false;
      S.composer = null;                 // bloom output is opaque; render straight to the transparent canvas
      S.renderer.setClearAlpha(0);
      if (U.screen === 'map') {
        if (Pop.open) Pop.close();
        U.startLevel(Math.min(Q.P.unlocked, Q.LEVELS));
      }
      // The board springs up out of the floor in front of the camera.
      const g = B.group;
      Q.ui.add(800, e => { g.scale.setScalar(0.2 + 0.8 * e); g.position.y = (e - 1) * S.H * 0.45; }, { ease: Q.Ease.outBack })
        .then(() => { g.scale.setScalar(1); g.position.y = 0; });
      arButton.disabled = false;
    } catch (err) {
      C.stop(); restore();
      const denied = err && (err.name === 'NotAllowedError' || err.name === 'SecurityError');
      window.CameraAR_log?.('AR start failed: ' + (err?.name || '') + ' ' + (err?.message || err));
      U.say(denied ? 'AR needs camera access. Allow the camera in Settings › Safari › Camera, then try again.'
        : 'Could not open the camera for AR. Reload and try again.', 4200);
    }
  });
}

// True inside the Quest app installed from SideQuest/the Store (a packaged PWA), not in the regular browser.
const inQuestApp = typeof window.getDigitalGoodsService === 'function' ||
  (window.matchMedia?.('(display-mode: standalone)').matches && /OculusBrowser|Quest/i.test(navigator.userAgent));
const withTimeout = (promise, ms) => Promise.race([promise,
  new Promise((_, reject) => setTimeout(() => reject(new Error('XR request timed out')), ms))]);

Q.initCampaignVR = async () => {
  const xr = navigator.xr;
  const modes = [['immersive-vr', vrButton], ['immersive-ar', arButton]];
  const supported = await Promise.all(modes.map(async ([mode]) => {
    try { return await xr?.isSessionSupported(mode); } catch { return false; }
  }));
  if (!supported[1]) setupCameraAR();
  if (!supported.some(Boolean)) return;

  const renderer = S.renderer;
  renderer.xr.enabled = true;
  renderer.xr.setReferenceSpaceType('local');
  renderer.xr.setFramebufferScaleFactor(0.8);
  const room = new T.Scene();
  const camera = new T.PerspectiveCamera(65, 1, 0.05, 35);
  const reefTexture = new T.TextureLoader().load('assets/bg_coral_crown_bay_wrap.webp');
  reefTexture.colorSpace = T.SRGBColorSpace;
  const reef = new T.Mesh(new T.SphereGeometry(18, 96, 48),
    new T.MeshBasicMaterial({ map: reefTexture, side: T.BackSide, color: 0xa8d0d8, toneMapped: false }));
  room.add(reef);
  (Q.gfxQ || (Q.gfxQ = [])).push(['room', room, reef]);   // graphics upgrade hook (test link only)
  room.add(new T.HemisphereLight(0xd8f5ff, 0x4e5a69, 2.2));
  const janiceLight = new T.DirectionalLight(0xffebd2, 2.0);
  janiceLight.position.set(1.5, 4, 3);
  room.add(janiceLight);
  const edge=new T.DirectionalLight(0x62eaff,1.25);
  edge.position.set(-2,2,-4); room.add(edge);
  room.environment=S.scene.environment; room.environmentIntensity=.6;
  const haze=new T.FogExp2(0x1a8fc0,.022);
  const drift=new T.BufferGeometry(), coords=[];
  for(let i=0;i<260;i++) coords.push(Math.random()*16-8,Math.random()*9-5,-4-Math.random()*10);
  drift.setAttribute('position',new T.Float32BufferAttribute(coords,3));
  const plankton=new T.Points(drift,new T.PointsMaterial({map:S.glowTex,size:.066,color:0x8dfaff,transparent:true,opacity:.6,depthWrite:false,blending:T.AdditiveBlending}));
  room.add(plankton);

  const station = new T.Group();
  room.add(station);
  // Invisible hit surface. The live 3D board (gems, frame, pop-ups) is drawn on top of it at room scale.
  const board = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ visible: false }));
  const boardRoot = new T.Group();           // tilts flat for table mode
  boardRoot.add(board);
  // Pop-up windows float in front of the board (popups.js depth); they get their own hit surface.
  const POP_Z = 200;
  const popupSurface = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ visible: false }));
  boardRoot.add(popupSurface);
  station.add(boardRoot);
  let tableMode = false;
  // Pop-up puzzle: the board rises out of the floor or table and can be resized.
  let zoom = 1, popStart = 0, popLevel = null, tray = null;
  const ZOOM_MIN = 0.6, ZOOM_MAX = 1.6;
  const setZoom = value => { zoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, value)); };
  const boardMatrix = new T.Matrix4(), liftMatrix = new T.Matrix4(), scaleMatrix = new T.Matrix4();
  const centerMatrix = new T.Matrix4();
  const savedClip = new T.Plane();
  function ensureTray() {
    if (tray || !B.panel) return;
    const gold = new T.MeshStandardMaterial({ color: 0xb98d45, metalness: 0.65, roughness: 0.35 });
    const deep = new T.MeshStandardMaterial({ color: 0x0b2b3a, metalness: 0.2, roughness: 0.6 });
    tray = new T.Mesh(new T.BoxGeometry(1.025, 1.025, 1), [gold, gold, gold, gold, deep, deep]);
    tray.visible = false;
    B.panel.add(tray);
  }
  function resetBoard3D() {
    S.scene.matrixAutoUpdate = true;
    S.scene.matrix.identity();
    S.scene.matrixWorldNeedsUpdate = true;
    if (S.bg) S.bg.visible = true;
    if (tray) tray.visible = false;
  }

  const makePanel = (width, height, pixelsWide, pixelsHigh) => {
    const canvas = document.createElement('canvas');
    canvas.width = pixelsWide; canvas.height = pixelsHigh;
    const texture = new T.CanvasTexture(canvas);
    texture.colorSpace = T.SRGBColorSpace;
    const mesh = new T.Mesh(new T.PlaneGeometry(width, height),
      new T.MeshBasicMaterial({ map: texture, toneMapped: false, transparent: true }));
    station.add(mesh);
    return { mesh, canvas, texture, context: canvas.getContext('2d') };
  };
  const hud = makePanel(1.6, 0.20, 1024, 128);
  const home = makePanel(0.9, 0.22, 512, 128);
  // Candy-gloss VR panels: white rim, juicy blue lacquer, gloss band, rounded type.
  const draw = ({ canvas, context: g, texture }, title, subtitle) => {
    const { width: w, height: h } = canvas, r = Math.min(h * 0.42, 48);
    g.clearRect(0, 0, w, h);
    const box = (x, y, bw, bh, rr) => { g.beginPath(); g.roundRect(x, y, bw, bh, rr); };
    box(3, 8, w - 6, h - 11, r); g.fillStyle = '#0d3c82'; g.fill();
    box(3, 3, w - 6, h - 11, r); g.fillStyle = '#ffffff'; g.fill();
    box(9, 9, w - 18, h - 23, r - 6);
    const gr = g.createLinearGradient(0, 9, 0, h - 14); gr.addColorStop(0, '#5fd8ff'); gr.addColorStop(0.55, '#1e86e8'); gr.addColorStop(1, '#1559c2');
    g.fillStyle = gr; g.fill();
    g.save(); g.clip();
    box(16, 12, w - 32, (h - 23) * 0.42, r - 12);
    const gl = g.createLinearGradient(0, 12, 0, 12 + (h - 23) * 0.42); gl.addColorStop(0, 'rgba(255,255,255,.6)'); gl.addColorStop(1, 'rgba(255,255,255,.06)');
    g.fillStyle = gl; g.fill(); g.restore();
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    const ink = (txt, px, y, wt = 700) => { g.font = `${wt} ${px}px Fredoka, Nunito, sans-serif`; g.lineWidth = px * 0.18; g.strokeStyle = '#0d3c82'; g.strokeText(txt, w / 2, y, w - 40); g.fillStyle = '#ffffff'; g.fillText(txt, w / 2, y, w - 40); };
    const ty = (h - 11) / 2;
    if (subtitle) { ink(title, Math.min(44, h * 0.3), ty - h * 0.14); if (subtitle.trim()) { g.font = `600 ${Math.min(28, h * 0.2)}px Fredoka, Nunito, sans-serif`; g.fillStyle = '#e8f8ff'; g.fillText(subtitle, w / 2, ty + h * 0.2, w - 40); } }
    else ink(title, Math.min(46, h * 0.36), ty);
    g.fillStyle = '#ffffff';
    texture.needsUpdate = true;
  };

  const arControls = [
    ['Trident', 'btTrident', 'cTrident'], ['Amulet', 'btAmulet', 'cAmulet'],
    ['Tools', 'btTools'], ['Pearl Shop', 'btShop', 'cChest'],
    ['Help', 'bHelp'], ['Pause', 'bPause'], ['Sound', 'bSound'], ['Reposition'],
    ['Bigger board', null, null, 'bigger'], ['Smaller board', null, null, 'smaller'],
    ['Table mode', null, null, 'table']
  ].map(([label, id, count, act]) => ({
    label, id, count, act, ...makePanel(0.49, 0.19, 384, 128), previous: ''
  }));
  const arStats = makePanel(1.6, 0.14, 1024, 90);
  const janiceLabel = makePanel(0.55, 0.14, 512, 128);
  const janiceGuide = new T.Group();
  const tipPanel = makePanel(0.82, 0.25, 656, 200);
  janiceGuide.add(tipPanel.mesh);
  tipPanel.mesh.position.set(0, 0.93, 0.04);
  let tipText;
  function drawTip(text) {
    if (text === tipText) return;
    tipText = text;
    if (!text) { draw(tipPanel, 'Ask Janice', 'Tap for a puzzle tip'); return; }
    const { context: g, canvas, texture } = tipPanel;
    draw(tipPanel, 'Dr. Janice Miller', ' ');
    g.textAlign = 'left';
    g.font = '30px sans-serif';
    let line = '', y = 108;
    for (const word of text.split(' ')) {
      const next = line ? line + ' ' + word : word;
      if (g.measureText(next).width > canvas.width - 48 && line) {
        g.fillText(line, 24, y);
        y += 34;
        line = word;
      } else line = next;
    }
    g.fillText(line, 24, y);
    texture.needsUpdate = true;
  }
  const profile = window.JaniceProfile.immersive(station, () => janiceModel);
  profile.mesh.position.set(0, 0.10, 0.44);
  const janiceLog = makePanel(0.40, 0.11, 480, 128);
  janiceLog.mesh.position.set(0, -0.24, 0.025);
  draw(janiceLog, 'Expedition log');
  const portraitTexture = new T.Texture();
  portraitTexture.colorSpace = T.SRGBColorSpace;
  const portrait = new T.Mesh(new T.PlaneGeometry(0.55, 0.55),
    new T.MeshBasicMaterial({ map: portraitTexture, toneMapped: false }));
  portrait.position.y = 0.35;
  portrait.visible = false;
  new T.ImageLoader().load('assets/janice_portrait.webp', image => {
    portraitTexture.image = image;
    portraitTexture.needsUpdate = true;
    portrait.visible = !janiceModel;
  });
  let janiceModel, janiceLoading;
  janiceGuide.add(portrait, janiceLabel.mesh, janiceLog.mesh);
  station.add(janiceGuide);
  draw(janiceLabel, 'Dr. Janice Miller', 'Biography & objectives');
  const ray = new T.Raycaster();
  const origin = new T.Vector3(), forward = new T.Vector3();
  const rotation = new T.Quaternion();
  let session, opening = false, placed = false, returning = false, mapPending = false;
  let lostSince = 0;
  let hudText = '', statsText = '', mode = '', hitSource = null;
  const surface = new T.Vector3(), surfaceUp = new T.Vector3();
  let hasSurface = false, placeOnSurface = false;
  const isAR = () => mode === 'immersive-ar';
  // Phones and tablets in AR: a screen button that is always there, so the player can never get stuck in AR.
  const arOverlay = document.createElement('div');
  arOverlay.id = 'xrOverlay';
  arOverlay.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:60;display:none';
  arOverlay.innerHTML = '<button type="button" style="pointer-events:auto;position:absolute;top:calc(env(safe-area-inset-top,0px) + 12px);left:12px;padding:10px 16px;border:3px solid #fff;border-radius:999px;background:linear-gradient(180deg,#5fd8ff,#1e86e8 55%,#1559c2);color:#fff;font:700 16px Fredoka,Nunito,sans-serif;text-shadow:0 2px 0 #0d3c82;box-shadow:0 4px 0 #0d3c82">‹ Map</button>';
  document.body.append(arOverlay);
  arOverlay.querySelector('button').addEventListener('click', e => { e.stopPropagation(); leaveToMap(); });
  arOverlay.addEventListener('beforexrselect', e => e.preventDefault());   // taps on the button don't also hit the board
  const homeLabel = () => inQuestApp ? '‹ Expedition Map' : '‹ Back to Home';
  async function leaveToMap() {
    if (!session || returning) return;
    returning = true;
    draw(home, 'Returning…');
    try { await session.end(); } catch { returning = false; draw(home, homeLabel()); }
  }
  const requestHome = async () => {
    if (!session || returning) return;
    // Phone/tablet AR has no headset map: always leave AR back to the page.
    if (isAR() && !inQuestApp) return leaveToMap();
    // Inside the Quest app there is no page to go back to: open the map in VR instead of leaving it.
    if (inQuestApp) { U.showMap(); return; }
    returning = true;
    draw(home, 'Returning home…');
    try { await session.end(); }
    catch { returning = false; draw(home, homeLabel()); }
  };

  const vrTargets = [home.mesh, board, janiceLabel.mesh, janiceLog.mesh, tipPanel.mesh];
  const guideTargets = [];
  const arTargets = [...vrTargets, ...arControls.map(control => control.mesh)];
  // Queen's Realm miniature beside the board: tap it to build the next piece you can afford.
  const realmDio = Q.Realm?.diorama(), realmHit = new T.Mesh(new T.BoxGeometry(0.85, 0.55, 0.85), new T.MeshBasicMaterial({ visible: false }));
  if (realmDio) {
    realmDio.scale.setScalar(0.115); realmDio.position.set(1.9, -0.98, 0.55); station.add(realmDio);
    realmHit.position.set(1.9, -0.78, 0.55); station.add(realmHit); arTargets.push(realmHit);
    const label = S.textSprite("Queen's Realm", 40, '#ffe28a'); label.scale.multiplyScalar(0.0011); label.position.set(1.9, -0.52, 0.55); station.add(label);
  }
  async function loadJanice() {
    if (janiceModel || janiceLoading) return;
    janiceLoading = true;
    try {
      const model = await window.loadJaniceModel(0.79);
      janiceModel = model;
      janiceModel.position.set(0, -0.005, 0.025);
      janiceGuide.add(model);
      portrait.visible = false;
      setTimeout(() => model.userData.janice?.greet(), 700);   // a big wave hello
      model.traverse(node => {
        if (node.isMesh) {
          node.userData.janiceGuide = true;
          guideTargets.push(node);
        }
      });
    } catch (error) {
      console.warn('Janice 3D model unavailable', error);
    } finally { janiceLoading = false; }
  }
  function hitTest() {
    intersections.length = 0;
    const candidates = profile.open ? [profile.mesh, home.mesh, ...guideTargets] :
      [...arTargets, ...guideTargets, ...(portrait.visible ? [portrait] : [])];
    if (Pop.open) candidates.push(popupSurface);
    ray.intersectObjects(candidates.filter(o => !(Pop.open && o === board)), false, intersections);
    return intersections[0];
  }
  function selectHit(hit) {
    if (!hit) return;
    if (hit.object === home.mesh) { requestHome(); return; }
    if (hit.object === profile.mesh) { profile.select(hit.uv); return; }
    if (hit.object === popupSurface) { const { x, y } = boardPoint(hit); Pop.pointerDown(x, y); return; }
    if (hit.object !== board) {
      if (Pop.open) return;
      if (hit.object === tipPanel.mesh) { U.guideTip(); return; }
      if (hit.object === realmHit) { const r = Q.Realm.buildNext(); U.say(r.msg, 2800, r.ok ? 'cheer' : null); pulse(r.ok ? 0.8 : 0.2, r.ok ? 120 : 40); return; }
      if (hit.object === janiceLog.mesh) { byId('badge').click(); return; }
      if (hit.object === portrait || hit.object === janiceLabel.mesh || hit.object.userData.janiceGuide) {
      janiceModel?.userData.janice?.wave();
        profile.show(!profile.open);
        return;
      }
      const control = arControls.find(item => item.mesh === hit.object);
      if (control?.id) byId(control.id).click();
      else if (control?.act === 'bigger') setZoom(zoom + 0.15);
      else if (control?.act === 'smaller') setZoom(zoom - 0.15);
      else if (control?.act === 'table') { tableMode = !tableMode; popStart = performance.now(); }
      else if (control) { placeOnSurface = hasSurface; placed = false; }
      return;
    }
    const { x, y } = boardPoint(hit);
    if (Pop.open) Pop.pointerDown(x, y);
    else if (B.canPlay() && B.cellAt(x, y)) { B.down(x, y); B.up(x, y); }
  }
  function arSelect(event) {
    if (!placed || returning || !session) return;
    if (event.inputSource.targetRayMode === 'tracked-pointer') return;   // controllers/hands: own handlers
    const reference = renderer.xr.getReferenceSpace();
    const pose = reference && event.frame.getPose(event.inputSource.targetRaySpace, reference);
    if (!pose) return;
    const { position, orientation } = pose.transform;
    origin.set(position.x, position.y, position.z);
    forward.set(0, 0, -1).applyQuaternion(orientation);
    ray.set(origin, forward);
    selectHit(hitTest());
  }
  const intersections = [];
  const controllers = [];
  function aim(controller) {
    controller.getWorldPosition(origin);
    controller.getWorldQuaternion(rotation);
    ray.set(origin, forward.set(0, 0, -1).applyQuaternion(rotation));
    return hitTest();
  }
  const boardPoint = hit => ({ x: hit.uv.x * S.W, y: (1 - hit.uv.y) * S.H });

  const outlineShape = new T.BufferGeometry().setFromPoints([
    new T.Vector3(-0.46, -0.46, 0), new T.Vector3(0.46, -0.46, 0),
    new T.Vector3(0.46, 0.46, 0), new T.Vector3(-0.46, 0.46, 0)
  ]);
  for (let i = 0; i < 2; i++) {
    const controller = renderer.xr.getController(i);
    const beam = new T.Line(new T.BufferGeometry().setFromPoints([
      new T.Vector3(), new T.Vector3(0, 0, -1)
    ]), new T.LineBasicMaterial({ color: 0x8ce7dd }));
    beam.visible = false;
    controller.add(beam);
    room.add(controller);
    const outline = new T.LineLoop(outlineShape, new T.LineBasicMaterial({
      color: 0xffefac, depthTest: false, toneMapped: false
    }));
    outline.visible = false;
    outline.renderOrder = 5;
    boardRoot.add(outline);
    controllers.push({ controller, beam, outline });
    controller.addEventListener('connected', e => { beam.visible = e.data.targetRayMode === 'tracked-pointer'; });
    controller.addEventListener('disconnected', () => { beam.visible = false; outline.visible = false; });
    // Point and pull the trigger (or pinch at a distance): tap two gems, or hold and drag one onto its neighbour.
    controller.addEventListener('selectstart', e => {
      if (!placed || returning || !session) return;
      const source = e.data;
      if (source?.hand && handNear(source.handedness)) return;   // close-up hands poke and grab instead
      const hit = aim(controller);
      if (hit?.object === board && !profile.open && !Pop.open) {
        const { x, y } = boardPoint(hit);
        if (Pop.open) { Pop.pointerDown(x, y); return; }
        if (!B.canPlay() || !B.cellAt(x, y)) return;
        B.down(x, y);
        drags.set(controller, { x, y });
        return;
      }
      selectHit(hit);
    });
    controller.addEventListener('selectend', () => {
      const drag = drags.get(controller);
      if (!drag) return;
      drags.delete(controller);
      B.up(drag.x, drag.y);
    });
  }
  const drags = new Map();

  /* ---------- Hands: reach out and touch or grab the gems ---------- */
  const handPos = new T.Vector3(), thumbPos = new T.Vector3(), local = new T.Vector3();
  const pokeRay = new T.Raycaster(), boardNormal = new T.Vector3(), worldQuat = new T.Quaternion();
  const tipMaterial = new T.MeshBasicMaterial({ color: 0xffefac, transparent: true, opacity: 0.9, toneMapped: false });
  const hands = [0, 1].map(i => {
    const hand = renderer.xr.getHand(i);
    room.add(hand);
    const tip = new T.Mesh(new T.SphereGeometry(0.008, 12, 8), tipMaterial);
    tip.visible = false;
    room.add(tip);
    const outline = new T.LineLoop(outlineShape, new T.LineBasicMaterial({ color: 0x9ff6ff, depthTest: false, toneMapped: false }));
    outline.visible = false; outline.renderOrder = 6;
    boardRoot.add(outline);
    const h = { hand, tip, outline, handedness: '', near: false, touch: null, grab: null, panelPoked: false };
    hand.addEventListener('connected', e => { h.handedness = e.data?.handedness || ''; });
    hand.addEventListener('disconnected', () => { release(h); tip.visible = false; outline.visible = false; h.near = false; });
    return h;
  });
  function handNear(handedness) { return hands.some(h => h.handedness === handedness && h.near); }
  function release(h) {
    const held = h.touch || h.grab;
    h.touch = h.grab = null;
    if (held && !held.popup) B.up(held.x, held.y);
  }
  // Board-plane coordinates of a world point: screen pixels plus height above the board in metres.
  function onBoard(point) {
    local.copy(point);
    board.worldToLocal(local);
    return { x: (local.x + 0.5) * S.W, y: (0.5 - local.y) * S.H, z: local.z, inside: Math.abs(local.x) <= 0.5 && Math.abs(local.y) <= 0.5 };
  }
  function press(h, kind, p) {
    if (Pop.open) { Pop.pointerDown(p.x, p.y); h[kind] = { x: p.x, y: p.y, popup: true }; return; }
    if (!B.canPlay() || !B.cellAt(p.x, p.y)) return;
    B.down(p.x, p.y);
    h[kind] = { x: p.x, y: p.y };
    pulse(0.25, 25);
  }
  function updateHands(mPerPx) {
    const gemTop = B.cs * mPerPx * 0.5;                       // fingertip "touches" the top of the gems
    boardRoot.getWorldQuaternion(worldQuat);
    boardNormal.set(0, 0, 1).applyQuaternion(worldQuat);
    for (const h of hands) {
      const tipJoint = h.hand.joints?.['index-finger-tip'], thumbJoint = h.hand.joints?.['thumb-tip'];
      if (!tipJoint || !tipJoint.visible) { if (h.touch || h.grab) release(h); h.tip.visible = false; h.outline.visible = false; h.near = false; continue; }
      tipJoint.getWorldPosition(handPos);
      h.tip.position.copy(handPos); h.tip.visible = true;
      const p = onBoard(handPos);
      h.near = p.inside && p.z > -0.1 && p.z < 0.25;
      if (profile.open) { if (h.touch || h.grab) release(h); continue; }
      if (Pop.open) {
        if (h.touch && !h.touch.popup) release(h);
        local.copy(handPos); popupSurface.worldToLocal(local);
        const onPopup = Math.abs(local.x) <= 0.5 && Math.abs(local.y) <= 0.5 && local.z < 0.02 && local.z > -0.15;
        if (onPopup && !h.touch) { h.touch = { popup: true }; Pop.pointerDown((local.x + 0.5) * S.W, (0.5 - local.y) * S.H); pulse(0.3, 30); }
        else if (!onPopup && local.z > 0.04) h.touch = null;
        h.outline.visible = false;
        continue;
      }

      // Pinch (thumb + index) near the board grabs a gem; move your hand to drag it onto a neighbour.
      let pinching = false;
      if (thumbJoint?.visible) {
        thumbJoint.getWorldPosition(thumbPos);
        pinching = thumbPos.distanceTo(handPos) < (h.grab ? 0.035 : 0.022);
      }
      if (pinching && !h.grab && !h.touch && h.near) {
        thumbPos.lerp(handPos, 0.5);
        const q = onBoard(thumbPos);
        if (q.inside) press(h, 'grab', q);
      } else if (h.grab && pinching) {
        thumbPos.lerp(handPos, 0.5);
        const q = onBoard(thumbPos);
        h.grab.x = q.x; h.grab.y = q.y;
        if (!h.grab.popup) B.move(q.x, q.y);
      } else if (h.grab && !pinching) release(h);

      // Poke: push your fingertip into a gem, slide it to swap, lift it to let go.
      if (!h.grab) {
        const touching = p.inside && p.z < (h.touch ? gemTop + 0.02 : gemTop) && p.z > -0.12;
        if (touching && !h.touch) press(h, 'touch', p);
        else if (touching && h.touch) { h.touch.x = p.x; h.touch.y = p.y; if (!h.touch.popup) B.move(p.x, p.y); }
        else if (!touching && h.touch) release(h);
      }

      // Hover outline on the gem under the fingertip.
      const cell = h.near && B.canPlay() ? B.cellAt(p.x, p.y) : null;
      h.outline.visible = !!cell;
      if (cell) {
        h.outline.position.set(board.position.x + (B.cx(cell.c) / S.W - 0.5) * board.scale.x,
          board.position.y + (0.5 - B.cy(cell.r, cell.c) / S.H) * board.scale.y, 0.03);
        h.outline.scale.set(B.cs / S.W * board.scale.x, B.cs / S.H * board.scale.y, 1);
      }

      // Poke the floating buttons and panels with a fingertip too.
      if (!h.near) {
        pokeRay.set(local.copy(handPos).addScaledVector(boardNormal, 0.03), boardNormal.clone().negate());
        pokeRay.far = 0.05;
        const hits = pokeRay.intersectObjects(profile.open ? [profile.mesh, home.mesh] :
          [...arTargets].filter(o => o !== board && o.visible), false);
        if (hits[0] && !h.panelPoked) { h.panelPoked = true; selectHit(hits[0]); pulse(0.3, 30); }
        else if (!hits[0]) h.panelPoked = false;
      }
    }
  }

  /* ---------- Haptics ---------- */
  function pulse(strength, ms) {
    for (const source of session?.inputSources || []) {
      const actuator = source.gamepad?.hapticActuators?.[0];
      try { actuator?.pulse?.(strength, ms); } catch {}
      try { source.gamepad?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strength, weakMagnitude: strength }); } catch {}
    }
  }
  Q.vrPulse = (strength, ms) => { if (session) pulse(strength, ms); };

  /* ---------- Match bursts that fly into your room and splash light on the real walls ---------- */
  const fx = [], fxQueue = [], sparkMats = new Map(), splashMats = new Map();
  const splashGeo = new T.PlaneGeometry(1, 1);
  const flash = new T.PointLight(0xffffff, 0, 5, 1.5);
  station.add(flash);
  const sparkMat = color => {
    if (!sparkMats.has(color)) sparkMats.set(color, new T.SpriteMaterial({ map: S.glowTex, color, transparent: true,
      blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }));
    return sparkMats.get(color);
  };
  const splashMat = color => {
    if (!splashMats.has(color)) splashMats.set(color, new T.MeshBasicMaterial({ map: S.glowTex, color, transparent: true,
      blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, side: T.DoubleSide }));
    return splashMats.get(color).clone();
  };
  const realShards = S.shards;
  S.shards = (x, y, z, t, cs, n, clock) => {
    realShards(x, y, z, t, cs, n, clock);
    if (session && fxQueue.length < 40) fxQueue.push({ x, y, z, t });
  };
  let planes = [];
  const planeMatrix = new T.Matrix4(), planeInverse = new T.Matrix4();
  function readPlanes(frame, reference) {
    planes = [];
    if (!frame.detectedPlanes || !reference) return;
    frame.detectedPlanes.forEach(plane => {
      const pose = frame.getPose(plane.planeSpace, reference);
      if (!pose) return;
      const matrix = new T.Matrix4().fromArray(pose.transform.matrix);
      planes.push({ matrix, inverse: matrix.clone().invert(), polygon: plane.polygon });
    });
  }
  const insidePolygon = (px, pz, poly) => {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i], b = poly[j];
      if ((a.z > pz) !== (b.z > pz) && px < (b.x - a.x) * (pz - a.z) / (b.z - a.z) + a.x) inside = !inside;
    }
    return inside;
  };
  const rayO = new T.Vector3(), rayD = new T.Vector3(), hitP = new T.Vector3();
  // First real surface (wall, floor, table) along a straight path, from the headset's room scan.
  function surfaceHit(start, dir, maxDist) {
    let best = null;
    for (const plane of planes) {
      rayO.copy(start).applyMatrix4(plane.inverse);
      // Velocity per second in plane space (planes are rigid, so lengths are kept).
      rayD.copy(dir).transformDirection(plane.inverse).multiplyScalar(dir.length());
      if (Math.abs(rayD.y) < 1e-4) continue;
      const tt = -rayO.y / rayD.y;
      if (!(tt > 0.15 && tt < maxDist)) continue;
      hitP.copy(rayO).addScaledVector(rayD, tt);
      if (!insidePolygon(hitP.x, hitP.z, plane.polygon)) continue;
      if (!best || tt < best.t) {
        const normal = new T.Vector3(0, 1, 0).transformDirection(plane.matrix);
        best = { t: tt, point: hitP.clone().applyMatrix4(plane.matrix), normal };
      }
    }
    return best;
  }
  const up = new T.Vector3(0, 1, 0), side = new T.Vector3(), burstPos = new T.Vector3();
  function spawnBursts(matrix) {
    if (!fxQueue.length) return;
    const count = fxQueue.length;
    pulse(Math.min(1, 0.25 + count * 0.05), 35 + Math.min(count, 10) * 6);
    side.set(1, 0, 0).applyQuaternion(worldQuat);
    let lastColor = 0xffffff;
    for (const e of fxQueue.splice(0)) {
      const color = Q.HEX[e.t] ?? 0xffe28a;
      lastColor = color;
      burstPos.set(e.x, e.y, e.z).applyMatrix4(matrix);
      for (let i = 0; i < 4 && fx.length < 260; i++) {
        // Out of the board, up and sideways into the room.
        const vel = boardNormal.clone().multiplyScalar(0.6 + Math.random() * 1.4)
          .addScaledVector(side, (Math.random() - 0.5) * 4.2)
          .addScaledVector(up, 0.6 + Math.random() * 1.8);
        const sprite = new T.Sprite(sparkMat(color));
        sprite.position.copy(burstPos);
        sprite.scale.setScalar(0.05 + Math.random() * 0.05);
        room.add(sprite);
        const hit = planes.length ? surfaceHit(burstPos, vel, 1.4) : null;   // seconds of straight flight
        fx.push({ sprite, vel, age: 0, life: hit ? hit.t : 1.3, hit, color, size: sprite.scale.x });
      }
    }
    flash.color.setHex(lastColor);
    flash.intensity = Math.min(9, 3 + count * 0.5);
  }
  function updateFx(dt) {
    flash.intensity *= Math.pow(0.02, dt);
    for (let i = fx.length - 1; i >= 0; i--) {
      const f = fx[i];
      f.age += dt;
      if (f.splash) {
        const k = f.age / f.life;
        f.splash.scale.setScalar(0.15 + 0.85 * Math.min(1, k * 3) * f.size);
        f.splash.material.opacity = 0.95 * (1 - k);
        if (k >= 1) { room.remove(f.splash); f.splash.material.dispose(); fx.splice(i, 1); }
        continue;
      }
      if (!f.hit) f.vel.y -= 1.6 * dt;                       // light gravity for sparks that don't reach a wall
      f.sprite.position.addScaledVector(f.vel, dt);
      f.sprite.material.opacity = 1;
      f.sprite.scale.setScalar(f.size * (1 - 0.5 * f.age / f.life));
      if (f.age < f.life) continue;
      room.remove(f.sprite);
      if (f.hit) {
        // Splash of colored light where the spark meets your real wall, floor or table.
        const splash = new T.Mesh(splashGeo, splashMat(f.color));
        splash.position.copy(f.hit.point).addScaledVector(f.hit.normal, 0.01);
        splash.lookAt(local.copy(splash.position).add(f.hit.normal));
        room.add(splash);
        fx[i] = { splash, age: 0, life: 1.4, size: 0.35 + Math.random() * 0.45 };
      } else fx.splice(i, 1);
    }
  }
  function clearFx() {
    for (const f of fx) room.remove(f.sprite || f.splash);
    fx.length = 0; fxQueue.length = 0; flash.intensity = 0;
    hands.forEach(h => { if (h.touch || h.grab) release(h); h.near = false; });
    drags.clear();
  }
  let lastTime = 0;
  let cinematic = false;   // trailer filming: hide panels, beams and pointers
  Q.mrDebug = { cinematic: on => { cinematic = !!on; }, table: on => { tableMode = !!on; }, fx: () => fx.length, planes: () => planes.length, zoom: v => setZoom(v),
    // Store-media helper: render the room + board as six cube faces from the player's head (data URLs).
    cube360: (size = 1536) => {
      const rt = new T.WebGLRenderTarget(size, size, { colorSpace: T.SRGBColorSpace });
      const cam = new T.PerspectiveCamera(90, 1, 0.03, 200);
      renderer.xr.getCamera().getWorldPosition(cam.position);
      const faces = [[[0,0,-1],[0,1,0]],[[1,0,0],[0,1,0]],[[0,0,1],[0,1,0]],[[-1,0,0],[0,1,0]],[[0,1,0],[0,0,1]],[[0,-1,0],[0,0,-1]]];
      const xrOn = renderer.xr.enabled, auto = renderer.autoClear, prev = renderer.getRenderTarget(); renderer.xr.enabled = false;
      const out = [], buf = new Uint8Array(size * size * 4), cv = document.createElement('canvas'); cv.width = cv.height = size;
      const g = cv.getContext('2d'), img = g.createImageData(size, size);
      try {
        for (const [d, up] of faces) {
          cam.up.set(...up); cam.lookAt(cam.position.x + d[0], cam.position.y + d[1], cam.position.z + d[2]); cam.updateMatrixWorld(true);
          renderer.setRenderTarget(rt); renderer.autoClear = true; renderer.clear(); renderer.render(room, cam);
          renderer.autoClear = false; savedClip.copy(S.clipPlane); S.clipPlane.applyMatrix4(boardMatrix);
          renderer.render(S.scene, cam); S.clipPlane.copy(savedClip);
          renderer.readRenderTargetPixels(rt, 0, 0, size, size, buf);
          for (let y = 0; y < size; y++) img.data.set(buf.subarray((size - 1 - y) * size * 4, (size - y) * size * 4), y * size * 4);
          g.putImageData(img, 0, 0); out.push(cv.toDataURL('image/png'));
        }
      } finally { renderer.setRenderTarget(prev); rt.dispose(); renderer.xr.enabled = xrOn; renderer.autoClear = auto; }
      return out;
    } };

  Q.renderCampaignVR = frame => {
    if (!frame || !session) {
      if (mapPending && (!B.busy || B.over)) {
        mapPending = false;
        Pop.close();
        U.showMap();
      }
      return false;
    }

    // Never leave the player in an empty reef (VRC.Quest.Functional.3): no board and no window for a
    // moment means a page-only screen was asked for, so show the in-VR Expedition Map.
    const onMap = U.screen === 'vrmap' || U.screen === 'map', boardDone = U.screen === 'board' && B.over && !B.busy;
    const idle = !Pop.open && !Q.Cut?.playing && (onMap || boardDone);
    if (idle && placed) { lostSince ||= performance.now(); if (performance.now() - lostSince > (onMap ? 1200 : 15000)) { lostSince = 0; U.showVRMap(); } }
    else lostSince = 0;

    const reference = renderer.xr.getReferenceSpace();
    if (isAR() && reference && hitSource) {
      const hit = frame.getHitTestResults(hitSource)[0]?.getPose(reference);
      hasSurface = !!hit;
      if (hit) {
        const p = hit.transform.position;
        surfaceUp.set(0, 1, 0).applyQuaternion(hit.transform.orientation);
        hasSurface = surfaceUp.y > 0.85;
        surface.set(p.x, p.y, p.z);
      }
    }
    if (!placed) {
      const pose = reference && frame.getViewerPose(reference);
      if (!pose) return true;
      const { position, orientation } = pose.transform;
      forward.set(0, 0, -1).applyQuaternion(orientation);
      forward.y = 0;
      if (forward.lengthSq() < 0.001) forward.set(0, 0, -1);
      forward.normalize();
      station.position.set(position.x + forward.x * 2.3, position.y - 0.13, position.z + forward.z * 2.3);
      if (isAR()) {
        station.position.set(position.x + forward.x * 2.0, position.y - 0.10, position.z + forward.z * 2.0);
        if (placeOnSurface) {
          station.position.set(surface.x, Math.max(surface.y + 0.65, position.y - 0.26), surface.z);
          forward.set(surface.x - position.x, 0, surface.z - position.z).normalize();
        }
        placeOnSurface = false;
      }
      station.rotation.y = Math.atan2(-forward.x, -forward.z);
      station.updateMatrixWorld(true);
      placed = true;
      popStart = performance.now();
    }

    // Thumbstick up/down on either controller resizes the board.
    for (const source of session.inputSources) {
      const axes = source.gamepad?.axes;
      const y = axes && axes.length >= 4 ? axes[3] : 0;
      if (Math.abs(y) > 0.35) setZoom(zoom - y * 0.015);
    }
    // Size the room-scale puzzle by the board itself (not the whole screen) so it reads as one big object.
    const depthK = S.zk(B.panel.position.z);
    const boardPxW = B.panel.scale.x / depthK, boardPxH = B.panel.scale.y / depthK;
    const boardCx = B.panel.position.x / depthK, boardCy = B.panel.position.y / depthK;
    const height = (isAR() ? 1.15 : 1.3) * zoom;              // metres tall
    const mPerPx = height / boardPxH, boardWidth = boardPxW * mPerPx;
    board.scale.set(S.W * mPerPx, S.H * mPerPx, 1);           // hit surface still spans the full game view
    board.position.set(-boardCx * mPerPx, -boardCy * mPerPx, 0);
    const popK = S.zk(POP_Z);
    popupSurface.scale.set(S.W * popK * mPerPx, S.H * popK * mPerPx, 1);
    popupSurface.position.set(-boardCx * mPerPx, -boardCy * mPerPx, POP_Z * mPerPx + 0.02);
    // Table mode lays the board nearly flat, low and closer to you, like a puzzle on the coffee table.
    if (tableMode) { boardRoot.position.set(0, -0.42, 0.34); boardRoot.rotation.x = -1.15; }
    else { boardRoot.position.set(0, 0, 0); boardRoot.rotation.x = 0; }
    const top = tableMode ? 0.5 : height / 2;          // upright panels sit above the board area
    hud.mesh.position.set(0, top + 0.12, 0.01);
    home.mesh.position.set(0, tableMode ? top + 0.52 : -height / 2 - 0.80, 0.01);
    janiceGuide.position.set(Math.max(1.22, boardWidth / 2 + 0.45), tableMode ? -0.25 : -height * 0.20, 0.045);
    janiceLabel.mesh.position.set(0, -0.10, 0.02);
    tipPanel.mesh.visible = !profile.open;
    drawTip(U.guideCaption || '');
    {  // stats and control buttons: shown in AR and VR
      arStats.mesh.position.set(0, top + 0.31, 0.01);
      const stats = `Pearls ${byId('sPearls').textContent}   ·   Stars ${byId('sStars').textContent}   ·   ${byId('sRank').textContent}`;
      if (stats !== statsText) { draw(arStats, stats); statsText = stats; }
      arControls.forEach((control, i) => {
        const row = Math.floor(i / 4);
        control.mesh.position.set((i % 4 - 1.5) * 0.52, tableMode ? 0.36 - row * 0.21 : -height / 2 - 0.13 - row * 0.21, 0.01);
        let label = control.label;
        if (control.count) label += ' ' + byId(control.count).textContent;
        if (control.id === 'bSound') label += Snd.on ? ' On' : ' Off';
        if ((control.id === 'btTrident' && B.armed === 'trident') || (control.id === 'btAmulet' && B.armed === 'amulet')) label = '✓ ' + label;
        if (control.act === 'table') label = tableMode ? 'Stand board up' : 'Lay on table';
        const subtitle = control.act === 'table' ? '' : control.act ? `${Math.round(zoom * 100)}%` : control.id ? '' : (hasSurface ? 'Place above surface' : 'Center in front');
        const text = label + subtitle;
        if (text !== control.previous) { draw(control, label, subtitle); control.previous = text; }
      });
    }
    station.updateMatrixWorld(true);
    const title = `Expedition ${B.level?.n ?? Q.P.unlocked}  ·  Moves ${byId('gMovesN').textContent}  ·  Score ${byId('gScoreN').textContent}`;
    const goal = byId('gText').textContent;
    if (hudText !== title + goal) {
      draw(hud, title, goal);
      hudText = title + goal;
    }

    // Each new expedition pops up again.
    const level = B.level?.n;
    if (level !== popLevel) { popLevel = level; popStart = performance.now(); }
    const pop = Q.Ease.outBack(Math.min(1, (performance.now() - popStart) / 800));
    const k = mPerPx * (0.2 + 0.8 * pop);                       // metres per screen pixel
    liftMatrix.makeTranslation(0, (pop - 1) * height * 0.75, 0.02);
    boardMatrix.multiplyMatrices(boardRoot.matrixWorld, liftMatrix.multiply(scaleMatrix.makeScale(k, k, k)))
      .multiply(centerMatrix.makeTranslation(-boardCx, -boardCy, 0));
    S.scene.matrixAutoUpdate = false;
    S.scene.matrix.copy(boardMatrix);
    S.scene.matrixWorldNeedsUpdate = true;
    S.bg.visible = false;
    ensureTray();
    if (tray) {
      tray.visible = B.visible;
      tray.scale.z = B.cs * 0.55;
      tray.position.z = -B.cs * 0.29;
    }
    const now = performance.now(), dt = lastTime ? Math.min(0.1, (now - lastTime) / 1000) : 0;
    lastTime = now;
    readPlanes(frame, reference);
    updateHands(mPerPx);
    spawnBursts(boardMatrix);
    updateFx(dt);
    for (const [controller, drag] of drags) {
      const hit = aim(controller);
      if (hit?.object !== board) continue;
      const p = boardPoint(hit);
      drag.x = p.x; drag.y = p.y;
      B.move(p.x, p.y);
    }
    for (const { controller, beam, outline } of controllers) {
      outline.visible = false;
      if (!beam.visible) continue;
      const hit = aim(controller);
      beam.scale.z = hit?.distance ?? 2.6;
      if (hit?.object !== board || !B.canPlay()) continue;
      const { x, y } = boardPoint(hit);
      const cell = B.cellAt(x, y);
      if (!cell) continue;
      outline.position.set(
        board.position.x + (B.cx(cell.c) / S.W - 0.5) * board.scale.x,
        board.position.y + (0.5 - B.cy(cell.r, cell.c) / S.H) * board.scale.y, 0.025
      );
      outline.scale.set(B.cs / S.W * board.scale.x, B.cs / S.H * board.scale.y, 1);
      outline.visible = true;
    }
    if (cinematic) {
      for (const m of [hud.mesh, arStats.mesh, home.mesh, tipPanel.mesh, janiceLabel.mesh, janiceLog.mesh, ...arControls.map(c => c.mesh)]) m.visible = false;
      for (const c of controllers) { c.beam.visible = false; c.outline.visible = false; }
    }
    window.JaniceAnim?.update(renderer.xr.getCamera());
    const alpha = renderer.getClearAlpha(), autoClear = renderer.autoClear;
    if (isAR()) renderer.setClearAlpha(0);
    try {
      plankton.position.y=.6*Math.sin(performance.now()*.00024);
      plankton.rotation.y=.12*Math.sin(performance.now()*.00015);
      Q.Realm?.tickDiorama(performance.now() / 1000);
      renderer.render(room, camera);
      renderer.autoClear = false;
      savedClip.copy(S.clipPlane);
      S.clipPlane.applyMatrix4(boardMatrix);   // the falling-gem clip line lives in screen pixels
      renderer.render(S.scene, camera);
    } finally {
      S.clipPlane.copy(savedClip);
      renderer.autoClear = autoClear;
      renderer.setClearAlpha(alpha);
    }
    return true;
  };

  modes.forEach(([sessionMode, button], index) => {
    const ar = sessionMode === 'immersive-ar';
    if (!supported[index]) return;
    button.disabled = false;
    button.title = ar ? 'Play the expedition in augmented reality' : 'Play the expedition in immersive VR';
    if (location.hash === (ar ? '#play-ar' : '#play-vr')) button.focus();
    button.addEventListener('click', async () => {
      if (opening || session) return;
      opening = true; button.disabled = true; Snd.unlock();
      let requested;
      try {
        // A request that never answers used to leave the button locked forever ("nothing happens").
        requested = await withTimeout(xr.requestSession(sessionMode, {
          optionalFeatures: ar ? ['hit-test', 'hand-tracking', 'plane-detection', 'dom-overlay'] : ['hand-tracking'],
          ...(ar ? { domOverlay: { root: arOverlay } } : {})
        }), 12000);
        session = requested; mode = sessionMode; placed = false; returning = false;
        hasSurface = false; placeOnSurface = false;
        reef.visible = plankton.visible = !ar;
        room.fog=ar?null:haze;
        arStats.mesh.visible = true;
        profile.show(false);
        if (janiceModel) setTimeout(() => janiceModel.userData.janice?.greet(), 900);
        else void loadJanice();
        arControls.forEach(control => { control.mesh.visible = true; });
        draw(home, homeLabel());
        if (ar) requested.addEventListener('selectstart', arSelect);
        arOverlay.style.display = ar && requested.domOverlayState ? 'block' : 'none';
        requested.addEventListener('end', () => {
          profile.show(false);
          window.JaniceGuide.stop();
          U.hideBubble();
          hitSource?.cancel();
          hitSource = null;
          session = null;
          clearFx(); lastTime = 0;
          resetBoard3D();
          arOverlay.style.display = 'none';
          const backToMap = returning || U.screen === 'vrmap';
          returning = false; mode = '';
          // Back on the page: fix the canvas size and show the map right away (never wait on a busy board).
          setTimeout(() => {
            const cv = renderer.domElement; if (cv.parentNode !== document.body || document.body.firstElementChild !== cv) document.body.prepend(cv);   // keep the canvas under the page UI
            dispatchEvent(new Event('resize'));
            if (backToMap) { if (Pop.open) Pop.close(); U.showMap(); }
          }, 60);
          if (inQuestApp) U.say('Tap Play in VR or Play in AR to dive back in.', 4000);
        }, { once: true });
        // Keep a steady refresh rate on Quest (VRC.Quest.Performance.1) and spend fewer pixels at the edges.
        try { renderer.xr.setFoveation(1); } catch {}
        await renderer.xr.setSession(requested);
        try {
          const rates = requested.supportedFrameRates;
          if (rates && requested.updateTargetFrameRate) await requested.updateTargetFrameRate(rates.includes(72) ? 72 : Math.min(...rates));
        } catch {}
        if (session !== requested) return;
        if (U.screen === 'map') {
          if (Pop.open) Pop.close();
          U.startLevel(Math.min(Q.P.unlocked, Q.LEVELS));
        }
        if (ar && requested.requestHitTestSource) {
          requested.requestReferenceSpace('viewer')
            .then(space => requested.requestHitTestSource({ space })).then(source => {
              if (session === requested) hitSource = source;
              else source.cancel();
            }).catch(() => {});
        }
      } catch {
        if (requested && session === requested) await requested.end().catch(() => {});
        session = null;
        resetBoard3D();
        U.say(`Could not start immersive ${ar ? 'AR' : 'VR'}. Try again from the game screen.`, 3200);
        window.CameraAR_log?.('XR start failed: ' + sessionMode);
      } finally {
        opening = false; button.disabled = false;
      }
    });
  });
  // Meta's immersive Quest apps must open straight into VR: launching the app counts as the tap.
  if (inQuestApp && supported[0] && !session) setTimeout(() => vrButton.click(), 400);
};
})();
