/** `npm run sfx`: every sound in the app, synthesised. No samples, no licences. */
import { mkdirSync, writeFileSync } from 'node:fs';

const RATE = 44100;
type Buf = Float32Array;
const secs = (s: number): Buf => new Float32Array(Math.ceil(s * RATE));

/** Struck wooden bar: a sine, a quick bright overtone, and a tiny knock. */
function marimba(b: Buf, at: number, freq: number, vol = 0.5, decay = 0.32) {
  const start = Math.floor(at * RATE);
  for (let i = 0; start + i < b.length; i++) {
    const t = i / RATE;
    const e = Math.exp(-t / decay);
    if (e < 0.0004) break;
    const attack = Math.min(1, t / 0.003);
    b[start + i] +=
      vol * attack * (Math.sin(2 * Math.PI * freq * t) * e + 0.28 * Math.sin(2 * Math.PI * freq * 3.93 * t) * Math.exp(-t / (decay * 0.22)) + 0.1 * Math.sin(2 * Math.PI * freq * 9.2 * t) * Math.exp(-t / 0.012));
  }
}

/** A pitch that slides: bubbles, drops, kisses. */
function slide(b: Buf, at: number, len: number, f0: number, f1: number, vol = 0.5, curve = 1) {
  const start = Math.floor(at * RATE);
  const n = Math.floor(len * RATE);
  let phase = 0;
  for (let i = 0; i < n && start + i < b.length; i++) {
    const u = i / n;
    phase += (2 * Math.PI * (f0 + (f1 - f0) * u ** curve)) / RATE;
    const env = Math.sin(Math.PI * Math.min(1, u * 6) * 0.5) * (1 - u) ** 1.6;
    b[start + i] += vol * env * Math.sin(phase);
  }
}

let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;

/** Soft filtered noise: paper, air, water. */
function hush(b: Buf, at: number, len: number, vol = 0.2, soft = 0.15, rise = 0.3) {
  const start = Math.floor(at * RATE);
  const n = Math.floor(len * RATE);
  let y = 0;
  for (let i = 0; i < n && start + i < b.length; i++) {
    const u = i / n;
    y += soft * (rnd() - y);
    b[start + i] += vol * y * (u < rise ? u / rise : ((1 - u) / (1 - rise)) ** 1.8) * 3;
  }
}

function room(b: Buf, wet = 0.16) {
  const src = b.slice();
  for (const [d, g] of [[0.031, 0.7], [0.053, 0.5], [0.083, 0.36], [0.127, 0.22]] as const) {
    const n = Math.floor(d * RATE);
    for (let i = n; i < b.length; i++) b[i] += src[i - n] * g * wet;
  }
}

/** `round`: it begins again where it ends, so nothing is faded out. */
function save(name: string, b: Buf, peak = 0.7, rate = RATE, round = false) {
  let max = 0;
  for (const v of b) max = Math.max(max, Math.abs(v));
  const g = max ? peak / max : 1;
  const fade = round ? 0 : Math.floor(0.012 * RATE);
  const out = Buffer.alloc(44 + b.length * 2);
  out.write('RIFF', 0); out.writeUInt32LE(36 + b.length * 2, 4); out.write('WAVEfmt ', 8);
  out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(1, 22); out.writeUInt32LE(rate, 24);
  out.writeUInt32LE(rate * 2, 28); out.writeUInt16LE(2, 32); out.writeUInt16LE(16, 34); out.write('data', 36); out.writeUInt32LE(b.length * 2, 40);
  for (let i = 0; i < b.length; i++) {
    const f = fade ? Math.min(1, (b.length - i) / fade) : 1;
    out.writeInt16LE(Math.round(Math.max(-1, Math.min(1, b[i] * g * f)) * 32767), 44 + i * 2);
  }
  writeFileSync(`assets/sfx/${name}.wav`, out);
  console.log(`${name.padEnd(12)} ${(b.length / rate).toFixed(2)}s ${(out.length / 1024).toFixed(0)} KB`);
}

const N = { C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880, B5: 987.77, C6: 1046.5, D6: 1174.7, E6: 1318.5, G6: 1568 };
mkdirSync('assets/sfx', { recursive: true });
let b: Buf;

