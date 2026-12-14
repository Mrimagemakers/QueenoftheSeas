import asyncio, base64, os, sys, time
exec(open('/tmp/trailer/harness.py').read())
OUT='/tmp/trailer/frames'
SETUP_JS = r"""
window.__cam = (pos, target) => {
  const T = THREE, m = new T.Matrix4().lookAt(new T.Vector3(...pos), new T.Vector3(...target), new T.Vector3(0,1,0));
  const q = new T.Quaternion().setFromRotationMatrix(m);
  const d = xrDevice, o = window.__off || [0,0,0]; d.position.x = pos[0] + o[0]; d.position.y = pos[1] + o[1]; d.position.z = pos[2] + o[2];
  d.quaternion.x = q.x; d.quaternion.y = q.y; d.quaternion.z = q.z; d.quaternion.w = q.w;
};
window.__boardCenter = () => { const T = THREE, S = QOS.S, B = QOS.B, dk = S.zk(B.panel.position.z);
  return new T.Vector3(B.panel.position.x/dk, B.panel.position.y/dk, 0).applyMatrix4(S.scene.matrixWorld); };
window.__cellWorld = (r, c, lift) => { const T = THREE, S = QOS.S, B = QOS.B;
  const p = new T.Vector3(B.X(c), B.Y(r, c), 0).applyMatrix4(S.scene.matrixWorld);
  const n = new T.Vector3(0,0,1).transformDirection(S.scene.matrixWorld);
  return p.addScaledVector(n, lift || 0); };
window.__dressHand = () => { // simple dotted hand on the emulated joints (trailer only)
  const T = THREE, hand = QOS.S.renderer.xr.getHand(1); if (!hand || hand.userData.dressed) return;
  const mat = new T.MeshStandardMaterial({ color: 0xe9c3a1, roughness: 0.6, metalness: 0, emissive: 0x2a1408 });
  for (const [name, j] of Object.entries(hand.joints || {})) {
    const r = name.includes('tip') ? 0.0075 : name.includes('wrist') ? 0.02 : name.includes('metacarpal') ? 0.011 : 0.0095;
    const s = new T.Mesh(new T.SphereGeometry(r, 16, 12), mat); j.add(s);
  }
  hand.userData.dressed = Object.keys(hand.joints || {}).length;
};
window.__measureOffset = () => { const c = QOS.S.renderer.xr.getCamera(); c.updateMatrixWorld(true);
  const w = new THREE.Vector3().setFromMatrixPosition(c.matrixWorld); const p = xrDevice.position;
  window.__off = [p.x - w.x, p.y - w.y, p.z - w.z]; return window.__off; };
window.__bones = [];
window.__buildBones = () => { const T = THREE, h = QOS.S.renderer.xr.getHand(1), J = h.joints; if (window.__bones.length) return;
  const mat = new T.MeshStandardMaterial({ color: 0xd9a77f, roughness: 0.55, metalness: 0, emissive: 0x3a1d0e });
  const chains = [['wrist','thumb-metacarpal','thumb-phalanx-proximal','thumb-phalanx-distal','thumb-tip']];
  for (const f of ['index-finger','middle-finger','ring-finger','pinky-finger']) chains.push(['wrist', f+'-metacarpal', f+'-phalanx-proximal', f+'-phalanx-intermediate', f+'-phalanx-distal', f+'-tip']);
  const scene = h.parent;
  for (const ch of chains) for (let k = 0; k < ch.length - 1; k++) {
    const r = k === 0 ? 0.012 : 0.0095 - k*0.0006;
    const m = new T.Mesh(new T.CylinderGeometry(r, r, 1, 14), mat); scene.add(m); window.__bones.push([m, J[ch[k]], J[ch[k+1]]]);
  }
  const palm = new T.Mesh(new T.SphereGeometry(0.035, 20, 14), mat); palm.scale.set(1, 0.45, 1.15); scene.add(palm); window.__palm = palm;
};
window.__updateBones = () => { const T = THREE, a = new T.Vector3(), b = new T.Vector3(), up = new T.Vector3(0,1,0);
  for (const [m, j1, j2] of window.__bones) { j1.getWorldPosition(a); j2.getWorldPosition(b);
    const len = a.distanceTo(b); m.position.copy(a).lerp(b, 0.5); m.scale.set(1, Math.max(0.001, len), 1);
    m.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize()); }
  const J = QOS.S.renderer.xr.getHand(1).joints, w = J['wrist'].getWorldPosition(new T.Vector3()), mm = J['middle-finger-metacarpal'].getWorldPosition(new T.Vector3());
  window.__palm.position.copy(w).lerp(mm, 0.6); J['middle-finger-metacarpal'].getWorldQuaternion(window.__palm.quaternion);
};
window.__tipFollow = (target) => { // move the emulated right hand so its index fingertip lands on target
  const T = THREE, tip = QOS.S.renderer.xr.getHand(1).joints['index-finger-tip'];
  const cur = tip.getWorldPosition(new T.Vector3()); const d = new T.Vector3(...target).sub(cur);
  const p = xrDevice.hands.right.position; p.x += d.x; p.y += d.y; p.z += d.z;
};
"""
async def xr_scenes(b):
    Q = int(os.environ.get('QUICK','0'))
    ctx, pg, errs = await open_page(b, xr=True)
    await pg.goto('https://local.test/index.html', wait_until='domcontentloaded'); await pg.wait_for_timeout(6000)
    await pg.evaluate("QOS.Pop.open && QOS.Pop.close()")
    box = await pg.locator('#campaign-vr').bounding_box(); await pg.mouse.click(box['x']+box['width']/2, box['y']+box['height']/2)
    await pg.wait_for_timeout(3000); await pg.evaluate('window.__fakeOn()')
    await pg.evaluate('(() => {' + SETUP_JS + '; return true; })()')
    await pg.evaluate("QOS.mrDebug.cinematic(true); QOS.mrDebug.table(true); xrDevice.hands.left.position.y -= 5; xrDevice.hands.right.position.y -= 5;")
    for _ in range(20): await pg.evaluate('window.__step(33)')
    print('offset', await pg.evaluate("window.__measureOffset()"), flush=True)
    bc = await pg.evaluate("window.__boardCenter().toArray()")
    print('board center (table)', [round(v,2) for v in bc], flush=True)

    # S2: a new expedition pops up out of the floor; slow dolly in (225 frames)
    await pg.evaluate("QOS.U.startLevel(1)")
    s2 = """const c = window.__s2c || (window.__s2c = window.__boardCenter().toArray()); const k = i/224, e = k*k*(3-2*k);
      window.__cam([c[0] + 0.45 - 0.3*e, c[1] + 0.78 - 0.18*e, c[2] + 1.15 - 0.4*e], [c[0], c[1] - 0.04, c[2] - 0.05]);"""
    t = time.time(); await run_frames(pg, (Q or 225), s2, OUT + '/s2', 0); print('s2', round(time.time()-t), 's', flush=True)

    # S3: fingertip pokes and slides gems; three moves (270 frames)
    await pg.evaluate("window.__dressHand(); const p = xrDevice.hands.right.position; p.y += 5;")
    for _ in range(5): await pg.evaluate('window.__step(33)')
    await pg.evaluate("window.__dressHand(); window.__buildBones(); window.__updateBones()")
    s3 = """const c = window.__s2c; const j = i % 90;
      if (j === 0) { const m = QOS.B.findMove(); window.__mv = m ? [[m.a.r, m.a.c], [m.b.r, m.b.c]] : window.__mv; }
      const mv = window.__mv; if (!mv) return;
      const A = mv[0], Bc = mv[1], lerp = (a, b, t) => a.clone().lerp(b, Math.min(1, Math.max(0, t)));
      const above = (rc) => window.__cellWorld(rc[0], rc[1], 0.13), on = (rc) => window.__cellWorld(rc[0], rc[1], 0.01);
      const rest = window.__cellWorld(8, 8, 0.25).add(new THREE.Vector3(0.15, 0.05, 0.2));
      let tgt;
      if (j < 22) tgt = lerp(rest, above(A), j/21);
      else if (j < 32) tgt = lerp(above(A), on(A), (j-22)/9);
      else if (j < 46) tgt = lerp(on(A), on(Bc), (j-32)/13);
      else if (j < 56) tgt = lerp(on(Bc), above(Bc), (j-46)/9);
      else tgt = lerp(above(Bc), rest, (j-56)/33);
      window.__tipFollow(tgt.toArray()); window.__updateBones();
      const f = on(A).lerp(new THREE.Vector3(...c), 0.45); window.__camT = window.__camT ? window.__camT.lerp(f, 0.08) : f.clone();
      const t2 = window.__camT; window.__cam([t2.x + 0.1, t2.y + 0.5, t2.z + 0.55], t2.toArray());"""
    t = time.time(); await run_frames(pg, (Q or 270), s3, OUT + '/s3', 0); print('s3', round(time.time()-t), 's', 'moves', await pg.evaluate("document.getElementById('gMovesN').textContent"), flush=True)

    # S4: board stands up in the reef with Janice; slow orbit; matches made by the game's own input (240 frames)
    await pg.evaluate("xrDevice.hands.right.position.y -= 5; for (const [m] of window.__bones) m.visible = false; window.__palm.visible = false; QOS.mrDebug.table(false); QOS.U.startLevel(3)")
    for _ in range(30): await pg.evaluate('window.__step(33)')
    s4 = """const c = window.__s4c || (window.__s4c = window.__boardCenter().toArray()); const k = i/239, a = -0.32 + 0.5*k;
      window.__cam([c[0] + 0.45 + Math.sin(a)*1.35, c[1] + 0.05, c[2] + Math.cos(a)*1.35], [c[0] + 0.42, c[1] - 0.08, c[2]]);
      if (i % 70 === 15) { const B = QOS.B, m = B.findMove(); if (m && B.canPlay()) { B.down(B.cx(m.a.c), B.cy(m.a.r, m.a.c)); B.up(B.cx(m.a.c), B.cy(m.a.r, m.a.c)); B.down(B.cx(m.b.c), B.cy(m.b.r, m.b.c)); B.up(B.cx(m.b.c), B.cy(m.b.r, m.b.c)); } }"""
    t = time.time(); await run_frames(pg, (Q or 240), s4, OUT + '/s4', 0); print('s4', round(time.time()-t), 's', flush=True)
    print('xr errors', errs[:3], flush=True); await ctx.close()

