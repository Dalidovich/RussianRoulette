let ctx = null;
let master = null;
let enabled = true;
let ambientNodes = null;
let noiseBuffer = null;
let heartTimer = null;

const SINK_KEY = 'baraban.sink';
const CHOSEN_KEY = 'baraban.sinkChosen';
let sinkId = localStorage.getItem(SINK_KEY) || '';
let outputChosen = localStorage.getItem(CHOSEN_KEY) === '1' || !supportsOutputSelection();
let sinkReady = false;

function audible() {
  return enabled && outputChosen && sinkReady;
}

function updateGain() {
  if (master) master.gain.setTargetAtTime(audible() ? 0.7 : 0, ctx.currentTime, 0.05);
}

function ensure() {
  if (ctx) return ctx;
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  master = ctx.createGain();
  master.gain.value = 0;
  const comp = ctx.createDynamicsCompressor();
  master.connect(comp);
  comp.connect(ctx.destination);
  const len = ctx.sampleRate * 2;
  noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  applySink();
  return ctx;
}

export function supportsOutputSelection() {
  return typeof AudioContext !== 'undefined' && 'setSinkId' in AudioContext.prototype;
}

async function applySink() {
  if (!ctx) return;
  sinkReady = false;
  updateGain();
  if (supportsOutputSelection()) {
    try {
      await ctx.setSinkId(sinkId);
    } catch {
      sinkId = '';
      outputChosen = false;
      localStorage.removeItem(SINK_KEY);
      localStorage.removeItem(CHOSEN_KEY);
      await ctx.setSinkId('').catch(() => {});
    }
  }
  sinkReady = true;
  updateGain();
}

export function isOutputChosen() {
  return outputChosen;
}

export async function listOutputDevices() {
  let devices = await navigator.mediaDevices.enumerateDevices();
  let outputs = devices.filter((d) => d.kind === 'audiooutput');
  if (outputs.length && outputs.every((d) => !d.label)) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      for (const track of stream.getTracks()) track.stop();
      devices = await navigator.mediaDevices.enumerateDevices();
      outputs = devices.filter((d) => d.kind === 'audiooutput');
    } catch {
      return outputs;
    }
  }
  return outputs;
}

export function currentOutputId() {
  return sinkId;
}

export async function setOutputDevice(id) {
  sinkId = id === 'default' ? '' : id || '';
  outputChosen = true;
  localStorage.setItem(CHOSEN_KEY, '1');
  if (sinkId) localStorage.setItem(SINK_KEY, sinkId);
  else localStorage.removeItem(SINK_KEY);
  ensure();
  await applySink();
}

export function unlockAudio() {
  ensure();
  if (ctx.state === 'suspended') ctx.resume();
}

export function setEnabled(on) {
  enabled = on;
  updateGain();
}

export function isEnabled() {
  return enabled;
}

function noise(duration, { type = 'bandpass', freq = 2000, q = 1, gain = 0.5, attack = 0.001, decay = duration, delay = 0, endFreq = null } = {}) {
  const c = ensure();
  const t0 = c.currentTime + delay;
  const src = c.createBufferSource();
  src.buffer = noiseBuffer;
  src.loop = true;
  const filter = c.createBiquadFilter();
  filter.type = type;
  filter.frequency.setValueAtTime(freq, t0);
  if (endFreq) filter.frequency.exponentialRampToValueAtTime(endFreq, t0 + duration);
  filter.Q.value = q;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + decay);
  src.connect(filter);
  filter.connect(g);
  g.connect(master);
  src.start(t0, Math.random());
  src.stop(t0 + duration + 0.05);
}

function tone(freq, duration, { type = 'sine', gain = 0.3, attack = 0.005, endFreq = null, delay = 0 } = {}) {
  const c = ensure();
  const t0 = c.currentTime + delay;
  const osc = c.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, t0 + duration);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(g);
  g.connect(master);
  osc.start(t0);
  osc.stop(t0 + duration + 0.05);
}