b = secs(0.09); slide(b, 0, 0.07, 420, 980, 0.6); save('tap', b, 0.32);
b = secs(0.16); slide(b, 0, 0.12, 300, 860, 0.7, 1.6); save('pop', b, 0.5);
b = secs(0.34); slide(b, 0, 0.1, 760, 300, 0.5); slide(b, 0.075, 0.16, 320, 900, 0.7, 2); room(b); save('plop', b, 0.55);
b = secs(0.36); hush(b, 0, 0.2, 0.18, 0.35, 0.6); slide(b, 0.05, 0.15, 520, 1180, 0.4, 1.4); room(b); save('send', b, 0.45);
b = secs(0.6); marimba(b, 0, N.G5, 0.5, 0.2); marimba(b, 0.09, N.C6, 0.5, 0.26); room(b); save('receive', b, 0.55);
b = secs(0.32); slide(b, 0, 0.09, 900, 1500, 0.35); slide(b, 0.1, 0.13, 380, 1050, 0.8, 1.8); hush(b, 0.08, 0.07, 0.12, 0.5); room(b); save('kiss', b, 0.55);
b = secs(0.5); slide(b, 0, 0.15, 78, 46, 1); slide(b, 0.2, 0.17, 66, 40, 0.8); save('heartbeat', b, 0.85);
b = secs(0.26); hush(b, 0, 0.16, 0.5, 0.42, 0.18); save('paper', b, 0.35);
b = secs(0.55); hush(b, 0, 0.3, 0.45, 0.5, 0.1); slide(b, 0.02, 0.05, 240, 130, 0.6); hush(b, 0.24, 0.24, 0.35, 0.34, 0.4); save('seal', b, 0.45);
b = secs(0.9); [N.C5, N.E5, N.G5, N.C6].forEach((f, i) => marimba(b, i * 0.075, f, 0.45, 0.3)); room(b); save('yay', b, 0.6);
b = secs(1.7); [N.C5, N.E5, N.G5, N.C6, N.E6, N.G6].forEach((f, i) => marimba(b, i * 0.1, f, 0.42, 0.42)); marimba(b, 0.72, N.C6, 0.4, 0.55); marimba(b, 0.72, N.E6, 0.35, 0.55); marimba(b, 0.72, N.G6, 0.3, 0.55); room(b, 0.24); save('fanfare', b, 0.65);
b = secs(0.5); marimba(b, 0, N.E5, 0.4, 0.16); marimba(b, 0.12, N.C5, 0.4, 0.22); room(b); save('oops', b, 0.42);
b = secs(0.24); slide(b, 0, 0.14, 210, 120, 0.8); hush(b, 0, 0.06, 0.25, 0.4, 0.05); save('scoop', b, 0.6);
b = secs(0.5); marimba(b, 0, N.E6, 0.5, 0.16); marimba(b, 0.05, N.G6, 0.35, 0.2); room(b); save('sparkle', b, 0.42);
b = secs(0.9); marimba(b, 0, N.G5, 0.5, 0.28); marimba(b, 0.13, N.E6, 0.45, 0.4); room(b, 0.22); save('note_soft', b, 0.7);
b = secs(0.8); slide(b, 0, 0.08, 900, 1500, 0.3); slide(b, 0.09, 0.13, 380, 1050, 0.7, 1.8); marimba(b, 0.24, N.C6, 0.45, 0.3); room(b, 0.2); save('note_kiss', b, 0.7);
b = secs(1.4); [N.G5, N.C6, N.E6].forEach((f, i) => marimba(b, i * 0.17, f, 0.48, 0.5)); room(b, 0.24); save('note_home', b, 0.75);

/* Fireworks, heard from the other side of the bay: a whisper on the way up, a soft thump, and wool that crackles. */
b = secs(0.95); hush(b, 0, 0.85, 0.3, 0.55, 0.75); slide(b, 0.05, 0.8, 500, 1700, 0.12, 1.5); room(b, 0.3); save('rocket', b, 0.3);
b = secs(1.5); slide(b, 0, 0.3, 120, 42, 1); hush(b, 0, 0.75, 0.6, 0.1, 0.03);
for (let i = 0; i < 34; i++) hush(b, 0.24 + (i / 34) * 0.85 + Math.abs(rnd()) * 0.05, 0.022, 0.5 * (1 - i / 40), 0.9, 0.1);
room(b, 0.34); save('boom', b, 0.62);

/* Carrom: wood on wood, short and dry, and a man that drops into the net. Tug of war: a rope that creaks. Hand cricket: leather on a bat. */
b = secs(0.12); slide(b, 0, 0.03, 1900, 900, 0.7); slide(b, 0, 0.07, 620, 470, 0.6); hush(b, 0, 0.018, 0.5, 0.9, 0.05); save('tock', b, 0.5);
b = secs(0.42); slide(b, 0, 0.09, 260, 120, 0.9); hush(b, 0.05, 0.1, 0.3, 0.3, 0.1); slide(b, 0.13, 0.06, 190, 110, 0.45); slide(b, 0.22, 0.05, 170, 105, 0.22); save('drop', b, 0.6);
b = secs(0.5); slide(b, 0, 0.045, 1250, 520, 0.9); slide(b, 0.004, 0.13, 330, 210, 0.8); hush(b, 0, 0.03, 0.6, 0.8, 0.05); room(b, 0.26); save('bat', b, 0.62);
b = secs(0.62); slide(b, 0, 0.12, 300, 90, 0.7); hush(b, 0.02, 0.5, 0.7, 0.22, 0.12); for (let i = 0; i < 7; i++) slide(b, 0.12 + i * 0.055, 0.06, 420 + ((i * 53) % 5) * 90, 900 + ((i * 31) % 4) * 120, 0.16, 1.6); room(b, 0.2); save('splash', b, 0.6);

