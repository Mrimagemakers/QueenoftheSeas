/* Queen of the Seas — high-detail reef builds for the Queen's Realm (test link: ?next=1).
   Smooth organic shapes, noise-sculpted rock, ridged shells, lattice sea fans, ruffled kelp and
   candy-gloss physical materials with colour gradients. Same kinds, slots and colours as realm.js. */
(() => {
'use strict';
const Q = window.QOS, T = window.THREE, S = Q.S;
if (!Q || !T) return;

// ---------- helpers ----------
const C = (c) => new T.Color(c);
const shade = (c, l, s = 0) => C(c).offsetHSL(0, s, l);
const cache = new Map();
function gloss(color, o = {}) {
  const key = JSON.stringify([typeof color === 'number' ? color : color.getHex(), o]);
  if (cache.has(key) && !o.unique) return cache.get(key);
  const m = new T.MeshPhysicalMaterial({
    color, roughness: o.r ?? 0.38, metalness: o.m ?? 0.02, clearcoat: o.cc ?? 0.7, clearcoatRoughness: o.ccr ?? 0.12,
    sheen: o.sheen ?? 0, sheenColor: C(0xffffff), sheenRoughness: 0.4, emissive: o.e ?? 0x000000, emissiveIntensity: o.ei ?? 1,
    vertexColors: !!o.vc, side: o.side ?? T.FrontSide, transparent: !!o.map && !!o.alpha, alphaTest: o.alpha ? 0.45 : 0, map: o.map || null,
    iridescence: o.iri ?? 0, iridescenceIOR: 1.4, flatShading: false
  });
  if (!o.unique) cache.set(key, m);
  return m;
}
// value noise (deterministic)
const hash3 = (x, y, z, s) => { const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + s * 19.19) * 43758.5453; return h - Math.floor(h); };
const smooth = (t) => t * t * (3 - 2 * t);
function noise3(x, y, z, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = smooth(x - xi), yf = smooth(y - yi), zf = smooth(z - zi);
  const l = (a, b, t) => a + (b - a) * t;
  const v = (dx, dy, dz) => hash3(xi + dx, yi + dy, zi + dz, s);
  return l(l(l(v(0, 0, 0), v(1, 0, 0), xf), l(v(0, 1, 0), v(1, 1, 0), xf), yf), l(l(v(0, 0, 1), v(1, 0, 1), xf), l(v(0, 1, 1), v(1, 1, 1), xf), yf), zf);
}
const fbm = (x, y, z, s) => noise3(x, y, z, s) * 0.55 + noise3(x * 2.1, y * 2.1, z * 2.1, s + 3) * 0.3 + noise3(x * 4.3, y * 4.3, z * 4.3, s + 7) * 0.15;
function displace(geo, amp, freq, seed, fn) {
  geo = geo.index ? geo.toNonIndexed() : geo; geo.deleteAttribute('normal'); geo.deleteAttribute('uv'); geo = T.mergeVertices(geo);
  geo.computeVertexNormals();
  const p = geo.attributes.position, n = geo.attributes.normal, v = new T.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const d = (fn ? fn(v) : (fbm(v.x * freq, v.y * freq, v.z * freq, seed) - 0.5)) * amp;
    p.setXYZ(i, v.x + n.getX(i) * d, v.y + n.getY(i) * d, v.z + n.getZ(i) * d);
  }
  geo.computeVertexNormals(); return geo;
}
// vertical colour gradient baked into vertex colours
function gradient(geo, c0, c1, y0, y1, c2) {
  const p = geo.attributes.position, col = new Float32Array(p.count * 3), a = C(c0), b = C(c1), d = c2 != null ? C(c2) : null, t = new T.Color();
  for (let i = 0; i < p.count; i++) {
    const k = Math.min(1, Math.max(0, (p.getY(i) - y0) / (y1 - y0)));
    if (d && k > 0.75) t.copy(b).lerp(d, (k - 0.75) / 0.25); else t.copy(a).lerp(b, d ? k / 0.75 : k);
    col[i * 3] = t.r; col[i * 3 + 1] = t.g; col[i * 3 + 2] = t.b;
  }
  geo.setAttribute('color', new T.BufferAttribute(col, 3)); return geo;
}
// tapered tube along a curve
function taperTube(curve, r0, r1, seg = 20, radial = 8) {
  const geo = new T.TubeGeometry(curve, seg, 1, radial, false), p = geo.attributes.position, pts = curve.getSpacedPoints(seg), v = new T.Vector3();
  for (let i = 0; i <= seg; i++) {
    const r = r0 + (r1 - r0) * (i / seg), c = pts[i];
    for (let j = 0; j <= radial; j++) { const k = i * (radial + 1) + j; v.fromBufferAttribute(p, k).sub(c).multiplyScalar(r).add(c); p.setXYZ(k, v.x, v.y, v.z); }
  }
  geo.computeVertexNormals(); return geo;
}
const mergeAll = (geos) => T.mergeGeometries(geos.map(g => g.index ? g.toNonIndexed() : g));
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}
const halo = (color, size, op = 0.55) => { const s = new T.Sprite(new T.SpriteMaterial({ map: S.glowTex, color, blending: T.AdditiveBlending, transparent: true, depthWrite: false, opacity: op })); s.scale.setScalar(size); return s; };
const group = () => new T.Group();
const add = (g, geo, m, x = 0, y = 0, z = 0) => { const mesh = new T.Mesh(geo, m); mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; g.add(mesh); return mesh; };

