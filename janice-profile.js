/* Janice’s profile, shared by the browser and immersive scenes. */
(() => {
'use strict';
const sections = [
  [
    "Biography",
    "Dr. Janice Miller is a marine biologist and the guide in Queen of the Seas. She leads expeditions through underwater habitats, records field notes, and helps players uncover the ocean’s treasures."
  ],
  [
    "Coloring Odyssey",
    "Underwater Adventure: A Deep Sea Coloring Odyssey invites readers to bring the underwater world to life with color. Queen of the Seas continues that exploration through Janice’s expeditions."
  ],
  [
    "Game objectives",
    "Campaign: match gems, meet each expedition’s goal, and restore ocean habitats. Treasure Dive: collect reef relics, activate the wreck’s seals in order, and evade the vault’s eel patrol. Recover all three bonus pearls and finish within 45 seconds for gold."
  ]
];
let audio;
function listen() {
  if (!audio) audio = new Audio('https://v3b.fal.media/files/b/0ab55d96/Tq2lVRZJQM7yAJf3305T0_output.mp3');
  if (!audio.paused) { audio.pause(); audio.currentTime = 0; return Promise.resolve(false); }
  window.JaniceGuide?.stop();
  return audio.play().then(() => true);
}
function stop() {
  if (!audio) return;
  audio.pause();
  audio.currentTime = 0;
}
const rotate = (model, direction) => {
  if (model) model.rotation.y += direction * Math.PI / 6;
};
function bind(button, model) {
  if (!button) return;
  const dialog = document.createElement('dialog');
  dialog.className = 'janice-profile';
  dialog.setAttribute('aria-labelledby', 'janice-profile-title');
  const title = document.createElement('h2');
  title.id = 'janice-profile-title';
  title.textContent = 'Dr. Janice Miller';
  dialog.append(title);
  for (const [heading, body] of sections) {
    const h = document.createElement('h3'), p = document.createElement('p');
    h.textContent = heading;
    p.textContent = body;
    dialog.append(h, p);
  }
  const link = document.createElement('a');
  link.href = 'https://www.amazon.com/dp/B0CJ4KN1B2/';
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.textContent = 'View the coloring book';
  dialog.append(link);
  const actions = document.createElement('div');
  actions.className = 'janice-profile-actions';
  function action(label, fn) {
    const control = document.createElement('button');
    control.type = 'button';
    control.textContent = label;
    control.onclick = fn;
    actions.append(control);
    return control;
  }
  let left, right;
  if (model) {
    left = action('Rotate left', () => rotate(model(), 1));
    right = action('Rotate right', () => rotate(model(), -1));
  }
  const voice = action('Play introduction', () => {
    listen().then(on => { voice.textContent = on ? 'Stop introduction' : 'Play introduction'; })
      .catch(() => { voice.textContent = 'Audio unavailable · retry'; });
    audio.onended = () => { voice.textContent = 'Play introduction'; };
  });
  action('Close', () => dialog.close());
  dialog.append(actions);
  const transcript = document.createElement('details');
  const summary = document.createElement('summary'), words = document.createElement('p');
  summary.textContent = 'Introduction transcript';
  words.textContent = "I’m Doctor Janice Miller, a marine biologist and your guide beneath the waves. In Underwater Adventure: A Deep Sea Coloring Odyssey, the ocean is yours to bring to life, one page at a time. Here in Queen of the Seas, match gems to meet expedition goals and restore ocean habitats. In Treasure Dive, recover the reef relics, open the wreck’s seals in order, and slip past the vault’s eel patrol. Grab all three bonus pearls and finish within forty-five seconds for gold. Ready to dive?";
  transcript.append(summary, words);
  dialog.append(transcript);
  dialog.addEventListener('close', () => { stop(); voice.textContent = 'Play introduction'; });
  document.body.append(dialog);
  button.onclick = () => {
    if (left) left.disabled = right.disabled = !model();
    if (!dialog.open) dialog.showModal();
  };
  return dialog;
}
function immersive(target, getModel) {
  const T = window.THREE;
  const canvas = document.createElement('canvas');
  canvas.width = 960; canvas.height = 512;
  const g = canvas.getContext('2d');
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  const mesh = new T.Mesh(new T.PlaneGeometry(1.35, 0.72), new T.MeshBasicMaterial({ map: tex, toneMapped: false, fog: false }));
  target.add(mesh);
  let page = 0, playing = false, open = false, audioError = false;
  function draw() {
    g.fillStyle = '#092836';
    g.fillRect(0, 0, 960, 512);
    g.strokeStyle = '#f2cd76';
    g.lineWidth = 6;
    g.strokeRect(4, 4, 952, 504);
    g.fillStyle = '#ffe4a3';
    g.font = 'bold 45px Georgia';
    g.fillText('Dr. Janice Miller', 40, 62);
    g.fillStyle = '#96e8e5';
    g.font = 'bold 32px sans-serif';
    g.fillText(sections[page][0], 40, 122);
    g.fillStyle = '#f5f5ed';
    g.font = '33px sans-serif';
    let line = '', y = 175;
    for (const word of sections[page][1].split(' ')) {
      if (g.measureText(line + ' ' + word).width > 875) {
        g.fillText(line, 40, y);
        line = word;
        y += 43;
      } else line += (line ? ' ' : '') + word;
    }
    g.fillText(line, 40, y);
    g.fillStyle = '#143e4e';
    g.fillRect(5, 406, 950, 100);
    g.textAlign = 'center';
    g.font = 'bold 28px sans-serif';
    ['Rotate left', 'Rotate right', 'Next topic', audioError ? 'Retry audio' : playing ? 'Stop voice' : 'Play voice', 'Close'].forEach((label, i) => {
      const x = i * 190;
      g.strokeStyle = '#56848b';
      if (i) { g.beginPath(); g.moveTo(x, 410); g.lineTo(x, 500); g.stroke(); }
      g.fillStyle = i < 2 && !getModel() ? '#9db0b4' : '#fff1bf';
      g.fillText(label, x + 99, 466);
    });
    g.textAlign = 'left';
    tex.needsUpdate = true;
  }
  function show(on) {
    const wasOpen = open;
    mesh.visible = open = on;
    if (!on) { if (wasOpen) stop(); playing = false; }
    else { page = 0; audioError = false; draw(); }
  }
  function select(uv) {
    if (!open || !uv || uv.y > 0.20) return;
    const button = Math.min(4, Math.floor(uv.x * 5));
    if (button < 2) rotate(getModel(), button ? -1 : 1);
    else if (button === 2) { page = (page + 1) % sections.length; draw(); }
    else if (button === 3) {
      audioError = false;
      listen().then(on => { if (!open && on) { stop(); return; } playing = on; draw(); })
        .catch(() => { audioError = true; draw(); });
      audio.onended = () => { playing = false; if (open) draw(); };
    } else show(false);
  }
  show(false);
  return { mesh, show, select, get open() { return open; } };
}
window.JaniceProfile = { bind, immersive, rotate, isSpeaking: () => !!audio && !audio.paused };
})();
