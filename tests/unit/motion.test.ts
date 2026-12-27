/** Springs without a mass swing for seconds: the library's default is four times what one expects. */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(join(dir, f.name)) : /\.tsx?$/.test(f.name) ? [join(dir, f.name)] : []));

test('every spring says how heavy it is', () => {
  const bad: string[] = [];
  for (const file of files('src')) {
    readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
      if (/\.springify\(\)/.test(line) && !/\.mass\(/.test(line)) bad.push(`${file}:${i + 1}`);
      if (/\{[^}]*\bstiffness:/.test(line) && !/\bmass:/.test(line)) bad.push(`${file}:${i + 1}`);
    });
  }
  assert.deepEqual(bad, []);
});
