/* Queen of the Seas: the Queen's Realm.
   Every expedition earns Reef Points. Spend them to build the parts of a coral reef territory; when every
   build is done the territory is claimed for the Queen's seas and the next one opens. Built in 3D:
   on screen it is its own view (drawn with the game's renderer); in VR a miniature of the current
   territory stands beside the board.

   Q.Realm.open() / close()          the flat-screen builder
   Q.Realm.award(points)             add Reef Points (from board wins)
   Q.Realm.buildNext()               build the cheapest affordable piece (VR diorama tap)
   Q.Realm.diorama()                 a Group showing the current territory, kept up to date
   Q.Realm.environment(opts)         seabed, sky, light rays and bubbles for cut scenes
   Q.side                            the active full-screen 3D view, if any (game.js renders it) */
(() => {
'use strict';
const Q = window.QOS, T = window.THREE, S = Q.S, Snd = Q.Snd;
const $ = (id) => document.getElementById(id);
const P = () => Q.P;

// ---------- territories ----------
const TERRITORIES = [
  { name: 'Coral Crown Bay', bg: 'bg_coral_crown_bay', sand: 0xd9c08c, fog: 0x0a5a74, glow: 0x6ff6ff,
    items: [['brain', 'Brain Coral Garden', 'coral', 0xff7a8a], ['fans', 'Sea Fan Grove', 'fan', 0xb06cff], ['kelp', 'Kelp Forest', 'kelp', 0x4fae5a],
            ['anem', 'Anemone Beds', 'anemone', 0xff9e3d], ['clams', 'Giant Pearl Clams', 'clams', 0xf0e6d8], ['throne', "Queen's Coral Throne", 'statue', 0xe8b84a]] },
  { name: 'Seahorse Meadows', bg: 'bg_seahorse_meadows', sand: 0xcfb57a, fog: 0x2c6e5a, glow: 0xb6ff9e,
    items: [['grass', 'Seagrass Meadow', 'kelp', 0x8acb4f], ['rocks', 'Reef Rocks', 'rocks', 0x7e8a8f], ['coral2', 'Golden Coral', 'coral', 0xffc94a],
            ['lamps', 'Pearl Lanterns', 'lanterns', 0xbff6ff], ['arch', 'Coral Arch', 'arch', 0xb48a6a], ['tower', 'Seahorse Watchtower', 'tower', 0xe9d8a6]] },
  { name: 'Sunken Observatory', bg: 'bg_sunken_observatory', sand: 0xbfae86, fog: 0x1d4a6a, glow: 0x9ecbff,
    items: [['cols', 'Ancient Columns', 'rocks', 0xcfc6b0], ['fans2', 'Violet Sea Fans', 'fan', 0x9a6cff], ['anem2', 'Glowing Anemones', 'anemone', 0x5fffe0],
            ['wreck', 'Explorer Shipwreck', 'wreck', 0x8a5a36], ['lamps2', 'Star Lanterns', 'lanterns', 0xffe9a6], ['dome', 'Star Dome', 'palace', 0x9ecbff]] },
  { name: 'Jellyfish Cathedral', bg: 'bg_jellyfish_cathedral', sand: 0x9e8fb0, fog: 0x2a1d5a, glow: 0xff9ef0,
    items: [['coral3', 'Pink Lace Coral', 'coral', 0xff8ad8], ['kelp3', 'Glow Kelp', 'kelp', 0x5fe0c0], ['clams3', 'Moon Clams', 'clams', 0xe0d8ff],
            ['arch3', 'Cathedral Arch', 'arch', 0x8a7ab0], ['lamps3', 'Jelly Lanterns', 'lanterns', 0xff9ef0], ['spire', 'Crystal Spire', 'tower', 0xd8b8ff]] },
  { name: 'Turtle Shoals', bg: 'bg_seahorse_meadows', sand: 0xe0c896, fog: 0x0f6a6a, glow: 0x9effe0,
    items: [['rocks5', 'Turtle Rocks', 'rocks', 0x8f9a7e], ['fans5', 'Orange Sea Fans', 'fan', 0xff8a3d], ['coral5', 'Staghorn Coral', 'coral', 0xf2d0a0],
            ['anem5', 'Clownfish Anemones', 'anemone', 0xff6a8a], ['statue5', 'Great Turtle Statue', 'statue', 0x7fd0b0], ['tower5', 'Lighthouse of the Shoals', 'tower', 0xfff1c4]] },
  { name: 'Frozen Blue Frontier', bg: 'bg_frozen_blue_frontier', sand: 0xd8e6f0, fog: 0x2a5a8a, glow: 0xcfefff,
    items: [['ice', 'Ice Rocks', 'rocks', 0xcfe8ff], ['kelp6', 'Frost Kelp', 'kelp', 0x7fc0d0], ['clams6', 'Snow Pearl Clams', 'clams', 0xffffff],
            ['coral6', 'Ice Coral', 'coral', 0x9fe0ff], ['arch6', 'Glacier Arch', 'arch', 0xbfe0ff], ['palace6', 'Frost Palace', 'palace', 0xdff4ff]] },
  { name: 'Midnight Trench', bg: 'bg_midnight_trench', sand: 0x5a5f72, fog: 0x0a1030, glow: 0x7f9eff,
    items: [['anem7', 'Glow Anemones', 'anemone', 0x5f9eff], ['lamps7', 'Lantern Path', 'lanterns', 0x9effff], ['wreck7', 'Lost Galleon', 'wreck', 0x5a3a26],
            ['coral7', 'Deep Coral', 'coral', 0xff5a7a], ['rocks7', 'Basalt Spires', 'rocks', 0x3a3f50], ['tower7', 'Abyss Beacon', 'tower', 0x7f9eff]] },
  { name: 'Crown of the Abyss', bg: 'bg_crown_of_the_abyss', sand: 0xb09a6a, fog: 0x1a1a3a, glow: 0xffd24a,
    items: [['coral8', 'Royal Coral', 'coral', 0xffb84a], ['fans8', 'Crown Fans', 'fan', 0xffd24a], ['clams8', 'Treasure Clams', 'clams', 0xffe9a6],
            ['statue8', 'Statue of the Queen', 'statue', 0xffd24a], ['lamps8', 'Royal Lanterns', 'lanterns', 0xffe9a6], ['palace8', "Queen's Palace", 'palace', 0xffd24a]] }
];
const BASE_COST = [100, 150, 210, 280, 360, 480];
const SLOTS = [[-1.55, -0.45], [1.6, -0.35], [-0.95, 1.05], [1.0, 1.1], [0.05, -1.55], [0, 0.1]];

function territory(i) {
  const t = TERRITORIES[i % TERRITORIES.length];
  const lap = Math.floor(i / TERRITORIES.length);
  const name = lap ? `${t.name} ${['II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'][Math.min(lap - 1, 8)]}` : t.name;
  const k = 1 + 0.4 * i;
  return { ...t, name, index: i, items: t.items.map(([id, label, kind, color], j) => ({ id: `${i}:${id}`, label, kind, color, cost: Math.round(BASE_COST[j] * k / 10) * 10, slot: SLOTS[j], crown: j === 5 })) };
}
Q.territory = territory;

// ---------- procedural builds ----------
const mat = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: o.r ?? 0.6, metalness: o.m ?? 0.05, emissive: o.e ?? 0x000000, emissiveIntensity: o.ei ?? 1, side: o.side ?? T.FrontSide, flatShading: !!o.flat });
const rnd = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const hash = (s) => { let h = 7; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) % 2147483647; return h || 1; };

