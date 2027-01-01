/* Dr. Janice Miller in 3D: the rigged model (assets/janice-v2.glb, rigged with Meshy) with her moves,
   an animation controller, and a head that turns to look at the player.

   loadJaniceModel(height, { mode }) returns a Group. Its userData.janice is the controller:
     greet() big wave · wave() · cheer() · talk() · react(pose) · setMode('stand' | 'swim')
   JaniceAnim.update(camera) must be called once per rendered frame by the page that shows her.
   JaniceAnim.react(pose) sends a reaction to every Janice on the page.
   Falls back to the static model (assets/janice-v2-static.glb) if the rigged one can't load. */
(() => {
'use strict';
const T = window.THREE;
const here = document.currentScript.src;
const riggedUrl = new URL('assets/janice-v2.glb', here).href;
const staticUrl = new URL('assets/janice-v2-static.glb', here).href;

const IDLES = ['idle1', 'sway'];          // Meshy's basic 'idle' turns her away, so it's not used for resting
const ONE_SHOT = { greet: 'wavebig', wave: 'wave', talk: 'talk', cheer: ['cheer', 'jump'] };
let pendingRigged, pendingStatic;

// Keep moves in place: Meshy's swim travels forward and some moves step sideways.
function inPlace(clip) {
  // Meshy bakes a position and a scale key on every bone. Blending two clips then stretches and swells
  // her limbs (the "morphing"), so bones keep their rest length and size: only rotations animate,
  // plus the hips' position.
  if (window.QOS?.gfx) clip.tracks = clip.tracks.filter(t => /\.quaternion$/.test(t.name) || /Hips\.position$/.test(t.name));   // test link until Meta approves
  for (const track of clip.tracks) {
    if (!/Hips\.position$/.test(track.name)) continue;
    const v = track.values, n = v.length / 3;
    let mx = 0, mz = 0;
    for (let i = 0; i < n; i++) { mx += v[i * 3]; mz += v[i * 3 + 2]; }
    mx /= n; mz /= n;
    const flat = clip.name === 'swim' || clip.name === 'swimidle';
    for (let i = 0; i < n; i++) {
      v[i * 3] = flat ? mx : v[i * 3] - mx;     // centre the hips over the spot she stands on
      v[i * 3 + 2] = flat ? mz : v[i * 3 + 2] - mz;
    }
  }
  return clip;
}

function loadRigged() {
  if (!pendingRigged) {
    pendingRigged = new T.GLTFLoader().loadAsync(riggedUrl)
      .then(gltf => ({ scene: gltf.scene, clips: gltf.animations.map(inPlace) }))
      .catch(error => { pendingRigged = null; throw error; });
  }
  return pendingRigged;
}
function loadStatic() {
  if (!pendingStatic) {
    pendingStatic = new T.GLTFLoader().loadAsync(staticUrl).then(g => g.scene)
      .catch(error => { pendingStatic = null; throw error; });
  }
  return pendingStatic;
}

function fit(model, height) {
  model.updateMatrixWorld(true);
  const bounds = new T.Box3().setFromObject(model, true);
  const size = bounds.getSize(new T.Vector3());
  const center = bounds.getCenter(new T.Vector3());
  const scale = height / size.y;
  model.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);
  model.scale.multiplyScalar(scale);
  const root = new T.Group();
  root.add(model);
  return root;
}

const all = new Set();
const v1 = new T.Vector3(), v2 = new T.Vector3(), q1 = new T.Quaternion(), q3 = new T.Quaternion(),
  qTurn = new T.Quaternion(), qWorld = new T.Quaternion(), m1 = new T.Matrix4(),
  axisUp = new T.Vector3(), axisRight = new T.Vector3();

class Janice {
  constructor(root, model, clips, mode) {
    this.root = root; this.model = model;
    this.mixer = new T.AnimationMixer(model);
    this.actions = {};
    for (const clip of clips) this.actions[clip.name] = this.mixer.clipAction(clip);
    this.head = model.getObjectByName('Head');
    this.neck = model.getObjectByName('neck');
    this.yaw = 0; this.pitch = 0;
    // three.js only rewrites a bone when its animated value changes, so keep each frame's clean pose
    // and turn from that (otherwise the head turn would build up whenever the animation holds still).
    this.animated = new Map(); this.written = new Map();
    for (const b of [this.neck, this.head]) if (b) { this.animated.set(b, b.quaternion.clone()); this.written.set(b, new T.Quaternion(NaN, 0, 0, 0)); }
    if (window.QOS?.gfx) this.addCrown();                                   // the Queen's crown (graphics test link)
    this.mode = mode || 'stand';
    this.current = null; this.oneShot = false; this.idleTimer = 0; this.time = Math.random() * 10;
    this.mixer.addEventListener('finished', () => { this.oneShot = false; this.rest(0.45); });
    this.rest(0);
  }
  addCrown() {
    if (!this.head) return;
    const root = this.root; root.updateMatrixWorld(true);
    const box = new T.Box3().setFromObject(this.model, true), h = box.max.y - box.min.y;
    const hp = this.head.getWorldPosition(new T.Vector3());
    const gold = new T.MeshPhysicalMaterial({ color: 0xffc93a, metalness: 0.95, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08, emissive: 0x6a4200, emissiveIntensity: 0.25 });
    const gemM = (c) => new T.MeshPhysicalMaterial({ color: c, emissive: c, emissiveIntensity: 0.6, roughness: 0.05, clearcoat: 1, iridescence: 0.4 });
    const crown = new T.Group(), r = h * 0.05, bh = h * 0.028;
    // band with a scalloped top edge
    const band = new T.CylinderGeometry(r, r * 0.92, bh, 48, 4, true), p = band.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > 0) { const a = Math.atan2(p.getZ(i), p.getX(i)); p.setY(i, y + bh * 0.35 * Math.max(0, Math.cos(a * 7))); } }
    band.computeVertexNormals();
    const bm = new T.Mesh(band, gold); bm.material.side = T.DoubleSide; crown.add(bm);
    const rim = new T.Mesh(new T.TorusGeometry(r * 0.98, bh * 0.12, 8, 48), gold); rim.rotation.x = Math.PI / 2; rim.position.y = -bh * 0.45; crown.add(rim);
    // seven points, tall one at the front, each tipped with a pearl; gems around the band
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + Math.PI / 2, tall = i === 0 ? 1.7 : 1;
      const sp = new T.Mesh(new T.ConeGeometry(bh * 0.22, bh * 0.9 * tall, 12), gold); sp.position.set(Math.cos(a) * r, bh * (0.5 + 0.45 * tall), Math.sin(a) * r); crown.add(sp);
      const pearl = new T.Mesh(new T.SphereGeometry(bh * 0.14 * (i === 0 ? 1.4 : 1), 14, 10), gemM(0xfff6ee)); pearl.position.set(Math.cos(a) * r, bh * (0.5 + 0.9 * tall), Math.sin(a) * r); crown.add(pearl);
      const gem = new T.Mesh(new T.SphereGeometry(bh * 0.16, 14, 10), gemM([0x2fd8ff, 0xff4f8e, 0x9a1cf0, 0x16d877][i % 4])); gem.scale.z = 0.5;
      gem.position.set(Math.cos(a) * r * 1.02, 0, Math.sin(a) * r * 1.02); gem.lookAt(gem.position.clone().multiplyScalar(2)); crown.add(gem);
    }
    const glow = new T.Sprite(new T.SpriteMaterial({ map: window.QOS?.S?.glowTex || null, color: 0xffe08a, blending: T.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.35 }));
    glow.scale.setScalar(r * 4); glow.position.y = bh; crown.add(glow);
    // sit it on top of her hair, tilted slightly back, then ride along with the head bone
    crown.position.set(hp.x, box.max.y - bh * 0.6, hp.z - h * 0.005);
    crown.rotation.x = -0.12;
    root.add(crown); crown.updateMatrixWorld(true);
    this.head.attach(crown);
    crown.traverse(o => { if (o.isMesh) o.castShadow = true; });
    this.crown = crown;
  }
  fadeTo(name, fade, once) {
    const next = this.actions[name];
    if (!next) return false;
    next.reset();
    next.setLoop(once ? T.LoopOnce : T.LoopRepeat, once ? 1 : Infinity);
    next.clampWhenFinished = !!once;
    next.enabled = true;
    next.setEffectiveWeight(1);
    if (this.current && this.current !== next) next.crossFadeFrom(this.current, fade, false);
    next.play();
    this.current = next;
    return true;
  }
  rest(fade = 0.5) {
    const name = this.mode === 'swim' ? 'swimidle' : IDLES[Math.floor(Math.random() * IDLES.length)];
    this.fadeTo(name, fade, false);
    this.idleTimer = 6 + Math.random() * 6;
  }
  play(kind) {
    const next = !!window.QOS?.gfx;                                 // steadier animation on the test link
    if (next && this.mode === 'swim' && kind !== 'talk') return;    // stay in her swim pose; no upright moves mid-swim
    let name = ONE_SHOT[kind] || kind;
    if (next && kind === 'cheer') name = 'cheer';
    if (Array.isArray(name)) name = name[Math.floor(Math.random() * name.length)];
    if (this.fadeTo(name, next ? 0.45 : 0.3, true)) this.oneShot = true;
  }
  greet() { this.play('greet'); }
  wave() { this.play('wave'); }
  cheer() { this.play('cheer'); }
  talk() { this.play('talk'); }
  setMode(mode) { this.mode = mode; if (!this.oneShot) this.rest(0.6); }
  react(pose) {
    if (pose === 'cheer' || pose === 'win' || pose === 'chest') { if (!this.oneShot || pose !== 'cheer') this.cheer(); }   // let a cheer finish
    else if (pose === 'point' || pose === 'talk') this.talk();
    else if (pose === 'wave' || pose === 'hello') this.wave();
    else if (pose === 'greet') this.greet();
    else if (pose === 'jump') this.play('jump');   // a three-star finish
    else if (pose === 'worried' && !this.oneShot) this.fadeTo('sway', 0.5, false);
  }
  update(dt, camera) {
    this.time += dt;
    this.mixer.update(dt);
    if (!this.oneShot && (this.idleTimer -= dt) <= 0) this.rest(0.8);
    if (this.mode === 'swim') this.model.position.y = this.baseY + Math.sin(this.time * 1.3) * 0.035 * this.root.scale.y;
    if (camera && this.head) this.lookAt(camera, dt);
  }
  // Turn the head (and a little of the neck) toward the player, within natural limits.
  lookAt(camera, dt) {
    camera.getWorldPosition(v2);
    this.head.getWorldPosition(v1);
    this.root.getWorldQuaternion(q1);
    const local = v2.sub(v1).applyQuaternion(q3.copy(q1).invert());
    const flat = Math.hypot(local.x, local.z);
    const yaw = Math.max(-1.0, Math.min(1.0, Math.atan2(local.x, local.z)));
    const pitch = Math.max(-0.45, Math.min(0.35, -Math.atan2(local.y, flat)));
    const facing = local.z > -0.2 * flat;                         // don't twist round to look behind her
    const k = 1 - Math.pow(0.02, dt);
    this.yaw += ((facing ? yaw : 0) - this.yaw) * k;
    this.pitch += ((facing ? pitch : 0) - this.pitch) * k;
    for (const [bone] of this.animated) {
      if (bone.quaternion.equals(this.written.get(bone))) bone.quaternion.copy(this.animated.get(bone));   // mixer left it
      else this.animated.get(bone).copy(bone.quaternion);                                                   // fresh pose
    }
    for (const [bone, share] of [[this.neck, 0.35], [this.head, 0.65]]) {
      if (!bone) continue;
      // Express Janice's own up and right axes in the bone's frame (works through the armature's scale
      // and axis flip), then turn the bone about them on top of its animated pose.
      bone.updateWorldMatrix(true, false);
      const inv = m1.copy(bone.matrixWorld).invert();
      const flip = bone.matrixWorld.determinant() < 0 ? -1 : 1;
      const up = axisUp.set(0, 1, 0).applyQuaternion(q1).transformDirection(inv);
      const right = axisRight.set(1, 0, 0).applyQuaternion(q1).transformDirection(inv);
      bone.quaternion.multiply(qTurn.setFromAxisAngle(up, flip * this.yaw * share))
        .multiply(qWorld.setFromAxisAngle(right, flip * this.pitch * share));
      this.written.get(bone).copy(bone.quaternion);
      bone.updateMatrixWorld(true);
    }
  }
  dispose() { all.delete(this); this.mixer.stopAllAction(); }
}

window.loadJaniceModel = async (height, options = {}) => {
  try {
    const { scene, clips } = await loadRigged();
    const model = T.SkeletonUtils.clone(scene);
    model.traverse(node => { if (node.isSkinnedMesh) node.frustumCulled = false; });
    const root = fit(model, height);
    const janice = new Janice(root, model, clips, options.mode);
    janice.baseY = model.position.y + (options.mode === 'swim' ? 0.12 * height : 0);
    if (options.mode === 'swim') model.position.y = janice.baseY;
    root.userData.janice = janice;
    all.add(janice);
    return root;
  } catch (error) {
    console.warn('Rigged Janice unavailable, using the static model', error);
    return fit((await loadStatic()).clone(true), height);
  }
};
// A static copy for exporting (AR Quick Look): the rigged model is exported in its bind pose.
window.loadJaniceStatic = async height => fit((await loadStatic()).clone(true), height);

let last = 0;
window.JaniceAnim = {
  update(camera) {
    const now = performance.now();
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    for (const j of all) if (j.root.parent) j.update(dt, camera);
  },
  react(pose) { for (const j of all) if (j.root.parent) j.react(pose); },
  get count() { return all.size; }
};
})();