/* ------------------------------------------------ the waltz of the year */

/**
 * What plays while the show of the year runs: our own little waltz for a music box, sixteen bars that end where they
 * begin. The left hand rocks, the right hand sings. Written here, note by note.
 */
{
  const BEAT = 0.56;
  const long = 48 * BEAT;
  const w = new Float32Array(Math.round(long * RATE));
  const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);
  /** One tine of steel over a wooden box. What rings beyond the end is heard at the beginning. */
  const tine = (beat: number, m: number, vol: number, ring = 1.5) => {
    const start = Math.round(beat * BEAT * RATE);
    const f = hz(m);
    for (let i = 0; i < ring * 2.6 * RATE; i++) {
      const t = i / RATE;
      const e = Math.exp(-t / (ring * 0.42)) * Math.min(1, t / 0.0025);
      const v = Math.sin(2 * Math.PI * f * t) * e + 0.22 * Math.sin(2 * Math.PI * f * 2.003 * t) * e * Math.exp(-t * 3) + 0.13 * Math.sin(2 * Math.PI * f * 5.41 * t) * Math.exp(-t / 0.05) + 0.05 * Math.sin(2 * Math.PI * f * 9.1 * t) * Math.exp(-t / 0.014);
      w[(start + i) % w.length] += vol * v;
    }
  };
  // Bass, and the two notes above it, for every bar.
  const LEFT: [number, number, number][] = [
    [53, 60, 69], [52, 60, 67], [50, 57, 65], [46, 58, 65], [57, 60, 65], [55, 58, 67], [48, 58, 64], [48, 55, 64],
    [53, 60, 69], [52, 60, 67], [50, 57, 65], [46, 58, 65], [48, 60, 69], [48, 58, 64], [53, 60, 65], [48, 58, 64],
  ];
  LEFT.forEach(([low, mid, high], bar) => {
    tine(bar * 3, low, 0.34, 1.9);
    [[0.5, mid], [1, high], [1.5, mid], [2, high], [2.5, mid]].forEach(([b, m]) => tine(bar * 3 + b, m, 0.11, 0.9));
  });
  // Beat within the bar, note.
  const RIGHT: [number, number][][] = [
    [[0, 81], [1, 79], [1.5, 77], [2, 84]], [[0, 82], [2, 79]], [[0, 81], [1, 77], [1.5, 76], [2, 74]], [[0, 74], [1, 77]],
    [[0, 81], [1, 82], [1.5, 84], [2, 81]], [[0, 82], [1, 79], [2, 86]], [[0, 84], [1, 82], [2, 79]], [[0, 76], [1, 79], [2, 84]],
    [[0, 81], [1, 79], [1.5, 77], [2, 84]], [[0, 82], [2, 79]], [[0, 81], [1, 77], [1.5, 81], [2, 86]], [[0, 86], [1, 84], [1.5, 82], [2, 77]],
    [[0, 81], [1, 84], [2, 89]], [[0, 88], [1, 82], [2, 79]], [[0, 77]], [[1, 84], [1.5, 82], [2, 79]],
  ];
  RIGHT.forEach((bar, i) => bar.forEach(([b, m]) => {
    // No hand is a machine.
    const late = Math.abs(rnd()) * 0.018;
    tine(i * 3 + b + late, m, 0.42 + rnd() * 0.05, 1.7);
    if (b === 0) tine(i * 3 + late, m + 12, 0.07, 0.8);
  }));
  // A small room, that also goes round.
  const wet = new Float32Array(w.length);
  for (const [ms, g] of [[31, 0.2], [47, 0.16], [71, 0.12], [113, 0.09], [167, 0.06]]) {
    const d = Math.round((ms / 1000) * RATE);
    for (let i = 0; i < w.length; i++) wet[i] += g * w[(i - d + w.length) % w.length];
  }
  for (let i = 0; i < w.length; i++) w[i] += wet[i];
  // Half the rate is enough for a music box, and half as large.
  const half = new Float32Array(w.length >> 1);
  for (let i = 0; i < half.length; i++) half[i] = (w[2 * i] + w[2 * i + 1]) / 2;
  save('waltz', half, 0.62, RATE / 2, true);
}