const BUILD = {
  coral(color, R) {
    const g = new T.Group(), m = mat(color, { r: 0.75 }), tip = mat(new T.Color(color).offsetHSL(0, 0, 0.15), { r: 0.6 });
    const branch = (parent, len, rad, depth) => {
      const c = new T.Mesh(new T.CylinderGeometry(rad * 0.7, rad, len, 7), m); c.position.y = len / 2; parent.add(c);
      const end = new T.Group(); end.position.y = len; parent.add(end);
      if (depth <= 0) { const s = new T.Mesh(new T.SphereGeometry(rad * 1.25, 8, 6), tip); end.add(s); return; }
      const n = 2 + Math.floor(R() * 2);
      for (let i = 0; i < n; i++) { const p = new T.Group(); p.rotation.set((R() - 0.5) * 1.3, R() * 6.28, (R() - 0.5) * 1.3); end.add(p); branch(p, len * (0.65 + R() * 0.2), rad * 0.7, depth - 1); }
    };
    for (let i = 0; i < 3; i++) { const b = new T.Group(); b.position.set((R() - 0.5) * 0.5, 0, (R() - 0.5) * 0.5); b.rotation.set((R() - 0.5) * 0.5, R() * 6, (R() - 0.5) * 0.5); g.add(b); branch(b, 0.32 + R() * 0.12, 0.06, 2); }
    return g;
  },
  fan(color, R) {
    const g = new T.Group(), m = mat(color, { side: T.DoubleSide, r: 0.8 });
    for (let i = 0; i < 3; i++) {
      const f = new T.Group(); f.position.set((i - 1) * 0.42, 0, (R() - 0.5) * 0.4); f.rotation.y = (R() - 0.5) * 0.8; g.add(f);
      const h = 0.75 + R() * 0.35;
      const disc = new T.Mesh(new T.CircleGeometry(h * 0.55, 20, 0, Math.PI), m); disc.position.y = 0.12; disc.scale.y = 1.3; f.add(disc);
      for (let k = 0; k < 6; k++) { const rib = new T.Mesh(new T.CylinderGeometry(0.012, 0.02, h * 0.7, 4), mat(new T.Color(color).offsetHSL(0, 0, -0.15))); const a = (k / 5 - 0.5) * 2.4; rib.position.set(Math.sin(a) * h * 0.3, 0.12 + Math.cos(a) * h * 0.33, 0.005); rib.rotation.z = -a; f.add(rib); }
      f.userData.sway = R() * 6;
    }
    g.userData.tick = (t) => g.children.forEach(f => { f.rotation.z = Math.sin(t * 0.9 + f.userData.sway) * 0.07; });
    return g;
  },
  kelp(color, R) {
    const g = new T.Group(), m = mat(color, { side: T.DoubleSide, r: 0.7 });
    const blades = [];
    for (let i = 0; i < 7; i++) {
      const h = 1.1 + R() * 0.8, geo = new T.PlaneGeometry(0.12, h, 1, 10); geo.translate(0, h / 2, 0);
      const b = new T.Mesh(geo, m); b.position.set((R() - 0.5) * 0.9, 0, (R() - 0.5) * 0.9); b.rotation.y = R() * 3; g.add(b);
      b.userData = { ph: R() * 6, base: geo.attributes.position.array.slice() }; blades.push(b);
    }
    g.userData.tick = (t) => blades.forEach(b => {
      const pos = b.geometry.attributes.position, base = b.userData.base;
      for (let i = 0; i < pos.count; i++) { const y = base[i * 3 + 1]; pos.array[i * 3] = base[i * 3] + Math.sin(t * 1.3 + b.userData.ph + y * 2.2) * 0.08 * y; }
      pos.needsUpdate = true;
    });
    return g;
  },
  anemone(color, R) {
    const g = new T.Group(), m = mat(color, { e: color, ei: 0.25 }), base = mat(new T.Color(color).offsetHSL(0, -0.2, -0.25));
    const tent = [];
    for (let i = 0; i < 4; i++) {
      const a = new T.Group(); a.position.set((R() - 0.5) * 0.9, 0, (R() - 0.5) * 0.9); g.add(a);
      const s = 0.7 + R() * 0.5; a.scale.setScalar(s);
      const b = new T.Mesh(new T.CylinderGeometry(0.16, 0.2, 0.18, 12), base); b.position.y = 0.09; a.add(b);
      for (let k = 0; k < 16; k++) {
        const t = new T.Group(); const ang = (k / 16) * 6.28; t.position.set(Math.cos(ang) * 0.11, 0.18, Math.sin(ang) * 0.11); t.rotation.set(Math.sin(ang) * 0.5, 0, -Math.cos(ang) * 0.5); a.add(t);
        const c = new T.Mesh(new T.CylinderGeometry(0.012, 0.022, 0.26, 5), m); c.position.y = 0.13; t.add(c);
        const tip = new T.Mesh(new T.SphereGeometry(0.022, 6, 5), m); tip.position.y = 0.26; t.add(tip); t.userData.ph = R() * 6 + k; tent.push(t);
      }
    }
    g.userData.tick = (t) => tent.forEach(x => { x.rotation.y = Math.sin(t * 1.5 + x.userData.ph) * 0.25; });
    return g;
  },
  clams(color, R) {
    const g = new T.Group(), shell = mat(color, { r: 0.4, m: 0.2 }), inside = mat(0xffd6e0, { r: 0.3 });
    const pearl = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.15, metalness: 0.3, emissive: 0xbff6ff, emissiveIntensity: 0.6 });
    const lids = [];
    for (let i = 0; i < 3; i++) {
      const c = new T.Group(); c.position.set((i - 1) * 0.55, 0, (R() - 0.5) * 0.5); c.rotation.y = R() * 6; g.add(c); const s = i === 1 ? 1.2 : 0.85; c.scale.setScalar(s);
      const lower = new T.Mesh(new T.SphereGeometry(0.25, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), shell); lower.scale.y = 0.45; lower.position.y = 0.11; c.add(lower);
      const lid = new T.Group(); lid.position.set(0, 0.11, -0.2); c.add(lid);
      const up = new T.Mesh(new T.SphereGeometry(0.25, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), shell); up.scale.y = 0.45; up.position.z = 0.2; lid.add(up);
      const pl = new T.Mesh(new T.SphereGeometry(0.075, 14, 10), pearl); pl.position.y = 0.16; c.add(pl);
      const ins = new T.Mesh(new T.CircleGeometry(0.22, 16), inside); ins.rotation.x = -Math.PI / 2; ins.position.y = 0.111; c.add(ins);
      lid.userData.ph = R() * 6; lids.push(lid);
    }
    g.userData.tick = (t) => lids.forEach(l => { l.rotation.x = -0.55 - 0.25 * (0.5 + 0.5 * Math.sin(t * 0.7 + l.userData.ph)); });
    return g;
  },
  rocks(color, R) {
    const g = new T.Group(), m = mat(color, { r: 0.95, flat: true });
    for (let i = 0; i < 6; i++) {
      const r = new T.Mesh(new T.DodecahedronGeometry(0.18 + R() * 0.22, 0), m); r.position.set((R() - 0.5) * 1.1, 0.1, (R() - 0.5) * 0.9);
      r.scale.set(1, 0.7 + R() * 1.8, 1); r.position.y = r.scale.y * 0.12; r.rotation.y = R() * 6; g.add(r);
    }
    return g;
  },
  arch(color, R) {
    const g = new T.Group(), m = mat(color, { r: 0.9, flat: true });
    const a = new T.Mesh(new T.TorusGeometry(0.62, 0.17, 8, 18, Math.PI), m); a.position.y = 0.05; g.add(a);
    for (let i = 0; i < 5; i++) { const c = BUILD.coral(0xff8a9a, R); c.scale.setScalar(0.32); const ang = 0.4 + i * 0.58; c.position.set(Math.cos(ang) * 0.62, 0.05 + Math.sin(ang) * 0.62 + 0.12, 0); g.add(c); }
    return g;
  },
  statue(color, R) {
    const g = new T.Group(), stone = mat(0xd6cdb8, { r: 0.8 }), gold = mat(color, { r: 0.3, m: 0.8 });
    const base = new T.Mesh(new T.CylinderGeometry(0.42, 0.5, 0.25, 8), stone); base.position.y = 0.125; g.add(base);
    const body = new T.Mesh(new T.ConeGeometry(0.3, 0.95, 16), stone); body.position.y = 0.72; g.add(body);
    const head = new T.Mesh(new T.SphereGeometry(0.15, 16, 12), stone); head.position.y = 1.28; g.add(head);
    const hair = new T.Mesh(new T.SphereGeometry(0.19, 12, 10), mat(0x3a2a20, { r: 0.9 })); hair.position.set(0, 1.32, -0.05); hair.scale.set(1, 1, 0.8); g.add(hair);
    const crown = new T.Mesh(new T.CylinderGeometry(0.14, 0.12, 0.08, 10, 1, true), gold); crown.position.y = 1.45; g.add(crown);
    for (let i = 0; i < 5; i++) { const sp = new T.Mesh(new T.ConeGeometry(0.03, 0.12, 5), gold); const a = (i / 5) * 6.28; sp.position.set(Math.cos(a) * 0.13, 1.53, Math.sin(a) * 0.13); g.add(sp); }
    const trident = new T.Group(); trident.position.set(0.32, 0.25, 0.05); g.add(trident);
    const shaft = new T.Mesh(new T.CylinderGeometry(0.018, 0.018, 1.25, 6), gold); shaft.position.y = 0.62; trident.add(shaft);
    for (let i = -1; i <= 1; i++) { const p = new T.Mesh(new T.ConeGeometry(0.03, 0.18, 5), gold); p.position.set(i * 0.07, 1.3, 0); trident.add(p); }
    const orb = new T.Mesh(new T.SphereGeometry(0.06, 12, 10), mat(0x9effff, { e: 0x6ff6ff, ei: 1.5 })); orb.position.set(0, 1.0, 0.2); g.add(orb);
    g.userData.tick = (t) => { orb.position.y = 1.0 + Math.sin(t * 1.6) * 0.03; orb.material.emissiveIntensity = 1.2 + Math.sin(t * 2.4) * 0.5; };
    return g;
  },
  lanterns(color, R) {
    const g = new T.Group(), post = mat(0x6a5236, { r: 0.8 }), glowM = mat(color, { e: color, ei: 1.6 });
    const lights = [];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * 6.28 + R(); const x = Math.cos(a) * 0.5, z = Math.sin(a) * 0.5;
      const p = new T.Mesh(new T.CylinderGeometry(0.025, 0.035, 0.7, 6), post); p.position.set(x, 0.35, z); g.add(p);
      const l = new T.Mesh(new T.SphereGeometry(0.09, 14, 10), glowM.clone()); l.position.set(x, 0.76, z); g.add(l); l.userData.ph = R() * 6; lights.push(l);
      const halo = new T.Sprite(new T.SpriteMaterial({ map: S.glowTex, color, blending: T.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.6 })); halo.scale.setScalar(0.5); l.add(halo);
    }
    g.userData.tick = (t) => lights.forEach(l => { l.material.emissiveIntensity = 1.3 + Math.sin(t * 2 + l.userData.ph) * 0.5; });
    return g;
  },
  tower(color, R) {
    const g = new T.Group(), wall = mat(color, { r: 0.7 }), roof = mat(0x2f7f9a, { r: 0.5, m: 0.3 }), win = mat(0xfff1a0, { e: 0xffd060, ei: 1.4 });
    const body = new T.Mesh(new T.CylinderGeometry(0.26, 0.34, 1.4, 14), wall); body.position.y = 0.7; g.add(body);
    const top = new T.Mesh(new T.ConeGeometry(0.36, 0.55, 14), roof); top.position.y = 1.67; g.add(top);
    for (let i = 0; i < 6; i++) { const w = new T.Mesh(new T.BoxGeometry(0.07, 0.12, 0.02), win); const a = (i % 3) * 2.09 + (i > 2 ? 1 : 0); w.position.set(Math.sin(a) * 0.3, 0.45 + Math.floor(i / 3) * 0.55, Math.cos(a) * 0.3); w.rotation.y = a; g.add(w); }
    const beacon = new T.Mesh(new T.SphereGeometry(0.07, 12, 10), mat(0xffffff, { e: 0x9effff, ei: 2 })); beacon.position.y = 2.0; g.add(beacon);
    g.userData.tick = (t) => { beacon.material.emissiveIntensity = 1.4 + Math.sin(t * 3) * 0.8; };
    return g;
  },
  palace(color, R) {
    const g = new T.Group(), wall = mat(0xf2ead8, { r: 0.6 }), gold = mat(color, { r: 0.25, m: 0.85 }), win = mat(0xbff6ff, { e: 0x7fe8ff, ei: 1.2 });
    const base = new T.Mesh(new T.CylinderGeometry(0.85, 0.95, 0.3, 8), wall); base.position.y = 0.15; g.add(base);
    const hall = new T.Mesh(new T.CylinderGeometry(0.48, 0.55, 0.8, 16), wall); hall.position.y = 0.7; g.add(hall);
    const dome = new T.Mesh(new T.SphereGeometry(0.5, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), gold); dome.position.y = 1.1; g.add(dome);
    const spire = new T.Mesh(new T.ConeGeometry(0.06, 0.4, 8), gold); spire.position.y = 1.78; g.add(spire);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * 6.28 + 0.785, x = Math.cos(a) * 0.72, z = Math.sin(a) * 0.72;
      const t = new T.Mesh(new T.CylinderGeometry(0.13, 0.15, 1.05, 10), wall); t.position.set(x, 0.65, z); g.add(t);
      const r = new T.Mesh(new T.ConeGeometry(0.17, 0.35, 10), gold); r.position.set(x, 1.35, z); g.add(r);
    }
    for (let i = 0; i < 8; i++) { const w = new T.Mesh(new T.BoxGeometry(0.08, 0.16, 0.02), win); const a = (i / 8) * 6.28; w.position.set(Math.sin(a) * 0.53, 0.72, Math.cos(a) * 0.53); w.rotation.y = a; g.add(w); }
    const gate = new T.Mesh(new T.BoxGeometry(0.22, 0.32, 0.04), mat(0x3a2a20)); gate.position.set(0, 0.46, 0.55); g.add(gate);
    const halo = new T.Sprite(new T.SpriteMaterial({ map: S.glowTex, color, blending: T.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.45 })); halo.scale.setScalar(2.6); halo.position.y = 1.1; g.add(halo);
    g.userData.tick = (t) => { halo.material.opacity = 0.35 + Math.sin(t * 1.2) * 0.12; };
    return g;
  },
  wreck(color, R) {
    const g = new T.Group(), wood = mat(color, { r: 0.9, flat: true }), dark = mat(0x3a2416, { r: 0.9 });
    const hull = new T.Mesh(new T.CylinderGeometry(0.4, 0.25, 1.6, 8, 1, false, 0, Math.PI), wood); hull.rotation.set(0, 0, Math.PI / 2); hull.rotation.x = Math.PI; hull.position.y = 0.32; g.add(hull);
    const deck = new T.Mesh(new T.BoxGeometry(1.55, 0.05, 0.62), dark); deck.position.y = 0.32; g.add(deck);
    const mast = new T.Mesh(new T.CylinderGeometry(0.03, 0.04, 1.4, 6), dark); mast.position.set(0.1, 1.0, 0); mast.rotation.z = 0.35; g.add(mast);
    const sail = new T.Mesh(new T.PlaneGeometry(0.6, 0.5), mat(0xd8cba8, { side: T.DoubleSide, r: 1 })); sail.position.set(0.32, 1.15, 0.02); sail.rotation.z = 0.35; g.add(sail);
    const chest = new T.Mesh(new T.BoxGeometry(0.22, 0.15, 0.15), mat(0x8a5a2a)); chest.position.set(-0.75, 0.08, 0.45); g.add(chest);
    const coins = new T.Mesh(new T.SphereGeometry(0.1, 10, 6, 0, 6.28, 0, 1.2), mat(0xffd24a, { m: 0.9, r: 0.3, e: 0x6a4a00, ei: 0.4 })); coins.position.set(-0.75, 0.15, 0.45); g.add(coins);
    g.rotation.z = 0.12;
    return g;
  }
};
function buildItem(item) {
  const R = rnd(hash(item.id));
  const hd = Q.gfx && Q.realmHD && Q.realmHD[item.kind];   // high-detail builds on the graphics test link
  const g = (hd || BUILD[item.kind])(item.color, R);
  if (item.crown) g.scale.multiplyScalar(1.25);
  g.userData.tickers = []; g.traverse(o => { if (o.userData.tick) g.userData.tickers.push(o.userData.tick); });
  return g;
}

