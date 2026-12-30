/** How somebody made of code strikes at carrom: they look for a straight way into a hole, and their hand shakes a little. */
import { BASE, type Carrom, CORNER, FROM, HARDEST, lieOf, MAN, MEN, ownerOf, QUEEN, roomAt, run, type Strike, STRIKER, struck, TO, WOOD } from '@/games/carrom';

const HOLES = [[CORNER, CORNER], [WOOD - CORNER, CORNER], [CORNER, WOOD - CORNER], [WOOD - CORNER, WOOD - CORNER]] as const;

/** `shake`: how far off the hand is, in radians. 0.02 is good, 0.06 is somebody who laughs while playing. */
export function strikeOf(c: Carrom, shake: number, chance: () => number = Math.random): Strike {
  const side = c.side(c.turn);
  const y = side ? BASE : WOOD - BASE;
  const wanted = Array.from({ length: MEN }, (_, i) => i).filter((i) => c.lie[i * 2] >= 0 && (ownerOf(i) === side || (i === QUEEN && c.queen === 'on')));
  let best: { score: number; x: number; a: number; p: number } | undefined;
  for (let k = 0; k <= 8; k++) {
    const x = FROM + ((TO - FROM) * k) / 8;
    if (!roomAt(c.lie, side, x)) continue;
    for (const i of wanted) {
      const [mx, my] = [c.lie[i * 2], c.lie[i * 2 + 1]];
      for (const [hx, hy] of HOLES) {
        const d = Math.hypot(hx - mx, hy - my);
        // Where the striker has to be when it knocks, so that the man goes off in the right direction.
        const [gx, gy] = [mx - ((hx - mx) / d) * (MAN + STRIKER), my - ((hy - my) / d) * (MAN + STRIKER)];
        const far = Math.hypot(gx - x, gy - y);
        // Only forwards, and not round a corner.
        if ((side ? gy - y : y - gy) < 40) continue;
        const cut = ((hx - mx) * (gx - x) + (hy - my) * (gy - y)) / (d * far);
        if (cut < 0.35) continue;
        // Does anybody stand in the way?
        const free = (ax: number, ay: number, bx: number, by: number, r: number) => Array.from({ length: MEN }, (_, j) => j).every((j) => {
          if (j === i || c.lie[j * 2] < 0) return true;
          const [px, py] = [c.lie[j * 2], c.lie[j * 2 + 1]];
          const l = Math.hypot(bx - ax, by - ay) || 1;
          const u = Math.max(0, Math.min(1, ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / (l * l)));
          return Math.hypot(ax + (bx - ax) * u - px, ay + (by - ay) * u - py) > r + MAN;
        });
        if (!free(x, y, gx, gy, STRIKER) || !free(mx, my, hx, hy, MAN)) continue;
        const score = cut * 1.6 - (d + far) / 1900 + chance() * 0.12;
        if (!best || score > best.score) best = { score, x, a: Math.atan2(gy - y, gx - x), p: Math.min(1, 0.3 + (far + d / cut) / 2600) };
      }
    }
  }
  if (!best) {
    // Nothing goes straight in: right into the thick of it.
    let x = FROM + chance() * (TO - FROM);
    for (let i = 0; i < 40 && !roomAt(c.lie, side, x); i++) x = FROM + chance() * (TO - FROM);
    const i = wanted[Math.floor(chance() * wanted.length)] ?? 0;
    best = { score: 0, x, a: Math.atan2(c.lie[i * 2 + 1] - y, c.lie[i * 2] - x), p: 0.55 + chance() * 0.4 };
  }
  const a = best.a + (chance() + chance() - 1) * shake;
  const x = Math.round(best.x * 10) / 10;
  const p = best.p * HARDEST;
  const v: [number, number] = [Math.round(Math.cos(a) * p * 10) / 10, Math.round(Math.sin(a) * p * 10) / 10];
  const w = run(struck(c.lie, side, x, v));
  return { x, v, got: w.got, end: lieOf(w) };
}
