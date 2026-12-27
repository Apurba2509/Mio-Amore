/** How one couple's marbled paper is made: where the drops fall, how the combs move, which inks. */
import { sha256 } from '@noble/hashes/sha2.js';
import { utf8ToBytes } from '@noble/hashes/utils.js';

import type { Dye } from '@/data/look';
import { DYES, type RGB } from '@/scene/light';

export const DROPS = 46;

/**
 * A stream of numbers that is always the same for the same words. It starts from
 * a full SHA-256 of them: a simple 32-bit start would give two couples in a
 * hundred thousand the same paper.
 */
function dice(seed: string) {
  const w = new DataView(sha256(utf8ToBytes(seed)).buffer);
  let [a, b, c, d] = [0, 4, 8, 12].map((i) => w.getUint32(i) ^ w.getUint32(i + 16));
  // sfc32: small, fast, and never maps two states onto one.
  return () => {
    const t = (((a + b) | 0) + d) | 0;
    d = (d + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (((c << 21) | (c >>> 11)) + t) | 0;
    return (t >>> 0) / 4294967296;
  };
}

const show = (c: readonly number[]): RGB => c.map((v) => v ** 0.4545) as RGB;
const toward = (a: RGB, b: RGB, u: number): RGB => a.map((v, i) => v + (b[i] - v) * u) as RGB;
const CREAM: RGB = [0.984, 0.945, 0.875];
const GOLD: RGB = [0.835, 0.612, 0.255];

/** Both phones must make the same paper, so the inks go in a fixed order, not "mine first". */
export const inksOf = (a: { uid?: string; look: { dye: Dye } }, b: { uid?: string; look: { dye: Dye } }): [Dye, Dye] => ((a.uid ?? '') < (b.uid ?? '') ? [a.look.dye, b.look.dye] : [b.look.dye, a.look.dye]);

/** How one couple's paper is made. `tall` turns the bath upright, for a whole phone. */
export function recipe(seed: string, mine: Dye, theirs: Dye, tall = false) {
  const r = dice(seed);
  const [a, b] = [show(DYES[mine].main), show(DYES[theirs].main)];
  // The same colour twice still needs two inks: a deeper one, or a paler one if it is dark already.
  const dark = (b[0] + b[1] + b[2]) / 3 < 0.35;
  const second = mine === theirs ? toward(b, dark ? CREAM : [0.16, 0.10, 0.10], 0.42) : b;
  const inks = [CREAM, toward(a, [0.1, 0.09, 0.12], 0.10), toward(second, [0.12, 0.05, 0.06], 0.08), toward(a, CREAM, 0.58), GOLD, toward(second, CREAM, 0.62)];
  const drops = Array.from({ length: DROPS }, (_, i) => {
    const turn = (i * 0.61803 + r() * 0.22) % 1;
    // One flood of pale ink covers the bath. Then big drops of both colours, and
    // smaller ones thrown on top.
    if (!i) return [0, 0, tall ? 4.6 : 3.3, 3];
    const big = i < 17;
    const ink = big ? 1 + (i % 2) : [3, 1, 0, 5, 2, 4, 5, 3][(i + Math.floor(r() * 2)) % 8];
    const [x, y, size] = [(turn - 0.5) * 4.9, ((r() * 0.3 + i * 0.7549) % 1 - 0.5) * 3.5, (big ? 0.48 + r() * 0.20 : 0.15 + r() * 0.17) * (ink === 4 ? 0.72 : ink === 0 ? 0.6 : 1)];
    return tall ? [y * 1.05, x * 1.56, size * 1.12, ink] : [x, y, size, ink];
  }).flat();
  const style = Math.floor(r() * 3);
  const gap = [0.40, 0.46, 0.58][style] + r() * 0.08;
  return {
    drops, inks: inks.flat(),
    rake: [gap, 0.70 + r() * 0.26, gap * 0.20, r() * gap],
    comb: [[0.155, 0.20, 0.30][style], [0.17, 0.24, 0.34][style] + r() * 0.05, [0.034, 0.044, 0.062][style], r()],
    wave: [[0.0, 0.05, 0.085][style] + r() * 0.02, 2.2 + r() * 1.6, r() * 6.28, 0],
    stirA: [(r() - 0.5) * 2.6, (r() - 0.5) * 0.9, 0.30 + r() * 0.22, 0.24 + r() * 0.16], stirB: [(r() - 0.5) * 3.2, (r() - 0.5) * 0.9, 0.24 + r() * 0.26, -(0.22 + r() * 0.18)],
  };
}