// ---------- builders ----------
const HD = {};

HD.coral = (color, R) => {
  const g = group(), base = shade(color, -0.22, 0.05), tip = shade(color, 0.18, 0.1);
  // branching staghorn, one merged mesh with a dark-root to bright-tip gradient
  const geos = [];
  const branch = (from, dir, len, r, depth) => {
    const mid = from.clone().addScaledVector(dir, len * 0.5).add(new T.Vector3((R() - 0.5) * 0.08, 0, (R() - 0.5) * 0.08));
    const end = from.clone().addScaledVector(dir, len);
    geos.push(taperTube(new T.QuadraticBezierCurve3(from, mid, end), r, r * 0.72, 10, 8));
    if (depth <= 0) { const s = new T.SphereGeometry(r * 0.95, 10, 8); s.translate(end.x, end.y, end.z); geos.push(s); return; }
    const n = 2 + (R() < 0.45 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const d = dir.clone().applyAxisAngle(new T.Vector3(1, 0, 0), (R() - 0.5) * 1.1).applyAxisAngle(new T.Vector3(0, 0, 1), (R() - 0.5) * 1.1).applyAxisAngle(new T.Vector3(0, 1, 0), R() * 6.28);
      d.y = Math.abs(d.y) * 0.8 + 0.25; d.normalize();
      branch(end, d, len * (0.68 + R() * 0.15), r * 0.72, depth - 1);
    }
  };
  for (let i = 0; i < 3; i++) branch(new T.Vector3((R() - 0.5) * 0.55, 0, (R() - 0.5) * 0.55), new T.Vector3((R() - 0.5) * 0.4, 1, (R() - 0.5) * 0.4).normalize(), 0.34 + R() * 0.1, 0.065, 3);
  const merged = mergeAll(geos); gradient(merged, base, color, 0, 1.0, tip);
  add(g, merged, gloss(0xffffff, { vc: true, r: 0.45, cc: 0.5, sheen: 0.3 }));
  // brain coral dome with meandering grooves
  const dome = displace(new T.SphereGeometry(0.3, 64, 40, 0, 6.283, 0, Math.PI / 1.9), 0.035, 0, 0, (v) => {
    const s = Math.sin(v.x * 38 + Math.sin(v.z * 22) * 2.2) * Math.cos(v.z * 34 + Math.sin(v.x * 18) * 2.4);
    return Math.abs(s) - 0.5;
  });
  gradient(dome, shade(color, -0.25, -0.1), shade(color, 0.05, -0.15), 0, 0.3);
  const dm = add(g, dome, gloss(0xffffff, { vc: true, r: 0.55, cc: 0.35 }), 0.45 + R() * 0.2, -0.02, -0.25); dm.scale.y = 0.7;
  return g;
};