// ---------- environment ----------
function environment({ bg = 'bg_coral_crown_bay', sand = 0xd9c08c, fog = 0x0a5a74, glow = 0x6ff6ff, radius = 3.3, sky = true } = {}) {
  const root = new T.Group(), tickers = [];
  root.add(new T.HemisphereLight(0xdff6ff, 0x1a3a40, 2.1));
  const sun = new T.DirectionalLight(0xfff0d8, 2.2); sun.position.set(-2, 6, 3); root.add(sun);
  const rim = new T.DirectionalLight(glow, 1.0); rim.position.set(3, 2, -4); root.add(rim);
  if (sky) {
    const tex = new T.TextureLoader().load(`assets/${bg}.webp`); tex.colorSpace = T.SRGBColorSpace;
    const dome = new T.Mesh(new T.SphereGeometry(30, 32, 16), new T.MeshBasicMaterial({ map: tex, side: T.BackSide, color: 0xb8dce6, fog: false, toneMapped: false }));
    dome.rotation.y = Math.PI * 0.5; root.add(dome);
  }
  // sandy seabed with a few dunes
  const geo = new T.CircleGeometry(radius, 64, 0, Math.PI * 2); const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i), d = Math.hypot(x, y) / radius; pos.setZ(i, Math.sin(x * 2.1) * Math.cos(y * 1.7) * 0.05 - Math.pow(d, 6) * 0.35); }
  geo.computeVertexNormals();
  const sandC = new T.Color(sand).offsetHSL(0, 0.18, -0.04);
  const floor = new T.Mesh(geo, mat(sandC, { r: 0.85 })); floor.rotation.x = -Math.PI / 2; root.add(floor);
  const outer = new T.Mesh(new T.RingGeometry(radius * 0.98, 24, 48), mat(new T.Color(sand).multiplyScalar(0.55), { r: 1 })); outer.rotation.x = -Math.PI / 2; outer.position.y = -0.33; root.add(outer);
  // light rays
  const rayMat = new T.MeshBasicMaterial({ color: 0xbff6ff, transparent: true, opacity: 0.07, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false });
  for (let i = 0; i < 6; i++) { const r = new T.Mesh(new T.PlaneGeometry(0.9, 12), rayMat); r.position.set(-3 + i * 1.2, 5, -2 + (i % 3)); r.rotation.set(0, i, 0.25); root.add(r); r.userData.ph = i; tickers.push(t => { r.material.opacity = 0.05 + 0.03 * Math.sin(t * 0.6 + r.userData.ph); }); }
  // rising bubbles
  const n = 60, bpos = new Float32Array(n * 3), seeds = [];
  for (let i = 0; i < n; i++) seeds.push({ x: (Math.random() - 0.5) * 8, z: (Math.random() - 0.5) * 8, y: Math.random() * 6, s: 0.3 + Math.random() * 0.6 });
  const bg2 = new T.BufferGeometry(); bg2.setAttribute('position', new T.BufferAttribute(bpos, 3));
  const bubbles = new T.Points(bg2, new T.PointsMaterial({ map: S.bubbleTex, size: 0.08, transparent: true, depthWrite: false, opacity: 0.8 })); bubbles.frustumCulled = false; root.add(bubbles);
  tickers.push((t, dt) => { seeds.forEach((b, i) => { b.y += b.s * dt; if (b.y > 6) b.y = 0; bpos[i * 3] = b.x + Math.sin(t + i) * 0.1; bpos[i * 3 + 1] = b.y; bpos[i * 3 + 2] = b.z; }); bg2.attributes.position.needsUpdate = true; });
  // small fish school circling
  const fishM = mat(0xffc04a, { r: 0.5, m: 0.2 }), fishes = new T.Group(); root.add(fishes);
  for (let i = 0; i < 14; i++) { const f = new T.Mesh(new T.ConeGeometry(0.045, 0.16, 6), fishM); f.rotation.z = -Math.PI / 2; const h = new T.Group(); h.add(f); h.userData = { a: i * 0.4, r: 2.6 + (i % 3) * 0.2, y: 1.6 + (i % 4) * 0.15 }; fishes.add(h); }
  tickers.push((t) => fishes.children.forEach(h => { const a = h.userData.a + t * 0.35; h.position.set(Math.cos(a) * h.userData.r, h.userData.y + Math.sin(t * 2 + a) * 0.05, Math.sin(a) * h.userData.r); h.rotation.y = -a; }));
  root.userData.fog = new T.FogExp2(new T.Color(fog).offsetHSL(0, 0.1, 0.06), 0.035);
  Q.gfxEnv?.(root, { floor, radius, glow, tickers });   // graphics upgrade hook (test link only)
  root.userData.tick = (t, dt) => tickers.forEach(f => f(t, dt));
  return root;
}

