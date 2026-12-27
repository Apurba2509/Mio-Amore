/** Writing faster than the phone can think. A field that empties itself must never take a letter along, and never leave one. */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { heard, meant, type Typed, wrote } from '@/lib/typed';

/**
 * A phone as React Native makes it: it keeps the text, and counts every change. We hear of changes and
 * of Enter in the right order, but only when we have a moment (`busy`), and then of all of them
 * at once. What we write arrives a little later, and is thrown away if something has changed since.
 * `corrects`: the keyboard takes the word away before Enter and puts it back with a capital letter.
 */
function phone(busy: number, corrects = false) {
  let clock = 0;
  let text = '';
  let count = 0;
  /** What the keyboard thinks it is writing. */
  let word = '';
  const k: Typed = { now: '', raw: '' };
  const sent: string[] = [];
  let up: { at: number; text: string; count: number; enter?: 1 }[] = [];
  let down: { at: number; text: string; count: number }[] = [];
  let heardOf = 0;
  /** Until when we are at it, and whether we have to write afterwards. */
  let until = 0;
  let write = false;

  const step = () => {
    if (until && clock >= until) {
      // The page is drawn: now ours goes out.
      if (write) {
        down.push({ at: clock + 8, text: k.now, count: heardOf });
        k.sent = clock;
      }
      write = false;
      until = 0;
    }
    if (!until && up.length) {
      for (const e of up) {
        heardOf = e.count;
        if (!e.enter) write = heard(k, e.text, e.at);
        else {
          const x = meant(k, e.text, e.at);
          if (!x) continue;
          sent.push(x);
          wrote(k, '', e.text);
          write = true;
        }
      }
      up = [];
      until = clock + busy;
    }
    for (const d of down.filter((x) => x.at <= clock)) {
      if (d.count < count) continue;
      if (text !== d.text) word = '';
      text = d.text;
    }
    down = down.filter((x) => x.at > clock);
  };
  const run = (ms: number) => {
    for (let i = 0; i < ms; i++) {
      clock++;
      step();
    }
  };
  const change = (x: string) => {
    text = x;
    up.push({ at: clock, text, count: ++count });
  };
  return {
    sent,
    type(x: string, every: number) {
      for (const c of x) {
        run(every);
        word += c;
        change(text + c);
      }
    },
    back(n: number, every: number) {
      for (let i = 0; i < n; i++) {
        run(every);
        word = word.slice(0, -1);
        change(text.slice(0, -1));
      }
    },
    /** Gliding over the keys: the whole word at once. */
    glide(x: string, after: number) {
      run(after);
      change(text + x);
    },
    enter(after: number) {
      run(after);
      if (corrects && word && text.endsWith(word)) {
        const rest = text.slice(0, -word.length);
        const better = word[0].toUpperCase() + word.slice(1);
        change(rest);
        change(rest + better);
      }
      word = '';
      up.push({ at: clock, text, count, enter: 1 });
    },
    wait: run,
    get text() { return text; },
    get now() { return k.now; },
  };
}

const WORDS = ['elephant', 'hart', 'watermelon', 'a', 'aa', 'hat', 'hats', 'ab'];
test('words in a row arrive as words, however busy the phone is, and whatever the keyboard corrects', () => {
  for (const corrects of [false, true]) {
    for (const busy of [1, 5, 16, 40, 120, 400, 1500]) {
      for (const every of [2, 15, 60, 140, 300]) {
        const p = phone(busy, corrects);
        for (const w of WORDS) {
          p.type(w, every);
          p.enter(every);
        }
        p.type('mo', every);
        p.wait(5000);
        const how = `busy for ${busy} ms, a letter every ${every} ms${corrects ? ', corrected' : ''}`;
        assert.deepEqual(p.sent.map((x) => x.toLowerCase()), WORDS, how);
        assert.equal(p.text, 'mo', `the next word stands there alone, ${how}`);
        assert.equal(p.now, 'mo', how);
      }
    }
  }
});

test('Enter twice sends once', () => {
  for (const busy of [5, 200]) {
    const p = phone(busy);
    p.type('star', 20);
    p.enter(20);
    p.enter(20);
    p.wait(1000);
    p.enter(20);
    p.wait(1000);
    assert.deepEqual(p.sent, ['star']);
    assert.equal(p.text, '');
  }
});

test('gliding over the keys, the next word may begin like the one before', () => {
  for (const busy of [5, 60, 700]) {
    const p = phone(busy);
    p.glide('cat', 300);
    p.enter(200);
    // A finger needs a moment to come back from Enter, and to glide.
    p.glide('cats', Math.max(600, busy + 200));
    p.enter(200);
    p.wait(2000);
    assert.deepEqual(p.sent, ['cat', 'cats'], `busy for ${busy} ms`);
  }
});

test('what a tap filled in stays, and one can go on from there', () => {
  const k: Typed = { now: '', raw: '' };
  wrote(k, 'a big breakfast');
  k.sent = 0;
  assert.equal(heard(k, 'a big breakfast!', 90), false);
  assert.equal(k.now, 'a big breakfast!');
  // A letter that was on its way when it was filled in comes behind it.
  const l: Typed = { now: '', raw: '' };
  wrote(l, 'soup');
  assert.equal(heard(l, 's', 10), true);
  assert.equal(l.now, 'soups');
});

test('taking letters back in the middle of it', () => {
  const p = phone(300);
  p.type('moon', 20);
  p.enter(20);
  p.type('sum', 20);
  p.back(1, 20);
  p.type('n', 20);
  p.enter(20);
  p.wait(2000);
  assert.deepEqual(p.sent, ['moon', 'sun']);
  assert.equal(p.text, '');
});