async def shot_frames(pg, n, js, outdir):
    os.makedirs(outdir, exist_ok=True)
    for i in range(n):
        if js: await pg.evaluate("(i) => { " + js + " }", i)
        await pg.evaluate('window.__step(33.333)')
        await pg.screenshot(path=f'{outdir}/f{i:05d}.jpg', type='jpeg', quality=92)

async def flat_scenes(b):
    # S5: flat-screen game: expedition map then a board (180 frames)
    ctx, pg, errs = await open_page(b, xr=False)
    await pg.goto('https://local.test/index.html', wait_until='domcontentloaded'); await pg.wait_for_timeout(6000)
    await pg.evaluate("QOS.Pop.open && QOS.Pop.close(); QOS.U.showMap()"); await pg.wait_for_timeout(2500)
    await pg.evaluate('window.__fakeOn()')
    t = time.time()
    await shot_frames(pg, 75, "if (i % 3 === 0) window.scrollBy(0, 0);", OUT + '/s5a')
    await pg.evaluate("QOS.U.startLevel(12)")
    await shot_frames(pg, 105, """if (i === 40 || i === 85) { const B = QOS.B, m = B.findMove(); if (m && B.canPlay()) { B.down(B.cx(m.a.c), B.cy(m.a.r, m.a.c)); B.up(B.cx(m.a.c), B.cy(m.a.r, m.a.c)); B.down(B.cx(m.b.c), B.cy(m.b.r, m.b.c)); B.up(B.cx(m.b.c), B.cy(m.b.r, m.b.c)); } }""", OUT + '/s5b')
    print('s5', round(time.time()-t), 's errors', errs[:3], flush=True); await ctx.close()
    # S6: Treasure Dive (150 frames)
    ctx, pg, errs = await open_page(b, xr=False)
    await pg.goto('https://local.test/treasure-dive.html', wait_until='domcontentloaded'); await pg.wait_for_timeout(7000)
    await pg.add_style_tag(content="section{opacity:.0}")
    await pg.evaluate('window.__fakeOn()')
    t = time.time(); await shot_frames(pg, 150, "", OUT + '/s6'); print('s6', round(time.time()-t), 's errors', errs[:3], flush=True); await ctx.close()

async def main():
  which = sys.argv[1:] or ['xr', 'flat']
  async with async_playwright() as p:
    b = await p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    if 'xr' in which: await xr_scenes(b)
    if 'flat' in which: await flat_scenes(b)
    await b.close()
asyncio.run(main())