// ---------- the realm scene ----------
const R = { open: false };
let scene, camera, env, itemsGroup, ghosts = {}, built = {}, janice = null, terrShown = -1, overlay = null, t0 = 0, orbit = { a: 0.5, el: 0.42, dist: 6.2, drag: null, auto: true }, listeners = [];
const effects = [];

function realm() { return P().realm; }
function current() { return territory(realm().territory); }
function save() { Q.saveProgress(); listeners.forEach(f => { try { f(); } catch (e) { console.error(e); } }); }
Q.Realm = R;
R.onChange = (f) => listeners.push(f);
R.points = () => realm().points;

R.award = (pts) => {
  pts = Math.max(0, Math.round(pts)); if (!pts) return 0;
  realm().points += pts; realm().earned += pts; save(); return pts;
};

function makeScene() {
  const t = current();
  scene = new T.Scene();
  env = environment(t); scene.add(env); scene.fog = env.userData.fog;
  itemsGroup = new T.Group(); scene.add(itemsGroup); ghosts = {}; built = {};
  for (const it of t.items) {
    const done = realm().built.includes(it.id);
    if (done) addBuilt(it, false); else addGhost(it);
  }
  terrShown = t.index;
  if (!camera) camera = new T.PerspectiveCamera(45, 1, 0.05, 80);
  if (janice) { scene.add(janice); }
  else window.loadJaniceModel?.(1.35, { mode: 'swim' }).then(j => { janice = j; janice.position.set(-1.7, 0.3, 1.9); janice.rotation.y = 0.6; if (scene) scene.add(janice); }).catch(() => {});
}
function addGhost(it) {
  const g = new T.Group(); g.position.set(it.slot[0], 0.01, it.slot[1]);
  const ring = new T.Mesh(new T.RingGeometry(0.42, 0.5, 40), new T.MeshBasicMaterial({ color: 0xbff6ff, transparent: true, opacity: 0.55, side: T.DoubleSide, depthWrite: false, fog: false }));
  ring.rotation.x = -Math.PI / 2; g.add(ring);
  const plus = new T.Sprite(new T.SpriteMaterial({ map: S.glowTex, color: 0x9effff, transparent: true, opacity: 0.5, blending: T.AdditiveBlending, depthWrite: false })); plus.scale.setScalar(0.5); plus.position.y = 0.35; g.add(plus);
  g.userData.tick = (t) => { ring.material.opacity = 0.35 + 0.25 * Math.sin(t * 2 + it.slot[0]); plus.position.y = 0.35 + Math.sin(t * 1.6 + it.slot[1]) * 0.06; };
  itemsGroup.add(g); ghosts[it.id] = g;
}
function addBuilt(it, animate) {
  if (ghosts[it.id]) { itemsGroup.remove(ghosts[it.id]); delete ghosts[it.id]; }
  const g = buildItem(it); g.position.set(it.slot[0], 0, it.slot[1]); g.rotation.y = hash(it.id) % 6;
  itemsGroup.add(g); built[it.id] = g;
  if (animate) {
    const s = g.scale.x; g.scale.setScalar(0.001);
    effects.push({ t: 0, dur: 1.1, f: (e) => { const k = Q.Ease.outBackBig(e); g.scale.setScalar(Math.max(0.001, s * k)); } });
    sparkle(new T.Vector3(it.slot[0], 0.5, it.slot[1]), 26);
  }
  return g;
}
function sparkle(at, n) {
  for (let i = 0; i < n; i++) {
    const sp = new T.Sprite(new T.SpriteMaterial({ map: i % 3 ? S.sparkTex : S.bubbleTex, color: i % 2 ? 0xfff1c4 : 0x9effff, transparent: true, blending: T.AdditiveBlending, depthWrite: false }));
    const v = new T.Vector3((Math.random() - 0.5) * 1.6, 0.6 + Math.random() * 1.6, (Math.random() - 0.5) * 1.6), size = 0.08 + Math.random() * 0.16;
    sp.position.copy(at); scene.add(sp);
    effects.push({ t: -Math.random() * 0.25, dur: 1 + Math.random() * 0.6, f: (e) => { sp.position.set(at.x + v.x * e, at.y + v.y * e - 0.4 * e * e, at.z + v.z * e); sp.scale.setScalar(size * Math.sin(e * Math.PI) + 0.001); sp.material.opacity = 1 - e; }, end: () => { scene.remove(sp); sp.material.dispose(); } });
  }
  const glow = new T.Sprite(new T.SpriteMaterial({ map: S.glowTex, color: 0xfff1c4, transparent: true, blending: T.AdditiveBlending, depthWrite: false }));
  glow.position.copy(at); scene.add(glow);
  effects.push({ t: 0, dur: 0.9, f: (e) => { glow.scale.setScalar(0.4 + e * 3.5); glow.material.opacity = 1 - e; }, end: () => scene.remove(glow) });
}

