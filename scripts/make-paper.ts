/**
 * `npm run paper`: cotton paper, made the slow way. Pulp settles as a height
 * map, a few long fibres land on it, and one lamp from the top left throws tiny
 * shadows. Saved as a see-through layer, so it can lie on card of any colour.
 * Every texture tiles without a seam.
 */
import sharp from 'sharp';

const N = 512;
let seed = 11;
const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);

/** Noise that repeats every `p` cells across the tile. */
function noise(p: number, s: number) {
  const g = Float32Array.from({ length: p * p }, (_, i) => { const v = Math.sin((i + 1) * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); });
  return (x: number, y: number) => {
    const u = (x / N) * p, v = (y / N) * p, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
    const at = (q: number, r: number) => g[(((r % p) + p) % p) * p + (((q % p) + p) % p)];
    const sx = a * a * (3 - 2 * a), sy = b * b * (3 - 2 * b);
    return (at(i, j) * (1 - sx) + at(i + 1, j) * sx) * (1 - sy) + (at(i, j + 1) * (1 - sx) + at(i + 1, j + 1) * sx) * sy;
  };
}

function height(fibres: number, grain: number, tooth: number) {
  const h = new Float32Array(N * N);
  const layers = [[7, 0.16], [23, 0.12], [64, 0.20], [146, 0.30 * tooth], [256, 0.30 * grain]].map(([p, w], i) => [noise(p, i + 1), w] as const);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) h[y * N + x] = layers.reduce((a, [f, w]) => a + f(x, y) * w, 0);
  for (let k = 0; k < fibres; k++) {
    let x = rnd() * N, y = rnd() * N, a = rnd() * 6.283; const len = 14 + rnd() * 70, lift = 0.05 + rnd() * 0.13, bend = (rnd() - 0.5) * 0.10;
    for (let i = 0; i < len; i++) {
      a += bend + (rnd() - 0.5) * 0.12; x += Math.cos(a); y += Math.sin(a);
      const e = lift * Math.sin((Math.PI * i) / len); const px = ((Math.round(x) % N) + N) % N, py = ((Math.round(y) % N) + N) % N;
      h[py * N + px] += e; h[py * N + ((px + 1) % N)] += e * 0.45; h[((py + 1) % N) * N + px] += e * 0.45;
    }
  }
  return h;
}

/** Lit from the top left: bright slopes become white, shaded ones brown, flat ones nothing. */
async function save(name: string, h: Float32Array, k: { depth: number; shade: [number, number, number]; light: [number, number, number]; most: number; flecks?: number }) {
  const out = Buffer.alloc(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const at = (i: number, j: number) => h[((j + N) % N) * N + ((i + N) % N)];
    const d = (at(x + 1, y) - at(x - 1, y)) * 0.8 + (at(x, y + 1) - at(x, y - 1)); const v = Math.max(-1, Math.min(1, -d * k.depth));
    const c = v > 0 ? k.light : k.shade; const i = (y * N + x) * 4;
    out[i] = c[0]; out[i + 1] = c[1]; out[i + 2] = c[2]; out[i + 3] = Math.round(Math.abs(v) ** 0.9 * k.most * 255);
  }
  for (let f = 0; f < (k.flecks ?? 0); f++) { const x = Math.floor(rnd() * N), y = Math.floor(rnd() * N), i = (y * N + x) * 4, t = rnd(); out[i] = t < 0.5 ? 150 : 96; out[i + 1] = t < 0.5 ? 92 : 104; out[i + 2] = t < 0.5 ? 70 : 118; out[i + 3] = 60 + rnd() * 70; }
  const r = await sharp(out, { raw: { width: N, height: N, channels: 4 } }).png({ palette: true, colours: 128, compressionLevel: 9 }).toFile(`assets/paper/${name}@2x.png`);
  console.log(name, (r.size / 1024).toFixed(0), 'KB');
}

/**
 * The torn side of a slip of paper: a narrow white strip that is tinted like the
 * slip it belongs to. It repeats from top to bottom, so one picture does for
 * every message, however long.
 */
async function torn() {
  const [w, h, k] = [8 * 3, 256 * 3, 3];
  const jag = Array.from({ length: h }, (_, y) => {
    const u = (y / h) * 2 * Math.PI;
    const fine = noise(256, 9)((y / h) * N, 3) - 0.5, rough = noise(73, 5)((y / h) * N, 7) - 0.5;
    return (3.9 + 1.1 * Math.sin(3 * u + 0.4) + 0.7 * Math.sin(8 * u + 2.1) + 0.45 * Math.sin(19 * u) + rough * 2.3 + fine * 1.0) * k;
  });
  const out = Buffer.alloc(w * h * 4, 255);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out[(y * w + x) * 4 + 3] = Math.round(255 * Math.max(0, Math.min(1, jag[y] - x)));
  const r = await sharp(out, { raw: { width: w, height: h, channels: 4 } }).png({ compressionLevel: 9 }).toFile('assets/paper/torn@3x.png');
  console.log('torn', (r.size / 1024).toFixed(0), 'KB');
}

void (async () => {
  await torn();
  if (process.argv.includes('torn')) return;
  await save('cotton', height(900, 1, 1), { depth: 1.5, shade: [92, 58, 44], light: [255, 255, 255], most: 0.26, flecks: 150 });
  await save('card', height(260, 1.2, 1.5), { depth: 1.7, shade: [70, 40, 34], light: [255, 255, 255], most: 0.22 });
  await save('album', height(420, 1.1, 0.9), { depth: 1.25, shade: [0, 0, 0], light: [255, 232, 206], most: 0.13, flecks: 60 });
})();
