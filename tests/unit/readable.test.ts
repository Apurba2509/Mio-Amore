/** Can people actually read it? Contrast as defined by WCAG, for every paper and every hour. */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { contrast } from '@/lib/contrast';
import { type CardName, PAPERS } from '@/paper/palette';
import { lightAt, type RGB, skyAt } from '@/scene/light';

const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as RGB;
test('everything written on paper is readable, by day and by candlelight', () => {
  for (const [room, t] of Object.entries(PAPERS)) {
    const ground = hex(t.ground);
    const check = (what: string, ink: string, on: RGB, least: number) => assert.ok(contrast(hex(ink), on) >= least, `${room}: ${what} has only ${contrast(hex(ink), on).toFixed(2)}`);
    check('ink', t.ink, ground, 7);
    check('soft ink', t.soft, ground, 4.5);
    check('faint ink', t.faint, ground, 3);
    // Small, and it only says something by its colour: seen against the page, and never mistaken for the other one.
    check('the blue ticks', t.read, ground, 4);
    const [r, , b] = hex(t.read);
    const [fr, , fb] = hex(t.faint);
    assert.ok(b - r > 0.3 && fr > fb, `${room}: blue ticks have to be blue, and the others not`);
    check('the main button', t.onCherry, hex(t.cherry), 4.5);
    for (const name of ['cream', 'blush', 'butter', 'sage', 'marina'] as CardName[]) check(`the ${name} card`, t[name].ink, hex(t[name].bg), 4.5);
  }
});

test('the words on the sky are readable at every hour', () => {
  const sun = { rise: 6.2, set: 17.6 };
  for (let h = 0; h < 24; h += 0.1) {
    const l = lightAt(h, sun);
    // The greeting sits near the top; the number and the line under it lower down.
    for (const y of [0.1, 0.3, 0.5]) {
      const c = contrast(l.ink, skyAt(l, y));
      assert.ok(c >= 3, `at ${Math.floor(h)}:${String((h % 1) * 60).padStart(2, '0')}, ${Math.round(y * 100)}% down the sky, only ${c.toFixed(2)}`);
    }
  }
});
