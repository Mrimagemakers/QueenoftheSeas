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
const speech=window.speechSynthesis;
const choices=()=> (speech?.getVoices()||[]).filter(v=>/^en[-_]/i.test(v.lang));
let preferred='';
try {preferred=localStorage.getItem('millerVoice')||'';} catch{}
window.millerVoice=()=>{
 const list=choices();
 return list.find(v=>v.voiceURI===preferred)||['Ava','Aria','Jenny','Samantha','Zira','Joanna','Karen','Google US English','Female'].map(n=>list.find(v=>v.name.includes(n))).find(Boolean);
};
let active;
const audio={paused:true,onended:null};
function listen(){
 if(active){stop();return Promise.resolve(false);}
 if(!speech)return Promise.reject();
 window.JaniceGuide?.stop();
 const line=active=new SpeechSynthesisUtterance("Welcome to Queen of the Seas! I'm Doctor Janice Miller, marine biologist and your guide. See that shimmer just beyond the coral? That's where our first expedition begins. Pick the glowing expedition, and let's dive in!");
 line.lang='en-US';const v=window.millerVoice();if(v)line.voice=v;
 line.rate=.95;audio.paused=false;
 line.onend=line.onerror=()=>{if(active===line){active=null;audio.paused=true;audio.onended?.();}};
 speech.speak(line);return Promise.resolve(true);
}
function stop(){if(active){active=null;audio.paused=true;speech.cancel();audio.onended?.();}}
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
  const film=document.createElement('video');
  film.src='assets/miller-dive.mp4';film.controls=true;film.playsInline=true;film.preload='none';
  film.poster='assets/bg_coral_crown_bay.webp';film.style.cssText='width:100%;aspect-ratio:16/9;object-fit:contain;background:#03142a;border-radius:14px';
  film.setAttribute('aria-label','Queen of the Seas trailer');
  film.onplay=()=>{stop();window.JaniceGuide?.stop();};
  dialog.addEventListener('close',()=>film.pause());
  const menu=document.createElement('select');menu.style.cssText='max-width:100%;padding:7px;color:#062438;background:white;border-radius:8px';
  const refresh=()=>{menu.replaceChildren(new Option('Automatic • prefer female voice',''));for(const v of choices())menu.add(new Option(v.name,v.voiceURI));menu.value=preferred;};
  menu.onchange=()=>{stop();window.JaniceGuide?.stop();preferred=menu.value;try{localStorage.setItem('millerVoice',preferred);}catch{}};
  refresh();speech?.addEventListener('voiceschanged',refresh);
  const label=document.createElement('label');label.append('Narrator on this device ',menu);
  dialog.append(film,label);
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
    film.pause(); listen().then(on => { voice.textContent = on ? 'Stop introduction' : 'Play introduction'; })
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
    // No live text-to-speech in the headset: it drops frames on Quest (VRC.Quest.Performance.1).
    ['Rotate left', 'Rotate right', 'Next topic', 'Close'].forEach((label, i) => {
      const x = i * 240;
      g.strokeStyle = '#56848b';
      if (i) { g.beginPath(); g.moveTo(x, 410); g.lineTo(x, 500); g.stroke(); }
      g.fillStyle = i < 2 && !getModel() ? '#9db0b4' : '#fff1bf';
      g.fillText(label, x + 120, 466);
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
    const button = Math.min(3, Math.floor(uv.x * 4));
    if (button < 2) rotate(getModel(), button ? -1 : 1);
    else if (button === 2) { page = (page + 1) % sections.length; draw(); }
    else if (button === 99) {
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
