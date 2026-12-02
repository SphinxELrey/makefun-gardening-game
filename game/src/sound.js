// Sunnypatch Garden — sound, made of pure code.
// One file, one job: short effects for every garden action and a soft
// music loop underneath, all from the WebAudio oscillator — no audio files.

let ctx = null;
let master = null;
let musicTimer = null;
let muted = false;
let chordStep = 0;

// Warm chords the loop walks through, one every 8 seconds.
const CHORDS = [
  [261.63, 329.63, 392.0],   // C major
  [220.0, 261.63, 329.63],   // A minor
  [174.61, 220.0, 261.63],   // F major
  [196.0, 246.94, 293.66],   // G major
];
// A pentatonic ladder for the sparse melody.
const SCALE = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];

function ensure() {
  if (ctx) return true;
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0.06;
    master.connect(ctx.destination);
    return true;
  } catch {
    return false;
  }
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = value ? 0 : 0.06;
}

export function isMuted() {
  return muted;
}

function tone(freq, at, dur, type, vol) {
  if (!ctx || muted) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0, ctx.currentTime + at);
  gain.gain.linearRampToValueAtTime(vol, ctx.currentTime + at + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + dur);
  osc.connect(gain);
  gain.connect(master);
  osc.start(ctx.currentTime + at);
  osc.stop(ctx.currentTime + at + dur + 0.05);
}

function noise(at, dur, vol, cutoff) {
  if (!ctx || muted) return;
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = cutoff;
  const gain = ctx.createGain();
  gain.gain.value = vol;
  src.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  src.start(ctx.currentTime + at);
}

// Every garden action gets its own small voice.
export const sfx = {
  plant() {
    if (!ensure()) return;
    tone(392.0, 0, 0.18, 'sine', 0.5);
    tone(523.25, 0.07, 0.2, 'sine', 0.4);
  },
  till() {
    if (!ensure()) return;
    noise(0, 0.16, 0.5, 900);
    tone(180, 0, 0.12, 'triangle', 0.3);
  },
  water() {
    if (!ensure()) return;
    noise(0, 0.35, 0.4, 1400);
    tone(659.25, 0.28, 0.15, 'sine', 0.25);
  },
  harvest() {
    if (!ensure()) return;
    tone(523.25, 0, 0.14, 'triangle', 0.5);
    tone(659.25, 0.09, 0.14, 'triangle', 0.5);
    tone(783.99, 0.18, 0.24, 'triangle', 0.5);
  },
  coin() {
    if (!ensure()) return;
    tone(1046.5, 0, 0.12, 'sine', 0.4);
    tone(1318.5, 0.08, 0.2, 'sine', 0.35);
  },
  shoo() {
    if (!ensure()) return;
    tone(880, 0, 0.1, 'square', 0.15);
    tone(1174.66, 0.08, 0.14, 'square', 0.12);
  },
  weed() {
    if (!ensure()) return;
    noise(0, 0.12, 0.4, 700);
    tone(330, 0.05, 0.12, 'sine', 0.3);
  },
  refill() {
    if (!ensure()) return;
    tone(392.0, 0, 0.12, 'sine', 0.35);
    tone(523.25, 0.1, 0.12, 'sine', 0.35);
    tone(659.25, 0.2, 0.18, 'sine', 0.35);
  },
  dayEnd() {
    if (!ensure()) return;
    tone(523.25, 0, 0.3, 'sine', 0.35);
    tone(392.0, 0.25, 0.4, 'sine', 0.3);
    tone(329.63, 0.5, 0.5, 'sine', 0.3);
  },
  rain() {
    if (!ensure()) return;
    // A soft patter as the rain sets in over the beds.
    noise(0, 1.4, 0.28, 2600);
    tone(880, 0.2, 0.2, 'sine', 0.12);
    tone(1174.66, 0.5, 0.25, 'sine', 0.1);
  },
  pest() {
    if (!ensure()) return;
    tone(220, 0, 0.15, 'sawtooth', 0.12);
    tone(233, 0.12, 0.15, 'sawtooth', 0.12);
  },
  click() {
    if (!ensure()) return;
    tone(660, 0, 0.06, 'sine', 0.25);
  },
};

// The music loop: a warm chord pad, a sparse pentatonic melody, and the
// soft rush of the pond. It starts only after the first user gesture.
export function startMusic() {
  if (!ensure() || musicTimer) return;
  if (ctx.state === 'suspended') ctx.resume();
  const step = () => {
    if (muted) return;
    const chord = CHORDS[chordStep % CHORDS.length];
    chordStep++;
    chord.forEach((f) => tone(f, 0, 7.5, 'sine', 0.10));
    // Two or three melody notes, wandering up the scale.
    const notes = 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < notes; i++) {
      const f = SCALE[Math.floor(Math.random() * SCALE.length)];
      tone(f, 1 + i * 2.4 + Math.random(), 1.6, 'triangle', 0.12);
    }
    noise(0, 7.5, 0.05, 420);
  };
  step();
  musicTimer = setInterval(step, 8000);
}
