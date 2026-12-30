/**
 * Runs the tests with real accounts (tests/cloud) against the local Firebase, every file in a process of its own.
 *
 *   npm run test:cloud                          starts the local Firebase, runs all of them, stops it again
 *   npm run test:cloud:run -- games parting     only these, while `npm run emulators` is running
 *
 * In these tests two or three phones wait for each other, so on a busy machine one of them can come too late although
 * nothing is wrong. Whatever fails is therefore run once more, alone. If it is fine then, that is said and not hidden.
 * If it fails twice, it is broken. At GitHub the name of the test stands on the page of the run, not only in the log.
 */
import { spawn } from 'node:child_process';
import { appendFileSync, readdirSync } from 'node:fs';
import { availableParallelism } from 'node:os';

const all = readdirSync('tests/cloud').filter((f) => f.endsWith('.test.ts')).map((f) => f.slice(0, -'.test.ts'.length));
const wanted = process.argv.slice(2);
const unknown = wanted.filter((w) => !all.includes(w));
if (unknown.length) {
  console.error(`There is no ${unknown.join(', ')}. There are: ${all.join(', ')}`);
  process.exit(2);
}
const files = wanted.length ? wanted : all;
/** The local Firebase needs room as well. */
const atOnce = Math.max(1, Math.min(4, Math.floor(availableParallelism() / 2)));

const run = (name) => new Promise((done) => {
  const from = Date.now();
  let out = '';
  const p = spawn(process.execPath, ['node_modules/tsx/dist/cli.mjs', '--import', './tests/browser.ts', '--test', '--test-reporter=spec', `tests/cloud/${name}.test.ts`], { stdio: ['ignore', 'pipe', 'pipe'] });
  p.stdout.on('data', (d) => (out += d));
  p.stderr.on('data', (d) => (out += d));
  p.on('close', (code) => {
    const plain = out.replace(/\u001b\[[0-9;]*m/g, '');
    // Up to where the failures are told a second time, with everything around them.
    const failed = [...new Set([...plain.split(/^✖ failing tests:/m)[0].matchAll(/^\s*✖ (.+?)(?: \([\d.]+ms\))?$/gm)].map((m) => m[1]))];
    const passed = Number(/^ℹ pass (\d+)$/m.exec(plain)?.[1] ?? 0);
    done({ name, ok: code === 0 && passed > 0, passed, failed, out: plain, secs: ((Date.now() - from) / 1000).toFixed(0) });
  });
});

const say = (r) => console.log(`${r.ok ? 'fine  ' : 'FAILED'} ${r.name.padEnd(10)} ${String(r.passed).padStart(3)} passed, ${r.secs} s${r.failed.length ? `\n         ${r.failed.join('\n         ')}` : ''}`);
const github = !!process.env.GITHUB_ACTIONS;
const note = (kind, name, text) => github && console.log(`::${kind} file=tests/cloud/${name}.test.ts,title=${name}::${text.replaceAll('%', '%25').replaceAll('\n', '%0A')}`);

const left = [...files];
const results = [];
await Promise.all(Array.from({ length: atOnce }, async () => {
  for (let name = left.shift(); name; name = left.shift()) {
    const r = await run(name);
    say(r);
    results.push(r);
  }
}));

const broken = [];
for (const first of results.filter((r) => !r.ok)) {
  console.log(`\nOnce more, alone: ${first.name}`);
  const r = await run(first.name);
  say(r);
  const what = first.failed.join('\n') || 'it did not even start';
  if (r.ok) {
    console.log(`Fine the second time. This was too slow the first time:\n${first.out}`);
    note('warning', first.name, `Fine the second time. Too slow or by chance wrong the first time:\n${what}`);
  } else {
    console.log(r.out);
    note('error', first.name, `Failed twice:\n${r.failed.join('\n') || what}`);
    broken.push(first.name);
  }
}

const again = results.filter((r) => !r.ok && !broken.includes(r.name)).map((r) => r.name);
const line = `${results.length} files, ${broken.length ? `broken: ${broken.join(', ')}` : 'all fine'}${again.length ? ` (a second try for ${again.join(', ')})` : ''}`;
console.log(`\n${line}`);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `**Real accounts:** ${line}\n`);
process.exit(broken.length ? 1 : 0);