const fanTex = (() => { let t; return () => t || (t = canvasTex(512, 512, (g, w, h) => {
  g.clearRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineCap = 'round';
  const cx = w / 2, cy = h * 0.98;
  for (let i = 0; i <= 26; i++) { const a = Math.PI * (0.06 + 0.88 * i / 26); g.lineWidth = i % 2 ? 5 : 9; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx - Math.cos(a) * w * 0.52, cy - Math.sin(a) * h * 0.98); g.stroke(); }
  g.lineWidth = 4;
  for (let r = 40; r < h; r += 22) { g.beginPath(); for (let a = 0.06; a <= 0.94; a += 0.01) { const rr = r + Math.sin(a * 60 + r) * 4; const x = cx - Math.cos(Math.PI * a) * rr * 0.53, y = cy - Math.sin(Math.PI * a) * rr; a === 0.06 ? g.moveTo(x, y) : g.lineTo(x, y); } g.stroke(); }
})); })();
HD.fan = (color, R) => {
  const g = group(), m = gloss(shade(color, 0.05), { map: fanTex(), alpha: true, side: T.DoubleSide, r: 0.5, cc: 0.4, sheen: 0.5 });
  const stem = gloss(shade(color, -0.25), { r: 0.6 });
  for (let i = 0; i < 3; i++) {
    const f = group(); f.position.set((i - 1) * 0.48, 0, (R() - 0.5) * 0.45); f.rotation.y = (R() - 0.5) * 0.9; g.add(f);
    const h = 0.9 + R() * 0.4, geo = new T.PlaneGeometry(h * 1.1, h, 24, 16);
    const p = geo.attributes.position;
    for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k) + h / 2; p.setXYZ(k, x, y, Math.sin(x * 5 + y * 3) * 0.05 + (x * x) * 0.25); }
    geo.computeVertexNormals();
    const mesh = add(f, geo, m); mesh.castShadow = true;
    add(f, taperTube(new T.QuadraticBezierCurve3(new T.Vector3(0, -0.05, 0), new T.Vector3(0, 0.05, 0.02), new T.Vector3(0, 0.14, 0)), 0.04, 0.025, 6, 8), stem);
    f.userData.sway = R() * 6;
  }
  g.userData.tick = (t) => g.children.forEach(f => { f.rotation.z = Math.sin(t * 0.9 + f.userData.sway) * 0.07; f.rotation.x = Math.sin(t * 0.7 + f.userData.sway) * 0.04; });
  return g;
};

HD.kelp = (color, R) => {
  const g = group(), m = gloss(0xffffff, { vc: true, side: T.DoubleSide, r: 0.42, cc: 0.45, sheen: 0.4 }), bulb = gloss(shade(color, 0.1, 0.1), { r: 0.25, cc: 0.9 });
  const blades = [];
  for (let i = 0; i < 9; i++) {
    const h = 1.2 + R() * 0.9, geo = new T.PlaneGeometry(1, h, 6, 28); geo.translate(0, h / 2, 0);
    const p = geo.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k), y = p.getY(k), yn = y / h;
      const w = (0.06 + 0.09 * Math.sin(Math.min(1, yn * 1.2) * Math.PI)) * (1 + 0.25 * Math.sin(y * 18));          // ruffled edges
      const ruffle = Math.abs(x) > 0.3 ? Math.sin(y * 24 + x * 6) * 0.025 : 0;
      p.setXYZ(k, x * w * 2, y, ruffle + x * x * 0.05);
    }
    gradient(geo, shade(color, -0.25), color, 0, h, shade(color, 0.15, 0.1));
    geo.computeVertexNormals();
    const b = add(g, geo, m, (R() - 0.5) * 0.95, 0, (R() - 0.5) * 0.95); b.rotation.y = R() * 3.14;
    const bl = add(b, new T.SphereGeometry(0.035, 12, 10), bulb, 0, h * (0.35 + R() * 0.3), 0.02);
    b.userData = { ph: R() * 6, base: p.array.slice(), h }; blades.push(b);
  }
  g.userData.tick = (t) => blades.forEach(b => {
    const pos = b.geometry.attributes.position, base = b.userData.base;
    for (let i = 0; i < pos.count; i++) { const y = base[i * 3 + 1]; pos.array[i * 3] = base[i * 3] + Math.sin(t * 1.3 + b.userData.ph + y * 2.2) * 0.08 * y; pos.array[i * 3 + 2] = base[i * 3 + 2] + Math.cos(t * 1.1 + b.userData.ph + y * 1.7) * 0.04 * y; }
    pos.needsUpdate = true;
  });
  return g;
};