function render(dt) {
  const r = S.renderer, s = dt / 1000, now = (performance.now() - t0) / 1000;
  if (orbit.auto && !orbit.drag) orbit.a += s * 0.08;
  camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix();
  const tgt = orbit.focus || new T.Vector3(0, 0.55, 0);
  camera.position.set(Math.sin(orbit.a) * Math.cos(orbit.el) * orbit.dist + tgt.x, Math.sin(orbit.el) * orbit.dist + 0.5, Math.cos(orbit.a) * Math.cos(orbit.el) * orbit.dist + tgt.z);
  camera.lookAt(tgt);
  env.userData.tick(now, s);
  itemsGroup.traverse(o => { if (o.userData.tick) o.userData.tick(now); });
  for (let i = effects.length - 1; i >= 0; i--) { const fx = effects[i]; fx.t += s; if (fx.t < 0) continue; const e = Math.min(1, fx.t / fx.dur); fx.f(e); if (e >= 1) { fx.end?.(); effects.splice(i, 1); } }
  janice?.userData.janice?.update(s, camera);
  if (janice) janice.position.y = 0.3 + Math.sin(now * 0.9) * 0.05;
  r.setRenderTarget(null); r.setClearColor(0x05344a, 1); r.render(scene, camera);
}

// ---------- overlay UI ----------
function css() {
  if ($('realm-css')) return;
  const st = document.createElement('style'); st.id = 'realm-css';
  st.textContent = `
  #realm{position:fixed;inset:0;z-index:40;display:flex;flex-direction:column;justify-content:space-between;pointer-events:none;font-family:Nunito,system-ui,sans-serif;color:#fff1c4}
  #realm .rtop{pointer-events:auto;display:flex;align-items:center;gap:10px;padding:10px 14px;background:linear-gradient(#032536e0,#03253600)}
  #realm h2{font-family:Cinzel,Georgia,serif;margin:0;font-size:clamp(18px,3.2vw,30px);color:#ffe28a;text-shadow:0 2px 0 #3a2208}
  #realm .rsub{font-size:12px;color:#b8f7ef;letter-spacing:.05em}
  #realm .rp{margin-left:auto;background:#06445bd0;border:2px solid #f3d27a;border-radius:20px;padding:6px 14px;font-weight:1000;font-size:16px;white-space:nowrap}
  #realm .rclose{pointer-events:auto;background:linear-gradient(#ffe7a0,#d9a441);color:#3a2208;border:0;border-radius:12px;padding:9px 14px;font-weight:1000;font-size:15px;box-shadow:0 3px 0 #7a4c12;cursor:pointer}
  #realm .rbar{height:10px;border-radius:6px;background:#03253690;border:1px solid #f3d27a80;overflow:hidden;margin-top:4px;min-width:160px}
  #realm .rbar i{display:block;height:100%;background:linear-gradient(90deg,#5ff0e8,#ffe28a)}
  #realm .rbottom{pointer-events:auto;padding:10px;background:linear-gradient(#03253600,#032536f0 30%);}
  #realm .rlist{display:flex;gap:8px;overflow-x:auto;padding-bottom:4px}
  #realm .ritem{flex:0 0 auto;width:150px;background:linear-gradient(#0d6170,#06384a);border:2px solid #f3d27a90;border-radius:14px;padding:8px;text-align:center}
  #realm .ritem.done{border-color:#5ff0e8;opacity:.8}
  #realm .ritem b{display:block;font-size:13.5px;min-height:34px}
  #realm .ritem button{margin-top:6px;width:100%;border:0;border-radius:10px;padding:7px 4px;font-weight:1000;font-size:14px;background:linear-gradient(#ffe7a0,#d9a441);color:#3a2208;box-shadow:0 3px 0 #7a4c12;cursor:pointer}
  #realm .ritem button:disabled{background:#3b5a66;color:#a8c4cc;box-shadow:none;cursor:default}
  #realm .rterr{display:flex;gap:6px;margin:0 0 8px;flex-wrap:wrap;font-size:11.5px}
  #realm .rterr span{padding:3px 8px;border-radius:10px;background:#03253690;border:1px solid #5a7f8a}
  #realm .rterr span.claimed{border-color:#ffd24a;color:#ffe28a}
  #realm .rterr span.now{border-color:#5ff0e8;color:#fff;background:#0d6170}
  #realm .rhint{font-size:12px;color:#b8f7ef;margin:0 0 6px}`;
  document.head.append(st);
}
function el(tag, cls, text) { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; }
function refreshUI() {
  if (!overlay) return;
  const t = current(), rm = realm(), done = t.items.filter(i => rm.built.includes(i.id)).length;
  overlay.querySelector('h2').textContent = t.name;
  overlay.querySelector('.rsub').textContent = `Territory ${t.index + 1} · ${done} of ${t.items.length} built · ${rm.claimed.length} claimed for the Queen`;
  overlay.querySelector('.rbar i').style.width = (done / t.items.length * 100) + '%';
  overlay.querySelector('.rp').textContent = `${Q.fmt(rm.points)} Reef Points`;
  const terr = overlay.querySelector('.rterr'); terr.innerHTML = '';
  for (let i = 0; i < Math.max(8, t.index + 2); i++) { const s = el('span', i < t.index ? 'claimed' : i === t.index ? 'now' : '', (i < t.index ? '♛ ' : '') + territory(i).name); if (i > t.index) s.textContent = i === t.index + 1 ? 'Next: ' + territory(i).name : '???'; terr.append(s); if (i > t.index + 1) break; }
  const list = overlay.querySelector('.rlist'); list.innerHTML = '';
  for (const it of t.items) {
    const has = rm.built.includes(it.id), card = el('div', 'ritem' + (has ? ' done' : ''));
    card.append(el('b', '', it.label));
    const btn = el('button', '', has ? '✓ Built' : `Build · ${Q.fmt(it.cost)}`);
    btn.disabled = has || rm.points < it.cost;
    btn.onclick = () => build(it);
    card.append(btn); list.append(card);
  }
}
function build(it) {
  const rm = realm();
  if (rm.built.includes(it.id) || rm.points < it.cost || terrShown !== rm.territory) return false;
  rm.points -= it.cost; rm.built.push(it.id); save();
  Snd.play('chest', { vol: 0.8 }); Snd.play('chime', { rate: 1.25 });
  if (scene) { addBuilt(it, true); orbit.focus = new T.Vector3(it.slot[0] * 0.5, 0.55, it.slot[1] * 0.5); setTimeout(() => { orbit.focus = null; }, 2200); }
  janice?.userData.janice?.react('cheer');
  refreshUI();
  const t = current();
  if (t.items.every(i => rm.built.includes(i.id))) setTimeout(claim, 1600);
  return true;
}
async function claim() {
  const rm = realm(), t = current();
  if (!t.items.every(i => rm.built.includes(i.id))) return;
  if (!rm.claimed.includes(t.index)) rm.claimed.push(t.index);
  const next = territory(t.index + 1);
  rm.territory = t.index + 1; rm.built = []; save();
  const wasOpen = R.open;
  if (wasOpen) hide();
  await Q.Cut?.play('claimed', { territory: t, next });
  if (wasOpen) show(); else listeners.forEach(f => f());
}
R.buildNext = () => {
  const t = current(), rm = realm();
  const it = t.items.filter(i => !rm.built.includes(i.id)).sort((a, b) => a.cost - b.cost)[0];
  if (!it) return { ok: false, msg: 'This territory is complete!' };
  if (rm.points < it.cost) return { ok: false, msg: `${it.label} needs ${Q.fmt(it.cost)} Reef Points. You have ${Q.fmt(rm.points)}.` };
  rm.points -= it.cost; rm.built.push(it.id); save();
  Snd.play('chest', { vol: 0.8 });
  if (t.items.every(i => rm.built.includes(i.id))) setTimeout(claim, 1600);
  return { ok: true, msg: `${it.label} built! ${Q.fmt(rm.points)} Reef Points left.`, item: it };
};

