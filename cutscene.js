/* Queen of the Seas: animated cut scenes with Dr. Janice Miller.
   Live 3D scenes (the rigged Janice, camera moves, letterbox captions and her voice), drawn with the
   game's renderer. Tap to go on, or Skip. In VR the same lines play through Janice beside the board.

   Q.Cut.play(key, opts) -> Promise. Keys: 'intro', 'realm', 'super', 'claimed', 'region'. */
(() => {
'use strict';
const Q = window.QOS, T = window.THREE, S = Q.S, Snd = Q.Snd;
const V = (x, y, z) => new T.Vector3(x, y, z);

// A shot: seconds, camera from/to, look-at from/to, Janice's move, the caption.
function scripts(key, o = {}) {
  const fmt = Q.fmt;
  switch (key) {
    case 'intro': return { env: { bg: 'bg_coral_crown_bay' }, jan: [0, 0, 0], shots: [
      { s: 5.5, cam: [V(0, 2.2, 7.5), V(0.6, 1.5, 4.2)], look: [V(0, 1.4, 0), V(0, 1.1, 0)], anim: 'greet', say: "Welcome, explorer! I'm Dr. Janice Miller, and these are the Queen's seas." },
      { s: 5.5, cam: [V(1.4, 1.3, 2.8), V(-0.4, 1.35, 2.5)], look: [V(0, 1.15, 0), V(0, 1.2, 0)], anim: 'talk', say: 'Match three or more treasures to clear each expedition. Connect five at once for a Power Boom!' },
      { s: 6, cam: [V(-2.5, 1.0, 3.5), V(2.5, 2.6, 5)], look: [V(0, 1.0, 0), V(0, 1.0, 0)], anim: 'cheer', build: true, say: 'Every board earns Reef Points. Use them to build coral reefs and claim new territory for the Queen!' }
    ] };
    case 'realm': return { env: Q.territory(Q.P.realm.territory), jan: [-0.8, 0, 1.2], shots: [
      { s: 5, cam: [V(0, 4.5, 8), V(2.5, 2.4, 5.5)], look: [V(0, 0.4, 0), V(-0.5, 0.9, 1)], anim: 'greet', say: "This is the Queen's Realm. Every glowing ring is a spot we can build on." },
      { s: 6, cam: [V(-2.2, 1.3, 3.6), V(-1.2, 1.4, 3.0)], look: [V(-0.8, 1.0, 1.2), V(-0.8, 1.1, 1.2)], anim: 'talk', say: 'Spend Reef Points to build each part of the reef. Finish all six to claim the territory, then we sail on to the next one!' }
    ] };
    case 'super': return { env: { bg: 'bg_crown_of_the_abyss', glow: 0xffd24a, fog: 0x1a1a3a, sand: 0xb09a6a }, jan: [0, 0, 0], shots: Q.P.realm.cut.includes('super') ? [
      { s: 4.5, cam: [V(0, 1.6, 4.5), V(0.4, 1.35, 3.0)], look: [V(0, 1.2, 0), V(0, 1.2, 0)], anim: 'cheer', say: `Super Challenge! The currents are fierce, but every Reef Point counts triple.` }
    ] : [
      { s: 5, cam: [V(-1.5, 2.4, 6.5), V(0, 1.6, 4)], look: [V(0, 1.2, 0), V(0, 1.2, 0)], anim: 'greet', say: 'Five expeditions done! A Super Challenge has surfaced from the deep.' },
      { s: 5.5, cam: [V(0.9, 1.3, 2.6), V(-0.3, 1.4, 2.3)], look: [V(0, 1.2, 0), V(0, 1.25, 0)], anim: 'talk', say: 'Fewer moves and a bigger goal, but triple Reef Points for the Queen\u2019s Realm. You can do this!' }
    ] };
    case 'claimed': return { env: o.territory, full: o.territory, jan: [0, 0, 2.0], shots: [
      { s: 6, cam: [V(5.5, 3.2, 5.5), V(-5, 3.0, 5.5)], look: [V(0, 0.7, 0), V(0, 0.7, 0)], anim: 'jump', say: `We did it! ${o.territory?.name || 'This territory'} now belongs to the Queen's seas!` },
      { s: 5.5, cam: [V(0.8, 1.4, 4.6), V(0.2, 1.5, 3.8)], look: [V(0, 1.2, 2.0), V(0, 1.25, 2.0)], anim: 'greet', say: `But the ocean is vast. A new territory awaits: ${o.next?.name || 'beyond the reef'}!` }
    ] };
    case 'region': return { env: { bg: o.region?.key || 'bg_coral_crown_bay' }, jan: [0, 0, 0], shots: [
      { s: 5.5, cam: [V(-2, 2.0, 6), V(0.5, 1.5, 3.6)], look: [V(0, 1.3, 0), V(0, 1.2, 0)], anim: 'greet', say: `Welcome to ${o.region?.name || 'a new habitat'}! ${o.region?.blurb ? o.region.blurb + '.' : ''}` },
      { s: 5, cam: [V(1.2, 1.35, 2.7), V(0.2, 1.4, 2.4)], look: [V(0, 1.2, 0), V(0, 1.25, 0)], anim: 'talk', say: o.region?.note?.[0] ? `Field note: ${o.region.note[0]}` : 'Let\u2019s see what treasures are hiding here.' }
    ] };
  }
  return null;
}

let css = false;
function style() {
  if (css) return; css = true;
  const st = document.createElement('style');
  st.textContent = `
  #cut{position:fixed;inset:0;z-index:60;font-family:Nunito,system-ui,sans-serif;cursor:pointer;user-select:none}
  #cut .bar{position:absolute;left:0;right:0;height:11vh;background:#000;transition:transform .5s ease}
  #cut .bar.t{top:0;transform:translateY(-100%)} #cut .bar.b{bottom:0;transform:translateY(100%)}
  #cut.on .bar{transform:none}
  #cut .cap{position:absolute;left:50%;bottom:13vh;transform:translateX(-50%);width:min(860px,90vw);background:#03253acc;border:2px solid #f3d27a;border-radius:16px;padding:12px 18px;color:#fff;font-size:clamp(15px,2.3vw,22px);line-height:1.35;font-weight:800;box-shadow:0 8px 24px #0008;opacity:0;transition:opacity .35s}
  #cut .cap.show{opacity:1}
  #cut .who{display:block;font-family:Cinzel,Georgia,serif;color:#ffe28a;font-size:.72em;letter-spacing:.06em;margin-bottom:3px}
  #cut .skip{position:absolute;right:16px;top:calc(11vh + 12px);background:#fff1c4;color:#3a2208;border:0;border-radius:10px;padding:8px 14px;font-weight:1000;font-size:14px;cursor:pointer;box-shadow:0 3px 0 #7a4c12}
  #cut .title{position:absolute;left:0;right:0;top:15vh;text-align:center;font-family:Cinzel,Georgia,serif;font-size:clamp(24px,5vw,54px);color:#ffe28a;text-shadow:0 3px 0 #3a2208,0 0 24px #000;opacity:0;transition:opacity .6s}
  #cut .title.show{opacity:1}`;
  document.head.append(st);
}

const TITLES = { intro: "The Queen's Seas", realm: "The Queen's Realm", super: 'Super Challenge', claimed: 'Territory Claimed!' };

async function playFlat(key, o, sc) {
  style();
  const scene = new T.Scene();
  const envOpts = sc.env || {};
  const env = Q.Realm.environment(envOpts); scene.add(env); scene.fog = env.userData.fog;
  // the finished territory (claimed) or a few reef pieces (intro) around Janice
  const items = new T.Group(); scene.add(items);
  if (sc.full?.items) for (const it of sc.full.items) { const g = Q.Realm.buildItem(it); g.position.set(it.slot[0], 0, it.slot[1]); items.add(g); }
  else if (key === 'realm') { const t = Q.territory(Q.P.realm.territory); for (const it of t.items) if (Q.P.realm.built.includes(it.id)) { const g = Q.Realm.buildItem(it); g.position.set(it.slot[0], 0, it.slot[1]); items.add(g); } }
  else { const t = Q.territory(0); [0, 1, 2, 3].forEach(i => { const it = t.items[i]; const g = Q.Realm.buildItem(it); g.position.set(it.slot[0] * 1.3, 0, it.slot[1] * 1.3 - 0.8); g.scale.multiplyScalar(0.9); items.add(g); }); }
  let jan = null;
  try { jan = await window.loadJaniceModel(1.65); jan.position.set(...sc.jan); scene.add(jan); } catch (e) {}
  const J = jan?.userData.janice;
  const camera = new T.PerspectiveCamera(42, 1, 0.05, 80);

  const root = document.createElement('div'); root.id = 'cut';
  root.innerHTML = `<div class="bar t"></div><div class="bar b"></div><div class="title"></div><div class="cap"><span class="who">Dr. Janice Miller</span><span class="txt"></span></div><button class="skip" type="button">Skip ›</button>`;
  document.body.append(root);
  document.getElementById('ui')?.style.setProperty('visibility', 'hidden');
  const cap = root.querySelector('.cap'), txt = root.querySelector('.txt'), title = root.querySelector('.title');
  title.textContent = key === 'region' ? (o.region?.name || '') : (TITLES[key] || '');
  requestAnimationFrame(() => root.classList.add('on'));
  setTimeout(() => title.classList.add('show'), 300); setTimeout(() => title.classList.remove('show'), 2600);

  let shot = -1, shotT = 0, done = false, resolveDone;
  const finished = new Promise(r => { resolveDone = r; });
  const next = () => {
    shot++; shotT = 0; cap.classList.remove('show');
    if (shot >= sc.shots.length) { end(); return; }
    const sh = sc.shots[shot];
    if (J) { if (sh.anim === 'jump') J.play('jump'); else J.react(sh.anim === 'greet' ? 'greet' : sh.anim); }
    setTimeout(() => { txt.textContent = sh.say; cap.classList.add('show'); window.JaniceGuide?.say(sh.say); }, 250);
  };
  const end = () => {
    if (done) return; done = true;
    window.JaniceGuide?.stop?.();
    root.classList.remove('on'); cap.classList.remove('show');
    setTimeout(() => {
      root.remove(); if (Q.side?.render === render) Q.side = null;
      if (jan) { J?.dispose?.(); jan.parent?.remove(jan); }
      document.getElementById('ui')?.style.removeProperty('visibility');
      resolveDone();
    }, 450);
  };
  root.addEventListener('click', (e) => { Snd.unlock(); if (e.target.classList.contains('skip')) { end(); return; } next(); });
  const onKey = (e) => { if (e.key === 'Escape') end(); else if (e.key === 'Enter' || e.key === ' ') next(); };
  window.addEventListener('keydown', onKey);

  const t0 = performance.now(); const ease = (x) => x * x * (3 - 2 * x);
  const look = new T.Vector3();
  function render(dt) {
    const s = dt / 1000, now = (performance.now() - t0) / 1000;
    const sh = sc.shots[Math.max(0, Math.min(shot, sc.shots.length - 1))];
    shotT += s; if (!done && shot >= 0 && shotT > sh.s + 0.6) next();
    const k = ease(Math.min(1, shotT / sh.s));
    camera.position.lerpVectors(sh.cam[0], sh.cam[1], k); look.lerpVectors(sh.look[0], sh.look[1], k); camera.lookAt(look);
    camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix();
    env.userData.tick(now, s); items.traverse(o => { if (o.userData.tick) o.userData.tick(now); });
    J?.update(s, camera);
    const r = S.renderer; r.setRenderTarget(null); r.setClearColor(0x05344a, 1); r.render(scene, camera);
  }
  Q.side = { active: true, render };
  setTimeout(next, 700);
  await finished;
  window.removeEventListener('keydown', onKey);
}

async function playVR(sc) {
  for (const sh of sc.shots) {
    window.JaniceAnim?.react(sh.anim === 'jump' ? 'jump' : sh.anim);
    Q.U.say(sh.say, sh.s * 1000, 'point');
    await new Promise(r => setTimeout(r, sh.s * 1000 + 300));
  }
}

const Cut = Q.Cut = {
  playing: false,
  async play(key, o = {}) {
    const sc = scripts(key, o); if (!sc || Cut.playing) return;
    Cut.playing = true;
    try {
      if (S.renderer.xr.isPresenting) await playVR(sc);
      else await playFlat(key, o, sc);
    } catch (e) { console.warn('cut scene', key, e); Q.side = null; document.getElementById('ui')?.style.removeProperty('visibility'); }
    finally {
      Cut.playing = false;
      const seen = Q.P.realm.cut; const tag = key === 'region' ? 'region:' + (o.region?.key || '') : key;
      if (!seen.includes(tag)) { seen.push(tag); Q.saveProgress(); }
    }
  },
  seen: (tag) => Q.P.realm.cut.includes(tag)
};
})();
