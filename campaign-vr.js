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
  const reefTexture = new T.TextureLoader().load('assets/bg_coral_crown_bay.webp');
  reefTexture.colorSpace = T.SRGBColorSpace;
  const reef = new T.Mesh(new T.SphereGeometry(18, 32, 16),
    new T.MeshBasicMaterial({ map: reefTexture, side: T.BackSide, color: 0x557580, toneMapped: false }));
  room.add(reef);
  room.add(new T.HemisphereLight(0xd8f5ff, 0x4e5a69, 2.2));
  const janiceLight = new T.DirectionalLight(0xffebd2, 2.0);
  janiceLight.position.set(1.5, 4, 3);
  room.add(janiceLight);

  const station = new T.Group();
  room.add(station);
  // Invisible hit surface. The live 3D board (gems, frame, pop-ups) is drawn on top of it at room scale.
  const board = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ visible: false }));
  station.add(board);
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
      new T.MeshBasicMaterial({ map: texture, toneMapped: false }));
    station.add(mesh);
    return { mesh, canvas, texture, context: canvas.getContext('2d') };
  };
  const hud = makePanel(2.25, 0.20, 1024, 96);
  const home = makePanel(0.9, 0.22, 512, 128);
  const draw = ({ canvas, context: g, texture }, title, subtitle) => {
    const { width, height } = canvas;
    g.fillStyle = '#102e3d'; g.fillRect(0, 0, width, height);
    g.strokeStyle = '#d6b976'; g.lineWidth = 6; g.strokeRect(4, 4, width - 8, height - 8);
    g.fillStyle = '#ffefc9'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 42px sans-serif';
    g.fillText(title, width / 2, subtitle ? height * 0.35 : height / 2, width - 36);
    if (subtitle) {
      g.font = '28px sans-serif';
      g.fillText(subtitle, width / 2, height * 0.75, width - 36);
    }
    texture.needsUpdate = true;
  };

  const arControls = [
    ['Trident', 'btTrident', 'cTrident'], ['Amulet', 'btAmulet', 'cAmulet'],
    ['Tools', 'btTools'], ['Pearl Shop', 'btShop', 'cChest'],
    ['Help', 'bHelp'], ['Pause', 'bPause'], ['Sound', 'bSound'], ['Reposition'],
    ['Bigger board', null, null, 'bigger'], ['Smaller board', null, null, 'smaller']
  ].map(([label, id, count, act]) => ({
    label, id, count, act, ...makePanel(0.49, 0.19, 384, 128), previous: ''
  }));
  const arStats = makePanel(2.07, 0.14, 1024, 72);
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
  let hudText = '', statsText = '', mode = '', hitSource = null;
  const surface = new T.Vector3(), surfaceUp = new T.Vector3();
  let hasSurface = false, placeOnSurface = false;
  const isAR = () => mode === 'immersive-ar';
  const requestHome = async () => {
    if (!session || returning) return;
    returning = true;
    draw(home, 'Returning home…');
    try { await session.end(); }
    catch { returning = false; draw(home, '‹ Back to Home'); }
  };

  const vrTargets = [home.mesh, board, janiceLabel.mesh, janiceLog.mesh, tipPanel.mesh];
  const guideTargets = [];
  const arTargets = [...vrTargets, ...arControls.map(control => control.mesh)];
  async function loadJanice() {
    if (janiceModel || janiceLoading) return;
    janiceLoading = true;
    try {
      const model = await window.loadJaniceModel(0.79);
      janiceModel = model;
      janiceModel.position.set(0, -0.005, 0.025);
      janiceGuide.add(model);
      portrait.visible = false;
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
      [...(isAR() ? arTargets : vrTargets), ...guideTargets, ...(portrait.visible ? [portrait] : [])];
    ray.intersectObjects(candidates, false, intersections);
    return intersections[0];
  }
  function selectHit(hit) {
    if (!hit) return;
    if (hit.object === home.mesh) { requestHome(); return; }
    if (hit.object === profile.mesh) { profile.select(hit.uv); return; }
    if (hit.object !== board) {
      if (Pop.open) return;
      if (hit.object === tipPanel.mesh) { U.guideTip(); return; }
      if (hit.object === janiceLog.mesh) { byId('badge').click(); return; }
      if (hit.object === portrait || hit.object === janiceLabel.mesh || hit.object.userData.janiceGuide) {
        profile.show(!profile.open);
        return;
      }
      const control = arControls.find(item => item.mesh === hit.object);
      if (control?.id) byId(control.id).click();
      else if (control?.act === 'bigger') setZoom(zoom + 0.15);
      else if (control?.act === 'smaller') setZoom(zoom - 0.15);
      else if (control) { placeOnSurface = hasSurface; placed = false; }
      return;
    }
    const { x, y } = boardPoint(hit);
    if (Pop.open) Pop.pointerDown(x, y);
    else if (B.canPlay() && B.cellAt(x, y)) { B.down(x, y); B.up(x, y); }
  }
  function arSelect(event) {
    if (!placed || returning || !session) return;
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
    station.add(outline);
    controllers.push({ controller, beam, outline });
    controller.addEventListener('connected', e => { beam.visible = e.data.targetRayMode === 'tracked-pointer'; });
    controller.addEventListener('disconnected', () => { beam.visible = false; outline.visible = false; });
    controller.addEventListener('selectstart', () => {
      if (placed && !returning && session && !isAR()) selectHit(aim(controller));
    });
  }

  Q.renderCampaignVR = frame => {
    if (!frame || !session) {
      if (mapPending && (!B.busy || B.over)) {
        mapPending = false;
        Pop.close();
        U.showMap();
      }
      return false;
    }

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
    hud.mesh.position.set(0, height / 2 + 0.12, 0.01);
    home.mesh.position.set(0, -height / 2 - (isAR() ? 0.80 : 0.14), 0.01);
    janiceGuide.position.set(Math.max(0.79, boardWidth / 2 + 0.36), -height * 0.20, 0.045);
    janiceLabel.mesh.position.set(0, -0.10, 0.02);
    tipPanel.mesh.visible = !profile.open;
    drawTip(U.guideCaption || '');
    if (isAR()) {
      arStats.mesh.position.set(0, height / 2 + 0.31, 0.01);
      const stats = `Pearls ${byId('sPearls').textContent}   ·   Stars ${byId('sStars').textContent}   ·   ${byId('sRank').textContent}`;
      if (stats !== statsText) { draw(arStats, stats); statsText = stats; }
      arControls.forEach((control, i) => {
        control.mesh.position.set((i % 4 - 1.5) * 0.52, -height / 2 - 0.13 - Math.floor(i / 4) * 0.21, 0.01);
        let label = control.label;
        if (control.count) label += ' ' + byId(control.count).textContent;
        if (control.id === 'bSound') label += Snd.on ? ' On' : ' Off';
        if ((control.id === 'btTrident' && B.armed === 'trident') || (control.id === 'btAmulet' && B.armed === 'amulet')) label = '✓ ' + label;
        const subtitle = control.act ? `${Math.round(zoom * 100)}%` : control.id ? '' : (hasSurface ? 'Place above surface' : 'Center in front');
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
    boardMatrix.multiplyMatrices(station.matrixWorld, liftMatrix.multiply(scaleMatrix.makeScale(k, k, k)))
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
    const alpha = renderer.getClearAlpha(), autoClear = renderer.autoClear;
    if (isAR()) renderer.setClearAlpha(0);
    try {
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
        requested = await xr.requestSession(sessionMode, ar ? { optionalFeatures: ['hit-test'] } : undefined);
        session = requested; mode = sessionMode; placed = false; returning = false;
        hasSurface = false; placeOnSurface = false;
        reef.visible = !ar;
        arStats.mesh.visible = ar;
        profile.show(false);
        void loadJanice();
        arControls.forEach(control => { control.mesh.visible = ar; });
        draw(home, '‹ Back to Home');
        if (ar) requested.addEventListener('selectstart', arSelect);
        requested.addEventListener('end', () => {
          profile.show(false);
          window.JaniceGuide.stop();
          U.hideBubble();
          hitSource?.cancel();
          hitSource = null;
          session = null;
          resetBoard3D();
          if (returning) mapPending = true;
        }, { once: true });
        await renderer.xr.setSession(requested);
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
      } finally {
        opening = false; button.disabled = false;
      }
    });
  });
};
})();