export const sfx = {
  click() {
    if (!enabled) return;
    noise(0.05, { type: 'highpass', freq: 3500, gain: 0.6, decay: 0.04 });
    tone(1800, 0.03, { type: 'square', gain: 0.08 });
    noise(0.12, { type: 'bandpass', freq: 900, q: 4, gain: 0.25, decay: 0.1, delay: 0.02 });
  },
  cock() {
    if (!enabled) return;
    noise(0.04, { type: 'highpass', freq: 2500, gain: 0.35, decay: 0.03 });
    noise(0.05, { type: 'bandpass', freq: 1400, q: 3, gain: 0.4, decay: 0.05, delay: 0.09 });
  },
  spin(duration = 1.1) {
    if (!enabled) return;
    let tt = 0;
    let gap = 0.03;
    while (tt < duration) {
      noise(0.02, { type: 'highpass', freq: 4000, gain: 0.25, decay: 0.015, delay: tt });
      tt += gap;
      gap *= 1.12;
    }
  },
  ratchet() {
    if (!enabled) return;
    noise(0.03, { type: 'highpass', freq: 3000, gain: 0.4, decay: 0.025 });
    noise(0.03, { type: 'highpass', freq: 3500, gain: 0.25, decay: 0.02, delay: 0.06 });
  },
  shot() {
    if (!enabled) return;
    noise(0.9, { type: 'lowpass', freq: 6000, endFreq: 300, gain: 1.0, attack: 0.002, decay: 0.8 });
    noise(0.2, { type: 'highpass', freq: 1500, gain: 0.8, decay: 0.15 });
    tone(110, 0.5, { type: 'sine', gain: 0.9, endFreq: 35 });
    tone(60, 0.7, { type: 'triangle', gain: 0.6, endFreq: 25 });
    noise(1.6, { type: 'bandpass', freq: 500, q: 0.7, gain: 0.15, attack: 0.1, decay: 1.5, delay: 0.1 });
  },
  ringing() {
    if (!enabled) return;
    tone(3800, 2.8, { gain: 0.06, attack: 0.05 });
    tone(3815, 2.8, { gain: 0.04, attack: 0.05 });
  },
  misfire() {
    if (!enabled) return;
    noise(0.12, { type: 'bandpass', freq: 600, q: 2, gain: 0.6, decay: 0.1 });
    tone(220, 0.15, { type: 'square', gain: 0.08, endFreq: 120 });
  },
  heartbeat() {
    if (!enabled) return;
    tone(55, 0.18, { gain: 0.6, endFreq: 40 });
    tone(50, 0.2, { gain: 0.45, endFreq: 38, delay: 0.22 });
  },
  coin() {
    if (!enabled) return;
    tone(1568, 0.25, { type: 'triangle', gain: 0.15 });
    tone(2093, 0.35, { type: 'triangle', gain: 0.12, delay: 0.07 });
  },
  card() {
    if (!enabled) return;
    noise(0.15, { type: 'bandpass', freq: 3000, endFreq: 1200, q: 1, gain: 0.2, attack: 0.02, decay: 0.14 });
  },
  draw() {
    if (!enabled) return;
    noise(0.08, { type: 'bandpass', freq: 4000, q: 2, gain: 0.08, attack: 0.01, decay: 0.07 });
  },
  hover() {
    if (!enabled) return;
    tone(900, 0.04, { type: 'square', gain: 0.025 });
  },
  select() {
    if (!enabled) return;
    tone(660, 0.08, { type: 'square', gain: 0.05 });
    tone(990, 0.1, { type: 'square', gain: 0.04, delay: 0.06 });
  },
  error() {
    if (!enabled) return;
    tone(140, 0.18, { type: 'sawtooth', gain: 0.08 });
  },
  heal() {
    if (!enabled) return;
    tone(523, 0.3, { type: 'triangle', gain: 0.12 });
    tone(659, 0.3, { type: 'triangle', gain: 0.12, delay: 0.1 });
    tone(784, 0.4, { type: 'triangle', gain: 0.12, delay: 0.2 });
  },
  sting() {
    if (!enabled) return;
    tone(98, 1.5, { type: 'sawtooth', gain: 0.12, attack: 0.02 });
    tone(103.8, 1.5, { type: 'sawtooth', gain: 0.1, attack: 0.02 });
    tone(146.8, 1.5, { type: 'sawtooth', gain: 0.06, attack: 0.02 });
  },
  victory() {
    if (!enabled) return;
    [392, 523, 659, 784].forEach((f, i) => tone(f, 0.5, { type: 'triangle', gain: 0.12, delay: i * 0.12 }));
  },
  defeat() {
    if (!enabled) return;
    [220, 196, 174, 130].forEach((f, i) => tone(f, 0.7, { type: 'sawtooth', gain: 0.07, delay: i * 0.25 }));
  },
};

export function startAmbient() {
  const c = ensure();
  if (ambientNodes) return;
  const g = c.createGain();
  g.gain.value = 0.0001;
  g.gain.exponentialRampToValueAtTime(0.12, c.currentTime + 3);
  g.connect(master);
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 220;
  lp.connect(g);
  const oscs = [41.2, 61.7, 82.4].map((f, i) => {
    const o = c.createOscillator();
    o.type = i === 0 ? 'sawtooth' : 'triangle';
    o.frequency.value = f;
    o.detune.value = (Math.random() - 0.5) * 12;
    o.connect(lp);
    o.start();
    return o;
  });
  const lfo = c.createOscillator();
  lfo.frequency.value = 0.07;
  const lfoGain = c.createGain();
  lfoGain.gain.value = 80;
  lfo.connect(lfoGain);
  lfoGain.connect(lp.frequency);
  lfo.start();
  const hiss = c.createBufferSource();
  hiss.buffer = noiseBuffer;
  hiss.loop = true;
  const hissF = c.createBiquadFilter();
  hissF.type = 'bandpass';
  hissF.frequency.value = 1200;
  hissF.Q.value = 0.5;
  const hissG = c.createGain();
  hissG.gain.value = 0.05;
  hiss.connect(hissF);
  hissF.connect(hissG);
  hissG.connect(g);
  hiss.start();
  ambientNodes = { g, oscs, lfo, hiss };
  const crackle = () => {
    if (!ambientNodes) return;
    if (enabled && Math.random() < 0.6) noise(0.02, { type: 'highpass', freq: 5000, gain: 0.05 + Math.random() * 0.08, decay: 0.015 });
    setTimeout(crackle, 200 + Math.random() * 1400);
  };
  crackle();
}

export function setTension(p) {
  if (heartTimer) {
    clearTimeout(heartTimer);
    heartTimer = null;
  }
  if (p < 0.3) return;
  const interval = p >= 0.99 ? 520 : p >= 0.5 ? 750 : 1050;
  const beat = () => {
    sfx.heartbeat();
    heartTimer = setTimeout(beat, interval);
  };
  beat();
}

export function stopTension() {
  setTension(0);
}
