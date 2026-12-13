// Tiny synthesized sound effects — no audio files, everything is WebAudio.
let ctx = null;
let enabled = true;

export function setSound(on) { enabled = on; }
export function soundOn() { return enabled; }

function tone(freq, dur, type = "sine", gain = 0.08, slide = 0, delay = 0) {
  if (!enabled) return;
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  } catch { /* audio is optional */ }
}

export const sfx = {
  select: () => tone(660, 0.07, "triangle", 0.05),
  move: () => { tone(300, 0.09, "triangle", 0.04, 120); tone(420, 0.09, "triangle", 0.035, 80, 0.08); },
  hit: () => { tone(180, 0.16, "sawtooth", 0.09, -110); tone(90, 0.2, "square", 0.06, -40); },
  miss: () => tone(900, 0.14, "sine", 0.05, -520),
  heal: () => { tone(523, 0.16, "sine", 0.06); tone(784, 0.22, "sine", 0.06, 0, 0.12); },
  nova: () => { tone(140, 0.4, "sawtooth", 0.1, 260); tone(70, 0.45, "square", 0.07, 60); },
  death: () => tone(320, 0.5, "triangle", 0.09, -240),
  level: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.16, "triangle", 0.06, 0, i * 0.09)),
  turn: () => { tone(392, 0.14, "triangle", 0.06); tone(587, 0.2, "triangle", 0.06, 0, 0.13); },
  win: () => [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, 0.3, "triangle", 0.07, 0, i * 0.14)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.34, "triangle", 0.07, 0, i * 0.17)),
};