HD.anemone = (color, R) => {
  const g = group(), body = gloss(shade(color, -0.2, -0.1), { r: 0.5, cc: 0.5 }), tentM = gloss(0xffffff, { vc: true, r: 0.32, cc: 0.8, e: color, ei: 0.18, sheen: 0.4 });
  const tent = [];
  for (let i = 0; i < 4; i++) {
    const a = group(); a.position.set((R() - 0.5) * 0.95, 0, (R() - 0.5) * 0.95); g.add(a); a.scale.setScalar(0.75 + R() * 0.5);
    const prof = [[0.17, 0], [0.19, 0.03], [0.16, 0.1], [0.15, 0.16], [0.18, 0.2], [0.2, 0.21], [0, 0.22]].map(([x, y]) => new T.Vector2(x, y));
    add(a, new T.LatheGeometry(prof, 28), body);
    for (let k = 0; k < 28; k++) {
      const t = group(), ang = (k / 28) * 6.283, rr = 0.06 + (k % 2) * 0.07; t.position.set(Math.cos(ang) * rr, 0.21, Math.sin(ang) * rr); t.rotation.y = -ang; a.add(t);
      const len = 0.22 + R() * 0.1, out = 0.5 + (k % 2) * 0.4;
      const geo = taperTube(new T.QuadraticBezierCurve3(new T.Vector3(0, 0, 0), new T.Vector3(len * 0.35 * out, len * 0.6, 0), new T.Vector3(len * 0.8 * out, len * 0.9, 0)), 0.018, 0.008, 8, 6);
      const tipS = new T.SphereGeometry(0.014, 8, 6); tipS.translate(len * 0.8 * out, len * 0.9, 0);
      const mg = mergeAll([geo, tipS]); gradient(mg, shade(color, -0.1), color, 0, len * 0.9, shade(color, 0.3, 0.1));
      add(t, mg, tentM); t.userData.ph = R() * 6 + k; tent.push(t);
    }
  }
  g.userData.tick = (t) => tent.forEach(x => { x.rotation.z = Math.sin(t * 1.5 + x.userData.ph) * 0.18; });
  return g;
};

HD.clams = (color, R) => {
  const g = group(), shell = gloss(0xffffff, { vc: true, r: 0.3, cc: 1, ccr: 0.08, m: 0.05 }), inside = gloss(0xffd6e4, { r: 0.2, cc: 1, iri: 0.6 });
  const pearl = new T.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.08, metalness: 0.1, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.6, emissive: 0xbff6ff, emissiveIntensity: 0.25 });
  const shellGeo = (up) => {
    const geo = new T.SphereGeometry(0.27, 48, 14, 0, Math.PI * 2, up ? 0 : Math.PI / 2, Math.PI / 2), p = geo.attributes.position, v = new T.Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const a = Math.atan2(v.z, v.x), rim = 1 - Math.abs(v.y) / 0.27; const k = 1 + 0.07 * Math.abs(Math.sin(a * 7)) * (0.4 + rim); p.setXYZ(i, v.x * k, v.y * 0.5, v.z * k); }
    geo.computeVertexNormals(); gradient(geo, shade(color, -0.2), color, up ? 0 : -0.14, up ? 0.14 : 0, shade(color, 0.12)); return geo;
  };
  const lids = [];
  for (let i = 0; i < 3; i++) {
    const c = group(); c.position.set((i - 1) * 0.6, 0, (R() - 0.5) * 0.5); c.rotation.y = R() * 6; g.add(c); c.scale.setScalar(i === 1 ? 1.25 : 0.88);
    add(c, shellGeo(false), shell, 0, 0.14, 0);
    const lid = group(); lid.position.set(0, 0.14, -0.27); c.add(lid);
    add(lid, shellGeo(true), shell, 0, 0, 0.27);
    add(c, new T.CircleGeometry(0.25, 32).rotateX(-Math.PI / 2), inside, 0, 0.142, 0);
    const pl = add(c, new T.SphereGeometry(0.08, 24, 18), pearl, 0, 0.2, 0); pl.add(halo(0xbff6ff, 0.35, 0.35));
    lid.userData.ph = R() * 6; lids.push(lid);
  }
  g.userData.tick = (t) => lids.forEach(l => { l.rotation.x = -0.55 - 0.25 * (0.5 + 0.5 * Math.sin(t * 0.7 + l.userData.ph)); });
  return g;
};

