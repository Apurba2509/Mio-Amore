/**
 * Makes many couples at once and counts those who did not notice. Becoming a couple must never go
 * wrong, not even once in two hundred times, and one test alone would not show that.
 *
 *   npx tsx --import ./tests/browser.ts tests/many.ts 120 9     120 couples, nine at a time
 *
 * Needs the local server (npm run emulators). Under this much pressure the local server sometimes
 * gives listeners an old answer for ever. Whoever is waiting then has to find out on the other
 * road (Session.watchMe), and is counted below as "caught".
 */
import { signedUp, wait } from './helpers';

const [many, atOnce] = [Number(process.argv[2] ?? 60), Number(process.argv[3] ?? 6)];
const took: number[] = [];
let lost = 0;

async function one(i: number) {
  const [A, B] = await Promise.all([signedUp(`a${i}`), signedUp(`b${i}`)]);
  const t = Date.now();
  await B.session.join(await B.session.readCode(A.session.state.code!));
  while (!(A.session.state.couple && B.session.state.couple) && Date.now() - t < 14_000) await wait(20);
  if (A.session.state.couple && B.session.state.couple) took.push(Date.now() - t);
  else {
    lost++;
    console.log(`couple ${i}: the one who waited ${A.session.state.couple ? 'knows' : 'does NOT know'}, the one who came ${B.session.state.couple ? 'knows' : 'does NOT know'}`);
  }
  for (const p of [A, B]) p.session['disconnect']();
}

void (async () => {
  let n = 0;
  await Promise.all(Array.from({ length: atOnce }, async () => {
    while (n < many) await one(n++).catch((e) => console.log('broken:', String(e).slice(0, 200)));
  }));
  took.sort((a, b) => a - b);
  console.log(`${many} couples, ${lost} did not notice. Half of them within ${took[took.length >> 1]} ms, the slowest after ${took.at(-1)} ms, ${took.filter((x) => x > 3500).length} caught on the other road.`);
  process.exit(lost ? 1 : 0);
})();
