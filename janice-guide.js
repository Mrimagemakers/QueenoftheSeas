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
  // Live text-to-speech stalls frames in a Quest headset (VRC.Quest.Performance.1): captions only in VR/AR.
  if (window.QOS.S?.renderer?.xr?.isPresenting) return;
  stop();
  const line = new SpeechSynthesisUtterance(text);
  voice = window.millerVoice();
  if (voice) line.voice = voice;
  line.lang = voice?.lang || 'en-US';
  line.rate = 0.94;
  line.onend = line.onerror = () => { if (utterance === line) utterance = null; };
  utterance = line;
  speech.speak(line);
}

function renderPortrait(button){
 const img=button.querySelector('img');
 if(img){img.hidden=false;img.style.objectFit='cover';img.style.transform='scale(1.65)';img.style.transformOrigin='50% 25%';button.style.overflow='hidden';}
}
document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
window.JaniceGuide = { say, stop, renderPortrait };
})();
