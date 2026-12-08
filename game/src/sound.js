// Tiny generated match sounds: whistle, kick thump and a crowd swell.
// Everything is synthesized with WebAudio — no audio files, no network.

let ctx = null;

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type, gain, slideTo) {
  const ac = audio();
  if (!ac) return;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ac.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
  g.gain.setValueAtTime(gain, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
  osc.connect(g).connect(ac.destination);
  osc.start();
  osc.stop(ac.currentTime + dur);
}

function noiseBurst(dur, gain, filterFreq) {
  const ac = audio();
  if (!ac) return;
  const len = Math.floor(ac.sampleRate * dur);
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  const g = ac.createGain();
  g.gain.setValueAtTime(gain, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
  src.connect(filter).connect(g).connect(ac.destination);
  src.start();
}

export function playEventSound(type) {
  if (type === 'kickoff' || type === 'restart') tone(2200, 0.18, 'square', 0.05);
  else if (type === 'fulltime') {
    tone(2200, 0.5, 'square', 0.06);
    setTimeout(() => tone(2200, 0.6, 'square', 0.06), 220);
  } else if (type === 'shot' || type === 'pass' || type === 'through') tone(140, 0.09, 'sine', 0.12, 60);
  else if (type === 'goal') {
    noiseBurst(1.1, 0.16, 900);
    tone(523, 0.22, 'triangle', 0.07);
    setTimeout(() => tone(659, 0.22, 'triangle', 0.07), 120);
    setTimeout(() => tone(784, 0.3, 'triangle', 0.07), 240);
  } else if (type === 'save' || type === 'block' || type === 'post') tone(320, 0.12, 'triangle', 0.08, 180);
  else if (type === 'tackle') noiseBurst(0.12, 0.08, 500);
}
