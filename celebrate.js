/* Queen of the Seas: the end-of-expedition celebration. It grows with the stars earned:
   1 star  - "Nice Dive!": a rush of bubbles, a soft chime, Dr. Miller waves.
   2 stars - "Great Dive!": bubbles, shell confetti, rings of light, a rising chime, Dr. Miller cheers.
   3 stars - "PERFECT DIVE!": everything above plus golden fireworks, sunbursts and three flying stars;
             Dr. Miller jumps for joy.
   Everything is drawn in the game scene, so it plays on the flat screen and at room scale in VR/AR. */
(() => {
'use strict';
const Q = window.QOS, TH = window.THREE, S = Q.S, B = Q.B, Snd = Q.Snd;

const TIERS = {
  1: { text: 'Nice Dive!', color: '#9eefff', size: 0.62, bubbles: 4, confetti: 0, rings: 0, fireworks: 0, notes: [1], pose: 'wave',
       line: 'Nice work, explorer! Every star helps the reef.', hold: 1000 },
  2: { text: 'Great Dive!', color: '#ffe28a', size: 0.72, bubbles: 6, confetti: 3, rings: 2, fireworks: 0, notes: [1, 1.26], pose: 'cheer',
       line: 'Great dive! The reef is glowing because of you.', hold: 1500 },
  3: { text: 'PERFECT DIVE!', color: '#ffd24a', size: 0.74, bubbles: 8, confetti: 6, rings: 3, fireworks: 7, notes: [1, 1.26, 1.5, 2], pose: 'jump',
       line: 'Three stars! A perfect dive. I knew you could do it!', hold: 2300 }
};

// Board centre and cell size in scene units.
function frame() {
  const n = B.level?.boardSize || Q.N || 8, cs = B.cs || 60;
  return { x: S.wx(B.gx + cs * n / 2), y: S.wy(B.gy + cs * n / 2), w: cs * n, cs };
}

function banner(tier, f) {
  const px = Math.round(f.cs * tier.size);
  const s = S.textSprite(tier.text, px, tier.color); const w = s.userData.w, h = s.userData.h;
  s.position.set(f.x, f.y + f.cs * 0.6, 178); s.renderOrder = 20; S.fxRoot.add(s);
  // a soft coloured halo behind the words so they read over the gems
  S.glow(f.x, f.y + f.cs * 0.8, 172, w * 1.25, new TH.Color(tier.color).getHex(), tier === TIERS[3] ? 2000 : 1500, { from: 0.8, to: 1.05, opacity: 0.55 });
  return Q.game.add(tier === TIERS[3] ? 2200 : 1700, (e) => {
    const pop = e < 0.18 ? Q.Ease.outBack(e / 0.18) : 1;
    const pulse = tier === TIERS[3] && e > 0.18 ? 1 + 0.05 * Math.sin((e - 0.18) * 26) : 1;
    s.scale.set(w * pop * pulse, h * pop * pulse, 1);
    s.position.y = f.y + f.cs * (0.6 + 0.5 * Q.Ease.outQuad(e));
    s.material.opacity = e < 0.75 ? 1 : 1 - (e - 0.75) / 0.25;
  }, { ease: Q.Ease.linear }).then(() => { S.fxRoot.remove(s); s.userData.dispose(); });
}

function firework(x, y, f, delay) {
  Q.game.wait(delay).then(() => {
    const colors = [0xffe28a, 0xff9ec7, 0x9eefff, 0xb6ff9e];
    const c = colors[Math.floor(Math.random() * colors.length)];
    S.glow(x, y, 176, f.cs * 3.6, c, 750, { from: 0.2, to: 1.4, opacity: 1 });
    S.ring(x, y, 176, f.cs * 3, c, 650);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2, r = f.cs * (1.1 + Math.random() * 0.7);
      Q.game.wait(30 + Math.random() * 160).then(() => S.spark(x + Math.cos(a) * r, y + Math.sin(a) * r, 180, f.cs * 0.95, 600));
    }
    Snd.play('pop', { rate: 0.8 + Math.random() * 0.5, vol: 0.6 });
  });
}

function flyingStars(f) {
  for (let i = 0; i < 3; i++) {
    const m = new TH.Mesh(S.G.star, S.MF.gold); const sz = f.cs * 0.55;
    const x0 = f.x + (i - 1) * f.w * 0.42, y0 = f.y - f.w * 0.6, x1 = f.x + (i - 1) * f.cs * 1.3, y1 = f.y + f.cs * 2.1;
    m.position.set(x0, y0, 182); m.scale.setScalar(0.001); S.fxRoot.add(m);
    Q.game.add(1100, (e) => {
      const k = Q.Ease.outCubic(e);
      m.position.set(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k + Math.sin(e * Math.PI) * f.cs, 182);
      m.rotation.y = e * Math.PI * 4; m.scale.setScalar(sz * Math.min(1, e * 4) * (e > 0.85 ? (1 - e) / 0.15 : 1) + 0.001);
      if (Math.random() < 0.35) S.spark(m.position.x, m.position.y, 172, f.cs * 0.3, 360);
    }, { delay: 250 + i * 180, ease: Q.Ease.linear }).then(() => {
      S.glow(x1, y1, 170, f.cs * 1.6, 0xffe28a, 420); S.fxRoot.remove(m);
    });
  }
}

/** Play the celebration for a finished expedition. Returns how long to wait before the results window. */
Q.celebrate = (stars) => {
  const tier = TIERS[Math.max(1, Math.min(3, stars | 0))];
  const f = frame();
  try {
    banner(tier, f);
    // Bubbles rise from along the bottom of the board.
    for (let i = 0; i < tier.bubbles; i++) {
      const x = f.x + (i / Math.max(1, tier.bubbles - 1) - 0.5) * f.w * 0.9;
      Q.game.wait(i * 70).then(() => S.bubbleBurst(x, f.y - f.w * 0.45, 170, f.cs * 1.8, 5));
    }
    // Shell confetti: gem shards thrown up from the board.
    for (let i = 0; i < tier.confetti; i++) {
      const x = f.x + (Math.random() - 0.5) * f.w * 0.8, y = f.y + (Math.random() - 0.5) * f.w * 0.5;
      Q.game.wait(150 + i * 110).then(() => { S.shards(x, y, 176, i % 5, f.cs * 1.7, 14); S.glow(x, y, 174, f.cs * 2, 0xfff1c4, 400, { opacity: 0.7 }); });
    }
    for (let i = 0; i < tier.rings; i++) Q.game.wait(i * 260).then(() => S.ring(f.x, f.y, 176, f.w * (0.8 + i * 0.3), i % 2 ? 0x9eefff : 0xffe28a, 800));
    for (let i = 0; i < tier.fireworks; i++) {
      const x = f.x + (Math.random() - 0.5) * f.w * 1.1, y = f.y + (Math.random() * 0.9 - 0.2) * f.w * 0.6;
      firework(x, y, f, 300 + i * 230);
    }
    if (stars >= 3) {
      flyingStars(f);
      S.glow(f.x, f.y, 170, f.w * 1.7, 0xfff1c4, 1500, { from: 0.4, to: 1.3, opacity: 0.6 });   // sunburst
      Snd.play('whoosh', { rate: 0.85 });
    }
    // A rising chime: one note for one star, an arpeggio for three.
    tier.notes.forEach((rate, i) => Q.game.wait(120 + i * 170).then(() => Snd.play('chime', { rate })));
    window.JaniceAnim?.react(tier.pose);
    Q.U.say?.(tier.line, 3600, stars >= 2 ? 'cheer' : null);
  } catch (e) { console.warn('celebration', e); }
  return tier.hold;
};
/** Power Boom: five or more pieces connected. Shockwaves, sparks, a board shake and a deep thump. */
Q.powerBoom = (x, y, bonus) => {
  try {
    const cs = B.cs || 60;
    Snd.play('thump', { rate: 0.7, vol: 1, vary: 0 }); Snd.play('crunch', { rate: 0.8, vol: 0.9 }); Snd.duck(0.9);
    S.glow(x, y, 150, cs * 7, 0xfff1c4, 700, { from: 0.2, to: 1.3, opacity: 1 });
    S.glow(x, y, 148, cs * 4.5, 0xff9a3c, 600, { from: 0.3, to: 1.2, opacity: 0.9 });
    for (let i = 0; i < 3; i++) Q.game.wait(i * 110).then(() => S.ring(x, y, 152, cs * (4 + i * 2.2), i === 1 ? 0x9eefff : 0xffd24a, 620));
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2, r = cs * (1.5 + Math.random() * 1.5);
      Q.game.wait(Math.random() * 180).then(() => S.spark(x + Math.cos(a) * r, y + Math.sin(a) * r, 160, cs * 1.1, 560));
    }
    // words
    const px = Math.round(cs * 0.85), t = S.textSprite('POWER BOOM!', px, '#ffb23a'); const w = t.userData.w, h = t.userData.h;
    t.position.set(x, y + cs * 0.4, 185); t.renderOrder = 22; S.fxRoot.add(t);
    Q.game.add(1300, (e) => {
      const pop = e < 0.15 ? Q.Ease.outBackBig(e / 0.15) : 1, k = pop * (1 + 0.04 * Math.sin(e * 30));
      t.scale.set(w * k, h * k, 1); t.position.y = y + cs * (0.4 + 0.8 * Q.Ease.outQuad(e)); t.material.opacity = e < 0.7 ? 1 : 1 - (e - 0.7) / 0.3;
    }, { ease: Q.Ease.linear }).then(() => { S.fxRoot.remove(t); t.userData.dispose(); });
    if (bonus) Q.game.wait(250).then(() => S.floatText(x, y - cs * 0.8, '+' + Q.fmt(bonus), Math.round(cs * 0.55), '#ffe28a'));
    // board shake
    const g = B.group, x0 = g.position.x, y0 = g.position.y;
    Q.game.add(420, (e) => { const a = (1 - e) * cs * 0.12; g.position.x = x0 + Math.sin(e * 60) * a; g.position.y = y0 + Math.cos(e * 47) * a; }, { ease: Q.Ease.linear })
      .then(() => { g.position.x = x0; g.position.y = y0; });
    window.JaniceAnim?.react('cheer');
    if (Math.random() < 0.6) Q.U.say?.(['Power Boom!', 'Kaboom! Five in a row!', 'What a blast!'][Math.floor(Math.random() * 3)], 1400);
    Q.vrPulse?.(0.9, 180);
  } catch (e) { console.warn('power boom', e); }
};
})();