HD.rocks = (color, R) => {
  const g = group(), seed = R() * 100, m = gloss(0xffffff, { vc: true, r: 0.82, cc: 0.15 }), moss = C(color).lerp(C(0x5f9e6a), 0.35);
  for (let i = 0; i < 6; i++) {
    const s = 0.2 + R() * 0.24, tall = 0.75 + R() * 1.6;
    let geo = new T.IcosahedronGeometry(s, 4); geo = displace(geo, s * 0.55, 3.2 / s * 0.3, seed + i);
    geo.scale(1, tall, 1);
    gradient(geo, shade(color, -0.2), color, -s * tall, s * tall * 0.6, moss);
    const r = add(g, geo, m, (R() - 0.5) * 1.15, s * tall * 0.55, (R() - 0.5) * 0.95); r.rotation.y = R() * 6;
  }
  // a few barnacles and tiny corals on top
  const bar = gloss(0xf0e6d8, { r: 0.6 });
  for (let i = 0; i < 8; i++) { const b = add(g, new T.ConeGeometry(0.03, 0.04, 10, 1, true), bar, (R() - 0.5) * 1.0, 0.05 + R() * 0.2, (R() - 0.5) * 0.8); b.rotation.x = Math.PI; }
  return g;
};

HD.arch = (color, R) => {
  const g = group(), seed = R() * 100;
  let geo = new T.TorusGeometry(0.68, 0.2, 24, 64, Math.PI); geo = displace(geo, 0.08, 4, seed);
  gradient(geo, shade(color, -0.2), color, 0, 0.9, shade(color, 0.1));
  add(g, geo, gloss(0xffffff, { vc: true, r: 0.78, cc: 0.2 }), 0, 0.02, 0);
  for (let i = 0; i < 6; i++) { const c = HD.coral([0xff8a9a, 0xffb84a, 0xb06cff][i % 3], R); c.scale.setScalar(0.26); const a = 0.35 + i * 0.5; c.position.set(Math.cos(a) * 0.68, 0.02 + Math.sin(a) * 0.68 + 0.14, (R() - 0.5) * 0.05); g.add(c); }
  return g;
};

HD.statue = (color, R) => {
  const g = group(), stone = gloss(0xe6dcc8, { r: 0.55, cc: 0.4 }), gold = gloss(color, { r: 0.22, m: 0.9, cc: 0.8 }), gem = gloss(0x9effff, { e: 0x6ff6ff, ei: 1.4, r: 0.1, cc: 1 });
  add(g, new T.CylinderGeometry(0.5, 0.56, 0.12, 48), stone, 0, 0.06, 0);
  add(g, new T.CylinderGeometry(0.42, 0.46, 0.14, 48), stone, 0, 0.19, 0);
  add(g, new T.TorusGeometry(0.44, 0.018, 8, 64).rotateX(Math.PI / 2), gold, 0, 0.26, 0);
  const robe = [[0.3, 0], [0.32, 0.1], [0.26, 0.4], [0.2, 0.62], [0.16, 0.78], [0.2, 0.86], [0.12, 0.92], [0.08, 0.96], [0, 0.98]].map(([x, y]) => new T.Vector2(x, y));
  add(g, new T.LatheGeometry(robe, 48), stone, 0, 0.26, 0);
  const head = add(g, new T.SphereGeometry(0.13, 32, 24), stone, 0, 1.33, 0); head.scale.set(0.95, 1.05, 0.95);
  let hair = new T.SphereGeometry(0.16, 40, 30, 0, Math.PI * 2, 0, Math.PI * 0.62); hair = displace(hair, 0.02, 12, 5);
  const hm = add(g, hair, gloss(0x3a2a20, { r: 0.7, sheen: 0.6 }), 0, 1.35, -0.035); hm.scale.set(1.05, 1.05, 1); hm.rotation.x = -0.35;
  add(g, new T.CylinderGeometry(0.15, 0.13, 0.07, 32, 1, true), gold, 0, 1.5, 0);
  for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283; const sp = add(g, new T.ConeGeometry(0.025, 0.12, 12), gold, Math.cos(a) * 0.14, 1.59, Math.sin(a) * 0.14); if (i % 2 === 0) add(g, new T.SphereGeometry(0.018, 10, 8), gem, Math.cos(a) * 0.145, 1.52, Math.sin(a) * 0.145); }
  const tr = group(); tr.position.set(0.36, 0.27, 0.05); g.add(tr);
  add(tr, new T.CylinderGeometry(0.016, 0.016, 1.3, 12), gold, 0, 0.65, 0);
  add(tr, new T.TorusGeometry(0.075, 0.012, 8, 24, Math.PI).rotateZ(Math.PI), gold, 0, 1.3, 0);
  for (let i = -1; i <= 1; i++) add(tr, new T.ConeGeometry(0.022, 0.16, 12), gold, i * 0.075, 1.34 + (i ? 0 : 0.03), 0);
  const orb = add(g, new T.SphereGeometry(0.065, 24, 18), gem, 0, 1.0, 0.24); orb.add(halo(0x6ff6ff, 0.5, 0.5));
  g.userData.tick = (t) => { orb.position.y = 1.0 + Math.sin(t * 1.6) * 0.03; gem.emissiveIntensity = 1.1 + Math.sin(t * 2.4) * 0.5; };
  return g;
};