function bindDrag(area) {
  area.addEventListener('pointerdown', (e) => { orbit.drag = { x: e.clientX, y: e.clientY, a: orbit.a, el: orbit.el }; orbit.auto = false; try { area.setPointerCapture(e.pointerId); } catch {} });
  area.addEventListener('pointermove', (e) => { const d = orbit.drag; if (!d) return; orbit.a = d.a - (e.clientX - d.x) * 0.006; orbit.el = Math.min(1.2, Math.max(0.12, d.el + (e.clientY - d.y) * 0.004)); });
  const up = () => { orbit.drag = null; setTimeout(() => { if (!orbit.drag) orbit.auto = true; }, 4000); };
  area.addEventListener('pointerup', up); area.addEventListener('pointercancel', up);
  area.addEventListener('wheel', (e) => { orbit.dist = Math.min(9, Math.max(3.5, orbit.dist + e.deltaY * 0.004)); }, { passive: true });
}
function show() {
  css();
  if (!scene || terrShown !== realm().territory) makeScene();
  overlay = el('div'); overlay.id = 'realm'; overlay.setAttribute('role', 'dialog'); overlay.setAttribute('aria-label', "Queen's Realm");
  const top = el('div', 'rtop'); const titles = el('div'); titles.append(el('h2'), el('div', 'rsub')); const bar = el('div', 'rbar'); bar.append(el('i')); titles.append(bar);
  const close = el('button', 'rclose', '‹ Map'); close.onclick = () => R.close();
  top.append(close, titles, el('div', 'rp'));
  const drag = el('div'); drag.style.cssText = 'flex:1;pointer-events:auto;touch-action:none;cursor:grab'; bindDrag(drag);
  const bottom = el('div', 'rbottom'); bottom.append(el('div', 'rterr'), el('p', 'rhint', 'Spend Reef Points from your expeditions to build the reef. Build all six to claim this territory for the Queen!'), el('div', 'rlist'));
  overlay.append(top, drag, bottom); document.body.append(overlay);
  document.getElementById('ui')?.style.setProperty('visibility', 'hidden');
  t0 = performance.now(); Q.side = { active: true, render }; R.open = true;
  refreshUI();
  setTimeout(() => janice?.userData.janice?.greet(), 600);
}
function hide() {
  overlay?.remove(); overlay = null; R.open = false;
  if (Q.side?.render === render) Q.side = null;
  document.getElementById('ui')?.style.removeProperty('visibility');
}
R.open = false;
R.show = async () => {
  if (R.open || S.renderer.xr.isPresenting) return;
  Snd.unlock();
  if (!realm().cut.includes('realm')) { await Q.Cut?.play('realm'); }
  show();
};
R.close = () => { hide(); Snd.play('tap'); };
R.refresh = refreshUI;

