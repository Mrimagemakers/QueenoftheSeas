/* Janice's spoken guidance and lightweight browser portrait. */
(() => {
'use strict';
const T = window.THREE;
const speech = window.speechSynthesis;
let utterance, voice, portrait, portraitPending;

function stop() {
  if (!utterance) return;
  utterance = null;
  speech.cancel();
}

function say(text) {
  if (!speech || !window.SpeechSynthesisUtterance || !window.QOS.Snd.on || window.JaniceProfile.isSpeaking()) return;
  stop();
  const line = new SpeechSynthesisUtterance(text);
  voice ||= speech.getVoices().find(option => option.default && /^en\b/i.test(option.lang))
    || speech.getVoices().find(option => /^en\b/i.test(option.lang));
  if (voice) line.voice = voice;
  line.lang = voice?.lang || 'en-US';
  line.rate = 0.94;
  line.onend = line.onerror = () => { if (utterance === line) utterance = null; };
  utterance = line;
  speech.speak(line);
}

function renderPortrait(button) {
  if (portrait || portraitPending) return;
  portraitPending = true;
  window.loadJaniceModel(1).then(model => {
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(30, 1, 0.1, 10);
    camera.position.set(0, 0.85, 0.72);
    camera.lookAt(0, 0.82, 0);
    const fill = new T.HemisphereLight(0xfff1dd, 0x547a97, 2.2);
    const key = new T.DirectionalLight(0xffead4, 2);
    key.position.set(2, 3, 3);
    scene.add(model, fill, key);
    const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
    try {
      renderer.setSize(192, 192, false);
      renderer.render(scene, camera);
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 192;
      canvas.getContext('2d').drawImage(renderer.domElement, 0, 0);
      canvas.className = 'janice-model-portrait';
      canvas.setAttribute('aria-hidden', 'true');
      button.querySelector('img').hidden = true;
      button.prepend(canvas);
      portrait = canvas;
    } finally {
      renderer.dispose();
      renderer.forceContextLoss();
    }
  }).catch(() => {}).finally(() => { portraitPending = false; });
}

document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
window.JaniceGuide = { say, stop, renderPortrait };
})();