HD.lanterns = (color, R) => {
  const g = group(), post = gloss(0x7a5a3a, { r: 0.55, cc: 0.5 }), brass = gloss(0xe8b84a, { r: 0.25, m: 0.9, cc: 0.7 });
  const lights = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * 6.283 + R(), x = Math.cos(a) * 0.52, z = Math.sin(a) * 0.52, h = 0.62 + R() * 0.18;
    add(g, taperTube(new T.CatmullRomCurve3([new T.Vector3(x, 0, z), new T.Vector3(x + 0.03, h * 0.5, z), new T.Vector3(x - 0.02, h, z), new T.Vector3(x + 0.05, h + 0.08, z)]), 0.035, 0.02, 14, 8), post);
    const lx = x + 0.05, ly = h + 0.18;
    const glass = new T.MeshPhysicalMaterial({ color, emissive: color, emissiveIntensity: 1.5, roughness: 0.08, clearcoat: 1, transparent: true, opacity: 0.92 });
    const l = add(g, new T.SphereGeometry(0.085, 24, 18), glass, lx, ly, z); l.castShadow = false;
    for (const yy of [-0.07, 0.07]) add(g, new T.TorusGeometry(0.06, 0.008, 8, 24).rotateX(Math.PI / 2), brass, lx, ly + yy, z);
    add(g, new T.ConeGeometry(0.05, 0.05, 16), brass, lx, ly + 0.11, z);
    l.add(halo(color, 0.6, 0.6)); l.userData.ph = R() * 6; lights.push(l);
  }
  g.userData.tick = (t) => lights.forEach(l => { l.material.emissiveIntensity = 1.3 + Math.sin(t * 2 + l.userData.ph) * 0.5; });
  return g;
};

HD.tower = (color, R) => {
  const g = group(), wall = gloss(color, { r: 0.45, cc: 0.6 }), trim = gloss(shade(color, -0.2), { r: 0.4, cc: 0.6 }), roof = gloss(0x2f8fb0, { r: 0.3, m: 0.3, cc: 0.9 }), win = gloss(0xfff1a0, { e: 0xffd060, ei: 1.6 });
  const prof = [[0.36, 0], [0.37, 0.06], [0.33, 0.1], [0.3, 0.7], [0.32, 0.74], [0.28, 0.78], [0.26, 1.3], [0.34, 1.34], [0.34, 1.4], [0, 1.4]].map(([x, y]) => new T.Vector2(x, y));
  add(g, new T.LatheGeometry(prof, 48), wall);
  for (const y of [0.35, 1.0]) add(g, new T.TorusGeometry(y < 0.5 ? 0.31 : 0.27, 0.018, 8, 48).rotateX(Math.PI / 2), trim, 0, y, 0);
  // spiral-shell roof
  let rg = new T.ConeGeometry(0.38, 0.7, 48, 16); const rp = rg.attributes.position, v = new T.Vector3();
  for (let i = 0; i < rp.count; i++) { v.fromBufferAttribute(rp, i); const a = Math.atan2(v.z, v.x), k = 1 + 0.06 * Math.sin(a * 2 + v.y * 22); rp.setXYZ(i, v.x * k, v.y, v.z * k); }
  rg.computeVertexNormals(); add(g, rg, roof, 0, 1.75, 0);
  for (let i = 0; i < 8; i++) { const a = (i % 4) * 1.571 + (i > 3 ? 0.785 : 0), r = i > 3 ? 0.27 : 0.31; const w = add(g, new T.CapsuleGeometry(0.035, 0.08, 4, 10), win, Math.sin(a) * r, 0.5 + (i > 3 ? 0.62 : 0), Math.cos(a) * r); w.scale.z = 0.4; w.rotation.y = a; }
  const beacon = add(g, new T.SphereGeometry(0.08, 24, 18), gloss(0xffffff, { e: 0x9effff, ei: 2, unique: true }), 0, 2.16, 0); beacon.add(halo(0x9effff, 0.9, 0.7));
  g.userData.tick = (t) => { beacon.material.emissiveIntensity = 1.4 + Math.sin(t * 3) * 0.8; };
  return g;
};