// ---------- VR miniature ----------
let dio = null;
R.diorama = () => {
  if (!dio) { dio = new T.Group(); dio.userData.realmDiorama = true; R.onChange(syncDiorama); }
  syncDiorama(); return dio;
};
function syncDiorama() {
  if (!dio) return;
  const t = current(), rm = realm();
  const key = t.index + ':' + rm.built.join(',');
  if (dio.userData.key === key) return; dio.userData.key = key;
  for (const c of [...dio.children]) dio.remove(c);
  const base = new T.Mesh(new T.CylinderGeometry(3.4, 3.5, 0.35, 40), mat(t.sand, { r: 1 })); base.position.y = -0.17; dio.add(base);
  const rimG = new T.Mesh(new T.TorusGeometry(3.45, 0.08, 8, 48), mat(0xd9a441, { m: 0.8, r: 0.3 })); rimG.rotation.x = Math.PI / 2; dio.add(rimG);
  for (const it of t.items) {
    if (rm.built.includes(it.id)) { const g = buildItem(it); g.position.set(it.slot[0], 0, it.slot[1]); g.rotation.y = hash(it.id) % 6; dio.add(g); }
    else { const ring = new T.Mesh(new T.RingGeometry(0.4, 0.5, 32), new T.MeshBasicMaterial({ color: 0x9effff, transparent: true, opacity: 0.5, side: T.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.set(it.slot[0], 0.02, it.slot[1]); dio.add(ring); }
  }
  const hit = new T.Mesh(new T.CylinderGeometry(3.5, 3.5, 2.4, 16), new T.MeshBasicMaterial({ visible: false })); hit.position.y = 1; hit.userData.realmDiorama = true; dio.add(hit);
  dio.userData.hit = hit;
  dio.userData.tickers = []; dio.traverse(o => { if (o.userData.tick) dio.userData.tickers.push(o.userData.tick); });
}
R.tickDiorama = (t) => { dio?.userData.tickers?.forEach(f => f(t)); };

R.environment = environment;
R.buildItem = buildItem;
})();
