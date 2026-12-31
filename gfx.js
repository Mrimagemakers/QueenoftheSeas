/* Queen of the Seas — premium graphics layer (test link: ?next=1).
   Quality presets with auto-detect, animated caustics, volumetric light shafts, drifting plankton,
   richer match sparkles, a cinematic grade pass, adaptive resolution, and VR / Realm upgrades.
   Everything here is additive: without this file the game renders exactly as before. */
(() => {
'use strict';
const Q = window.QOS, TH = window.THREE, S = Q.S;
if (!Q || !TH || !S) return;

// ---------- quality presets ----------
const P = {
  performance: { label: 'Performance', dpr: 1,    minDpr: 0.75, shadows: false, map: 0,    bloom: false, grade: false, caustics: 0.7, rays: 2, plankton: 50,  sparkle: 0.5, adaptive: true },
  balanced:    { label: 'Balanced',    dpr: 1.5,  minDpr: 1,    shadows: false, map: 0,    bloom: true,  grade: true,  caustics: 1,   rays: 4, plankton: 120, sparkle: 1,   adaptive: true },
  high:        { label: 'High',        dpr: 2,    minDpr: 1,    shadows: true,  map: 2048, bloom: true,  grade: true,  caustics: 1,   rays: 6, plankton: 240, sparkle: 1,   adaptive: true },
  ultra:       { label: 'Ultra',       dpr: 2,    minDpr: 1.25, shadows: true,  map: 4096, bloom: true,  grade: true,  caustics: 1.2, rays: 8, plankton: 380, sparkle: 1.4, adaptive: true },
  cinematic:   { label: 'Cinematic',   dpr: 2.5,  minDpr: 2.5,  shadows: true,  map: 4096, bloom: true,  grade: true,  caustics: 1.3, rays: 9, plankton: 460, sparkle: 1.6, adaptive: false }
};
const ORDER = ['performance', 'balanced', 'high', 'ultra', 'cinematic'];
const ua = navigator.userAgent;
function detect() {
  if (/Quest 2|Quest;/.test(ua)) return 'performance';
  if (/OculusBrowser|Quest/.test(ua)) return 'balanced';
  const coarse = matchMedia('(pointer: coarse)').matches, cores = navigator.hardwareConcurrency || 4;
  if (coarse) return (cores >= 8 && (devicePixelRatio || 1) >= 2.5) ? 'balanced' : 'performance';
  return cores >= 12 ? 'ultra' : 'high';
}
const fromUrl = (location.search.match(/[?&]gfx=(\w+)/) || [])[1];
let saved = null; try { saved = localStorage.getItem('qos.gfx'); } catch {}
let tier = P[fromUrl] ? fromUrl : (P[saved] ? saved : detect());
const G = Q.gfx = { tier, P, auto: detect() };
const cfg = () => P[G.tier];

// ---------- shared shader bits ----------
const CAUSTIC_GLSL = `
float qosCaustic(vec2 p, float t){
  vec2 i = p; float c = 1.0, inten = .005;
  for (int n = 0; n < 4; n++) {
    float tt = t * (1.0 - (3.5 / float(n + 1)));
    i = p + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x));
    c += 1.0 / max(length(vec2(p.x / (sin(i.x + tt) / inten), p.y / (cos(i.y + tt) / inten))), 1e-3);
  }
  c /= 4.0; c = 1.17 - pow(clamp(c, 0.0, 4.0), 1.4);
  return clamp(pow(abs(c), 8.0), 0.0, 1.0);
}`;

function causticMaterial(opacity, tint = new TH.Color(0x9ff4ff)) {
  return new TH.ShaderMaterial({
    uniforms: { time: { value: 0 }, op: { value: opacity }, tint: { value: tint }, scale: { value: new TH.Vector2(6, 4) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: CAUSTIC_GLSL + `
      uniform float time, op; uniform vec3 tint; uniform vec2 scale; varying vec2 vUv;
      void main(){
        vec2 p = mod(vUv * scale * 6.2832, 6.2832) - 250.0;
        float c = qosCaustic(p, time * .5 + 23.0);
        float fade = smoothstep(0., .35, vUv.y) * (0.55 + 0.45 * vUv.y);      // stronger near the light
        gl_FragColor = vec4(clamp(tint * c * op * fade, 0.0, 1.0), 1.0);
      }`,
    transparent: true, depthWrite: false, blending: TH.AdditiveBlending, toneMapped: false
  });
}

function rayMaterial(opacity) {
  return new TH.ShaderMaterial({
    uniforms: { time: { value: 0 }, op: { value: opacity }, seed: { value: Math.random() * 10 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `uniform float time, op, seed; varying vec2 vUv;
      void main(){
        float edge = smoothstep(0., .5, vUv.x) * (1. - smoothstep(.5, 1., vUv.x));
        float len = pow(clamp(vUv.y, 0., 1.), 1.6);                                  // bright at the surface, fading down
        float flicker = .65 + .35 * sin(time * .7 + seed * 3.1) * sin(time * .37 + seed);
        float streak = .75 + .25 * sin(vUv.x * 18. + time * .4 + seed * 5.);
        gl_FragColor = vec4(clamp(vec3(.72, .95, 1.) * edge * edge * len * flicker * streak * op, 0., 1.), 1.);
      }`,
    transparent: true, depthWrite: false, blending: TH.AdditiveBlending, side: TH.DoubleSide, toneMapped: false
  });
}

function planktonMaterial(px, opacity) {
  return new TH.ShaderMaterial({
    uniforms: { time: { value: 0 }, px: { value: px }, op: { value: opacity } },
    vertexShader: `attribute float seed; uniform float time, px; varying float vA;
      void main(){
        vec3 p = position;
        p.x += sin(time * .23 + seed * 6.28) * 14.0 * (0.5 + seed);
        p.y += cos(time * .17 + seed * 4.0) * 10.0;
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = px * (0.5 + seed);
        vA = .35 + .65 * (.5 + .5 * sin(time * (1. + seed) + seed * 20.));
      }`,
    fragmentShader: `uniform float op; varying float vA;
      void main(){ vec2 d = gl_PointCoord - .5; float r = dot(d, d) * 4.; if (r > 1.) discard;
        gl_FragColor = vec4(vec3(.8, 1., .95) * (1. - r) * vA * op, 1.); }`,
    transparent: true, depthWrite: false, blending: TH.AdditiveBlending, toneMapped: false
  });
}

// ---------- cinematic grade pass (flat screen only) ----------
class GradePass {
  constructor() {
    this.enabled = true; this.needsSwap = true; this.clear = false; this.renderToScreen = false;
    this.u = { tDiffuse: { value: null }, time: { value: 0 }, vig: { value: 0.28 }, res: { value: new TH.Vector2(1, 1) } };
    this.mat = new TH.ShaderMaterial({
      uniforms: this.u,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `uniform sampler2D tDiffuse; uniform float vig, time; uniform vec2 res; varying vec2 vUv;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        void main(){
          vec4 c = texture2D(tDiffuse, vUv);
          vec3 col = c.rgb;
          float l = dot(col, vec3(.2126, .7152, .0722));
          col += (vec3(.02, .05, .07) * (1. - smoothstep(0., .4, l))) + (vec3(.05, .03, -.01) * smoothstep(.45, 1., l));  // teal shadows, warm highlights
          col = mix(vec3(l), col, 1.1);                                                                                      // gentle vibrance
          col = col * (1.0 + .18 * (col - .18) / (col + .5));                                                                // soft contrast around mid-grey
          vec2 q = vUv - .5; q.x *= res.x / res.y;
          col *= 1. - vig * smoothstep(.35, 1.05, length(q));                                                                // soft vignette
          col += (hash(vUv * res + time) - .5) * .012;                                                                       // fine grain, kills banding
          gl_FragColor = vec4(col, c.a);
        }`,
      depthTest: false, depthWrite: false
    });
    this.quad = new TH.Mesh(new TH.PlaneGeometry(2, 2), this.mat);
    this.cam = new TH.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  setSize(w, h) { this.u.res.value.set(w, h); }
  dispose() { this.mat.dispose(); this.quad.geometry.dispose(); }
  render(renderer, writeBuffer, readBuffer) {
    this.u.tDiffuse.value = readBuffer.texture; this.u.time.value = (performance.now() % 100000) / 1000;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    renderer.render(this.quad, this.cam);
  }
}

// ---------- flat-screen stage layers ----------
const L = { built: false };
function buildFlat() {
  const c = cfg();
  // caustics: one additive sheet just in front of the backdrop
  L.caustic = new TH.Mesh(new TH.PlaneGeometry(1, 1), causticMaterial(0.13 * c.caustics));
  L.caustic.position.z = -880; L.caustic.renderOrder = -9; L.caustic.frustumCulled = false; S.scene.add(L.caustic);
  // light shafts from the surface
  L.rays = [];
  for (let i = 0; i < c.rays; i++) {
    const m = new TH.Mesh(new TH.PlaneGeometry(1, 1), rayMaterial(0.07 + Math.random() * 0.06));
    m.position.z = -860 + i * 6; m.renderOrder = -8; m.frustumCulled = false; m.userData = { u: (i + 0.5) / c.rays + (Math.random() - 0.5) * 0.08, w: 0.05 + Math.random() * 0.07, tilt: -0.22 - Math.random() * 0.12, ph: Math.random() * 6 };
    S.scene.add(m); L.rays.push(m);
  }
  // plankton motes, layered in depth so they parallax
  const n = c.plankton, pos = new Float32Array(n * 3), seed = new Float32Array(n);
  for (let i = 0; i < n; i++) { pos[i * 3 + 2] = -820 + Math.random() * 760; seed[i] = Math.random(); }
  const g = new TH.BufferGeometry(); g.setAttribute('position', new TH.BufferAttribute(pos, 3)); g.setAttribute('seed', new TH.BufferAttribute(seed, 1));
  L.plankton = new TH.Points(g, planktonMaterial(3.0 * S.dpr, 0.45)); L.plankton.frustumCulled = false; L.plankton.renderOrder = -6; S.scene.add(L.plankton);
  L.pSeeds = Array.from({ length: n }, () => ({ x: Math.random(), y: Math.random(), sp: 0.004 + Math.random() * 0.012 }));
  L.built = true; layFlat();
}
function layFlat() {
  if (!L.built || !S.W) return;
  const k = (z) => (S.D - z) / S.D;
  L.caustic.scale.set(S.W * k(-880) * 1.05, S.H * k(-880) * 1.05, 1);
  L.caustic.material.uniforms.scale.value.set(S.W / 520, S.H / 520);
  for (const r of L.rays) {
    const kk = k(r.position.z), d = r.userData;
    r.scale.set(S.W * kk * d.w, S.H * kk * 1.25, 1);
    r.position.x = (d.u - 0.5) * S.W * kk; r.position.y = S.H * kk * 0.12; r.rotation.z = d.tilt;
  }
}
function tickFlat(dt) {
  if (!L.built) return;
  const t = S.time / 1000;
  L.caustic.material.uniforms.time.value = t;
  for (const r of L.rays) { r.material.uniforms.time.value = t; r.rotation.z = r.userData.tilt + Math.sin(t * 0.15 + r.userData.ph) * 0.025; }
  L.plankton.material.uniforms.time.value = t;
  const pos = L.plankton.geometry.attributes.position.array;
  L.pSeeds.forEach((s, i) => {
    s.y += s.sp * dt / 1000; if (s.y > 1.08) { s.y = -0.08; s.x = Math.random(); }
    const z = pos[i * 3 + 2], kk = (S.D - z) / S.D;
    pos[i * 3] = (s.x - 0.5) * S.W * kk; pos[i * 3 + 1] = (s.y - 0.5) * S.H * kk;
  });
  L.plankton.geometry.attributes.position.needsUpdate = true;
  const inVR = S.renderer.xr?.isPresenting;
  L.caustic.visible = !inVR; L.plankton.visible = !inVR; for (const r of L.rays) r.visible = !inVR;
}

// ---------- adaptive resolution ----------
const AR = { acc: 0, n: 0, last: performance.now(), cool: 0 };
function adapt() {
  const now = performance.now(), dt = now - AR.last; AR.last = now;
  const c = cfg(); if (!c.adaptive || S.renderer.xr?.isPresenting || document.hidden || dt > 250) return;
  AR.acc += dt; AR.n++;
  if (AR.acc < 1500) return;
  const avg = AR.acc / AR.n; AR.acc = 0; AR.n = 0;
  if (AR.cool > now) return;
  let d = S.dpr;
  if (avg > 24 && d > c.minDpr) d = Math.max(c.minDpr, d - 0.25);
  else if (avg < 13 && d < c.dpr) d = Math.min(c.dpr, d + 0.25);
  if (d !== S.dpr) { setDpr(d); AR.cool = now + 3000; }
  G.frameMs = avg;
}
function setDpr(d) {
  S.dpr = d; S.renderer.setPixelRatio(d); S.composer?.setPixelRatio(d);
  if (S.W) S.resize(S.W, S.H);
}

// ---------- apply a preset ----------
function apply() {
  const c = cfg(), r = S.renderer;
  setDpr(Math.min(c.dpr, Math.max(1, devicePixelRatio || 1) * (c.dpr > 2 ? 1.25 : 1)));
  r.shadowMap.enabled = c.shadows; r.shadowMap.type = TH.PCFSoftShadowMap;
  S.key.castShadow = c.shadows;
  if (c.shadows) { S.key.shadow.mapSize.set(c.map, c.map); S.key.shadow.map?.dispose(); S.key.shadow.map = null; S.key.shadow.radius = 4; }
  if (S.bloom) S.bloom.enabled = c.bloom;
  if (G.grade) G.grade.enabled = c.grade;
  r.toneMappingExposure = 1.0;
  if (L.built) { for (const o of [L.caustic, L.plankton, ...L.rays]) { S.scene.remove(o); o.geometry.dispose(); o.material.dispose(); } L.built = false; }
  buildFlat();
  syncChip();
}
G.set = (name) => { if (!P[name]) return; G.tier = name; try { localStorage.setItem('qos.gfx', name); } catch {} apply(); };

// ---------- hook into the stage ----------
const init0 = S.init;
S.init = (canvas) => {
  init0(canvas);
  S.softShadows = cfg().shadows;                                   // pieces cast shadows onto the board on High and up
  if (S.composer) {
    G.grade = new GradePass();
    S.composer.insertPass(G.grade, S.composer.passes.length - 1);   // before OutputPass: grade in linear light
  }
  S.key.shadow.bias = -0.0004; S.key.shadow.normalBias = 0.6;
  apply();
};
const resize0 = S.resize;
S.resize = (W, H) => { resize0(W, H); layFlat(); };
const tick0 = S.tick;
S.tick = (dt) => { tick0(dt); tickFlat(dt); adapt(); };

// richer match feedback: extra sparkles and a soft colour bloom wherever pieces shatter
const shards0 = S.shards;
S.shards = (x, y, z, t, cs, n, clock) => {
  const out = shards0(x, y, z, t, cs, n, clock);
  const k = cfg().sparkle, col = Q.HEX?.[t] ?? 0xffffff;
  try {
    S.glow(x, y, z + 6, cs * 1.6 * k, col, 520, { from: 0.2, to: 1.5, opacity: 0.55, clock });
    const m = Math.round(3 * k);
    for (let i = 0; i < m; i++) {
      const a = Math.random() * 6.283, d = cs * (0.25 + Math.random() * 0.45);
      S.spark(x + Math.cos(a) * d, y + Math.sin(a) * d, z + 10, cs * (0.35 + Math.random() * 0.3), 420 + Math.random() * 260, clock);
    }
  } catch {}
  return out;
};

// ---------- VR reef room ----------
function upgradeRoom(room, reef) {
  const c = cfg(), vrRays = Math.min(c.rays, 5), group = new TH.Group(); room.add(group);
  const t0 = performance.now(), now = () => (performance.now() - t0) / 1000;
  // light shafts: tall soft planes falling from the surface, always turned toward the player
  for (let i = 0; i < vrRays; i++) {
    const m = new TH.Mesh(new TH.PlaneGeometry(1.2 + Math.random() * 0.8, 14), rayMaterial(0.26));
    const a = -1.2 + i * (2.4 / Math.max(1, vrRays - 1)) + (Math.random() - 0.5) * 0.3, r = 5 + Math.random() * 3;
    m.position.set(Math.sin(a) * r, 4.5, -Math.cos(a) * r); m.rotation.z = 0.18 + Math.random() * 0.1;
    m.onBeforeRender = (rd, sc, cam) => { m.material.uniforms.time.value = now(); m.quaternion.copy(cam.quaternion); m.rotateZ(0.2); };
    group.add(m);
  }
  // plankton: a cloud around the player (metres)
  const n = Math.round(c.plankton * 0.6), pos = new Float32Array(n * 3), seed = new Float32Array(n);
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r = 0.8 + Math.random() * 6; pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = -1 + Math.random() * 4; pos[i * 3 + 2] = Math.sin(a) * r; seed[i] = Math.random(); }
  const g = new TH.BufferGeometry(); g.setAttribute('position', new TH.BufferAttribute(pos, 3)); g.setAttribute('seed', new TH.BufferAttribute(seed, 1));
  const pm = planktonMaterial(5, 0.5);
  pm.vertexShader = pm.vertexShader.replace('* 14.0 *', '* 0.08 *').replace('* 10.0;', '* 0.06;').replace('gl_PointSize = px * (0.5 + seed);', 'gl_PointSize = px * (0.5 + seed) * (2.0 / max(0.5, -mv.z));');
  const pts = new TH.Points(g, pm); pts.frustumCulled = false; pts.onBeforeRender = () => { pm.uniforms.time.value = now(); };
  group.add(pts);
  // caustics rippling across the seabed below the player
  const floor = new TH.Mesh(new TH.CircleGeometry(9, 48), causticMaterial(0.3 * c.caustics));
  floor.material.uniforms.scale.value.set(3, 3);
  floor.material.fragmentShader = floor.material.fragmentShader.replace('float fade = smoothstep(0., .35, vUv.y) * (0.55 + 0.45 * vUv.y);', 'float fade = 1.0 - smoothstep(.25, .5, length(vUv - .5));');
  floor.rotation.x = -Math.PI / 2; floor.position.y = -1.15; floor.renderOrder = 1;
  floor.onBeforeRender = () => { floor.material.uniforms.time.value = now(); };
  group.add(floor);
  G.room = group;
}
(Q.gfxQ || []).forEach(([kind, ...a]) => { if (kind === 'room') upgradeRoom(...a); });
Q.gfxQ = { push: ([kind, ...a]) => { if (kind === 'room') upgradeRoom(...a); } };

// ---------- Queen's Realm ----------
Q.gfxEnv = (root, { floor, radius }) => {
  const c = cfg(), U = { time: { value: 0 } };
  floor.material.onBeforeCompile = (sh) => {
    sh.uniforms.cTime = U.time;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWpos;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWpos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float cTime; varying vec3 vWpos;\n' + CAUSTIC_GLSL)
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
        float cs = qosCaustic(mod(vWpos.xz * 2.2, 6.2832) - 250.0, cTime * .5 + 11.0);
        gl_FragColor.rgb += vec3(.55, .95, 1.) * cs * ${(0.32 * c.caustics).toFixed(3)};`);
  };
  floor.material.needsUpdate = true;
  floor.receiveShadow = true;
  root.traverse(o => { if (o.isDirectionalLight && c.shadows && o.position.y > 4) { o.castShadow = true; o.shadow.mapSize.set(1024, 1024); Object.assign(o.shadow.camera, { left: -radius, right: radius, top: radius, bottom: -radius }); } });
  const t0 = performance.now();
  floor.onBeforeRender = () => { U.time.value = (performance.now() - t0) / 1000; };
  // anything built on the reef casts a soft shadow on the sand
  root.userData.castAll = () => root.traverse(o => { if (o.isMesh && o !== floor) o.castShadow = c.shadows; });
  setTimeout(() => root.userData.castAll(), 0);
};

// ---------- graphics chip (map screen) ----------
let chip;
function syncChip() {
  if (!chip) {
    chip = document.createElement('button'); chip.type = 'button'; chip.id = 'gfxChip';
    chip.title = 'Graphics quality';
    chip.style.cssText = 'position:fixed;right:10px;bottom:calc(env(safe-area-inset-bottom,0px) + 10px);z-index:30;padding:7px 14px;border:3px solid #fff;border-radius:999px;background:linear-gradient(180deg,#d68bff,#9b3cf0 55%,#6c1fc4);color:#fff;font:700 13px Fredoka,Nunito,sans-serif;text-shadow:0 1px 0 #4a1290;box-shadow:0 4px 0 #4a1290,0 8px 14px #2a0a5566;cursor:pointer';
    chip.addEventListener('click', () => { const i = ORDER.indexOf(G.tier); G.set(ORDER[(i + 1) % ORDER.length]); });
    document.body.append(chip);
    const vis = () => { chip.style.display = document.body.classList.contains('onmap') && !document.getElementById('realm') ? '' : 'none'; };
    setInterval(vis, 800);
    new MutationObserver(vis).observe(document.body, { attributes: true, attributeFilter: ['class'] }); vis();
  }
  chip.textContent = '✨ Graphics: ' + cfg().label + (G.tier === G.auto ? ' (auto)' : '');
}
})();