HD.palace = (color, R) => {
  const warm = C(color).getHSL({}).s > 0.5 && C(color).getHSL({}).h < 0.2;   // gold-ish colours read as metal, pastels as glaze
  const g = group(), wall = gloss(0xf6eedc, { r: 0.42, cc: 0.6 }), gold = gloss(color, warm ? { r: 0.2, m: 0.9, cc: 0.9 } : { r: 0.22, m: 0.15, cc: 1 }), win = gloss(0xbff6ff, { e: 0x7fe8ff, ei: 1.4 }), pearlM = gloss(0xffffff, { r: 0.1, cc: 1, iri: 0.8 });
  for (let i = 0; i < 3; i++) add(g, new T.CylinderGeometry(0.98 - i * 0.08, 1.02 - i * 0.08, 0.08, 64), wall, 0, 0.04 + i * 0.08, 0);
  add(g, new T.CylinderGeometry(0.5, 0.56, 0.85, 48), wall, 0, 0.66, 0);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; add(g, new T.CylinderGeometry(0.03, 0.035, 0.8, 16), wall, Math.cos(a) * 0.62, 0.64, Math.sin(a) * 0.62); add(g, new T.SphereGeometry(0.035, 12, 10), pearlM, Math.cos(a) * 0.62, 1.06, Math.sin(a) * 0.62); }
  add(g, new T.TorusGeometry(0.62, 0.03, 10, 64).rotateX(Math.PI / 2), gold, 0, 1.08, 0);
  const onion = (r, h) => new T.LatheGeometry([[0, 0], [r * 0.95, 0.02], [r, h * 0.25], [r * 0.8, h * 0.55], [r * 0.35, h * 0.8], [r * 0.08, h * 0.95], [0, h]].map(([x, y]) => new T.Vector2(x, y)), 48);
  add(g, onion(0.55, 0.9), gold, 0, 1.08, 0);
  add(g, new T.ConeGeometry(0.035, 0.35, 16), gold, 0, 2.12, 0);
  add(g, new T.SphereGeometry(0.06, 20, 16), pearlM, 0, 1.98, 0);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * 6.283 + 0.785, x = Math.cos(a) * 0.8, z = Math.sin(a) * 0.8;
    add(g, new T.CylinderGeometry(0.13, 0.15, 1.1, 32), wall, x, 0.67, z);
    add(g, new T.TorusGeometry(0.135, 0.015, 8, 32).rotateX(Math.PI / 2), gold, x, 1.0, z);
    add(g, onion(0.17, 0.4), gold, x, 1.22, z);
  }
  for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; const w = add(g, new T.CapsuleGeometry(0.04, 0.12, 4, 12), win, Math.sin(a) * 0.52, 0.72, Math.cos(a) * 0.52); w.scale.z = 0.4; w.rotation.y = a; }
  const gate = add(g, new T.CapsuleGeometry(0.11, 0.18, 4, 16), gloss(0x3a2a20, { r: 0.5 }), 0, 0.42, 0.55); gate.scale.z = 0.25;
  const h = halo(color, 2.8, 0.4); h.position.y = 1.3; g.add(h);
  g.userData.tick = (t) => { h.material.opacity = 0.32 + Math.sin(t * 1.2) * 0.1; };
  return g;
};

