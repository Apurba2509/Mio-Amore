/** Moving a photo under the passport frame: what shows is what is kept, and there is never a gap. */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { cover, cut, slack } from '@/lib/crop';

const FRAME = { w: 200, h: 244 };
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);

test('a wide photo and a tall one both fill the frame', () => {
  for (const photo of [{ w: 4000, h: 3000 }, { w: 3000, h: 4000 }, { w: 900, h: 900 }, { w: 200, h: 5000 }]) {
    const full = cover(photo, FRAME);
    assert.ok(full.w >= FRAME.w - 1e-9 && full.h >= FRAME.h - 1e-9);
    near(full.w / full.h, photo.w / photo.h);
  }
});

test('untouched, the middle is kept, in the shape of the frame', () => {
  const photo = { w: 4000, h: 3000 };
  const c = cut(photo, FRAME, 1, 0, 0);
  near(c.h, 1);
  near(c.x + c.w / 2, 0.5);
  near((c.w * photo.w) / (c.h * photo.h), FRAME.w / FRAME.h);
});

test('pushed to the right, the left side shows, and never further than the photo goes', () => {
  const photo = { w: 4000, h: 3000 };
  const most = slack(cover(photo, FRAME), FRAME, 1);
  near(cut(photo, FRAME, 1, most.x, 0).x, 0);
  near(cut(photo, FRAME, 1, most.x * 3, 0).x, 0);
  const c = cut(photo, FRAME, 1, -most.x * 3, 0);
  near(c.x + c.w, 1);
});

test('twice as close shows half as much', () => {
  const photo = { w: 1000, h: 1500 };
  const [one, two] = [cut(photo, FRAME, 1, 0, 0), cut(photo, FRAME, 2, 0, 0)];
  near(two.w, one.w / 2);
  near(two.h, one.h / 2);
  near(two.x + two.w / 2, 0.5);
});