const sailTex = (() => { let t; return () => t || (t = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#e8dcc0'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 6; i++) { g.fillStyle = `rgba(120,90,50,${0.08 + i * 0.02})`; g.fillRect(0, i * 44, w, 3); }
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, 10 + Math.random() * 20, 6 + Math.random() * 14, Math.random() * 3, 0, 7); g.fill(); }
  g.beginPath(); g.moveTo(w, h); for (let x = w; x > 0; x -= 16) g.lineTo(x, h - 10 - Math.random() * 30); g.lineTo(0, h); g.fill();
})); })();
HD.wreck = (color, R) => {
  const g = group(), wood = gloss(0xffffff, { vc: true, r: 0.75, cc: 0.15 }), dark = gloss(0x3a2416, { r: 0.8 }), brass = gloss(0xffd24a, { r: 0.25, m: 0.9, cc: 0.8, e: 0x6a4a00, ei: 0.3 });
  // planked hull: stacked curved strakes
  for (let i = 0; i < 6; i++) {
    const y = 0.05 + i * 0.07, half = 0.2 + i * 0.045;
    const curve = new T.CatmullRomCurve3([new T.Vector3(-0.85, y + 0.08, 0), new T.Vector3(-0.5, y, half), new T.Vector3(0.4, y, half), new T.Vector3(0.8, y + 0.1, 0.02)]);
    const geo = taperTube(curve, 0.035, 0.03, 24, 6); geo.scale(1, 0.8, 1);
    gradient(geo, shade(color, -0.25), color, 0, 0.5);
    add(g, geo, wood); const m2 = add(g, geo.clone().scale(1, 1, -1), wood);
  }
  for (let i = 0; i < 7; i++) add(g, new T.TorusGeometry(0.28, 0.018, 6, 24, Math.PI).rotateZ(Math.PI), dark, -0.6 + i * 0.2, 0.36, 0);
  add(g, new T.BoxGeometry(1.4, 0.03, 0.55), dark, 0, 0.44, 0);
  const mast = add(g, new T.CylinderGeometry(0.03, 0.045, 1.3, 16), dark, 0.1, 1.05, 0); mast.rotation.z = 0.35;
  const sail = add(g, new T.PlaneGeometry(0.65, 0.55, 8, 8), gloss(0xffffff, { map: sailTex(), alpha: true, side: T.DoubleSide, r: 0.95, cc: 0 }), 0.33, 1.15, 0.03); sail.rotation.z = 0.35;
  const sp = sail.geometry.attributes.position; for (let i = 0; i < sp.count; i++) sp.setZ(i, Math.sin(sp.getX(i) * 5) * 0.04); sail.geometry.computeVertexNormals();
  // treasure chest, lid open, coins spilling
  const ch = group(); ch.position.set(-0.8, 0, 0.5); ch.rotation.y = 0.5; g.add(ch);
  add(ch, new T.BoxGeometry(0.26, 0.15, 0.17), gloss(0x8a5a2a, { r: 0.6, cc: 0.3 }), 0, 0.075, 0);
  const lid = add(ch, new T.CylinderGeometry(0.085, 0.085, 0.26, 20, 1, false, 0, Math.PI), gloss(0x8a5a2a, { r: 0.6, cc: 0.3 }), 0, 0.17, -0.06); lid.rotation.set(0, 0, Math.PI / 2); lid.rotation.x = -1.2;
  for (const x of [-0.1, 0.1]) add(ch, new T.BoxGeometry(0.02, 0.16, 0.18), brass, x, 0.08, 0);
  const coinG = new T.CylinderGeometry(0.025, 0.025, 0.006, 16);
  for (let i = 0; i < 22; i++) { const c = add(ch, coinG, brass, (R() - 0.5) * 0.3 + 0.05, 0.15 + R() * 0.03 - (i > 10 ? 0.14 : 0), (R() - 0.2) * 0.25); c.rotation.set(R() * 1.5, R() * 3, R() * 1.5); }
  const gh = halo(0xffd24a, 0.7, 0.35); gh.position.set(-0.8, 0.2, 0.5); g.add(gh);
  g.rotation.z = 0.1;
  return g;
};

Q.realmHD = HD;
})();
