/**
 * Is our scrypt for Android right? Runs modules/quick-key's Scrypt.java on this
 * computer and compares it with the official values (RFC 7914) and with Node.
 *
 *   node scripts/check-scrypt.mjs
 *
 * Needs a JDK: JAVA_HOME, or the one that comes with Android Studio.
 */
import { execFileSync } from 'node:child_process';
import { scryptSync } from 'node:crypto';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const homes = [process.env.JAVA_HOME, 'C:/Program Files/Android/Android Studio/jbr', '/Applications/Android Studio.app/Contents/jbr/Contents/Home', '/opt/android-studio/jbr'];
const home = homes.find((h) => h && existsSync(join(h, 'bin')));
if (!home) throw new Error('No JDK found. Set JAVA_HOME.');
const source = fileURLToPath(new URL('../modules/quick-key/android/src/main/java/com/mioamore/quickkey/Scrypt.java', import.meta.url));

const RFC = [
  ['', '', 16, 1, 1, 64, '77d6576238657b203b19ca42c18a0497f16b4844e3074ae8dfdffa3fede21442fcd0069ded0948f8326a753a0fc81f17e8d3e0fb2e0d3628cf35e20c38d18906'],
  ['password', 'NaCl', 1024, 8, 16, 64, 'fdbabe1c9d3472007856e7190d01e9fe7c6ad7cbc8237830e77376634b3731622eaf30d92e22a3886ff109279d9830dac727afb94a83ee6d8360cbdfa2cc0640'],
  ['pleaseletmein', 'SodiumChloride', 16384, 8, 1, 64, '7023bdcb3afd7348461c06cd81fd38ebfda8fbba904f8e3ea9b543f6545da1f2d5432955613f0fcf62d49705242a9af9e61e85dc0d651e40dfcf017b45575887'],
];
const OURS = [['pepper é 中', 'mio-amore|a@b.c', 16384, 8, 1, 32], ['k', 's', 4, 3, 2, 7], ['x'.repeat(90), '', 256, 2, 3, 100]];
const cases = [...RFC, ...OURS.map(([p, s, N, r, q, n]) => [p, s, N, r, q, n, scryptSync(p, s, n, { N, r, p: q, maxmem: 2 ** 28 }).toString('hex')])];

const dir = mkdtempSync(join(tmpdir(), 'scrypt-'));
try {
  writeFileSync(join(dir, 'Check.java'), `
    public class Check {
      static byte[] b(String h) { byte[] o = new byte[h.length() / 2]; for (int i = 0; i < o.length; i++) o[i] = (byte) Integer.parseInt(h.substring(2 * i, 2 * i + 2), 16); return o; }
      public static void main(String[] a) throws Exception {
        for (int i = 0; i < a.length; i += 6) {
          long t = System.nanoTime();
          byte[] k = com.mioamore.quickkey.Scrypt.derive(b(a[i].substring(1)), b(a[i + 1].substring(1)), Integer.parseInt(a[i + 2]), Integer.parseInt(a[i + 3]), Integer.parseInt(a[i + 4]), Integer.parseInt(a[i + 5]));
          StringBuilder s = new StringBuilder();
          for (byte x : k) s.append(String.format("%02x", x));
          System.out.println(s + " " + (System.nanoTime() - t) / 1000000);
        }
      }
    }`);
  execFileSync(join(home, 'bin', 'javac'), ['-encoding', 'UTF-8', '-d', dir, join(dir, 'Check.java'), source]);
  // Written as hex, so that no console can garble it. The x keeps an empty word from getting lost.
  const args = cases.flatMap(([p, s, ...n]) => [`x${Buffer.from(p).toString('hex')}`, `x${Buffer.from(s).toString('hex')}`, ...n.slice(0, 4).map(String)]);
  const got = execFileSync(join(home, 'bin', 'java'), ['-cp', dir, 'Check', ...args], { encoding: 'utf8' }).trim().split(/\r?\n/).map((l) => l.split(' '));
  let bad = 0;
  cases.forEach(([p, , N, r, q, , want], i) => {
    const ok = got[i]?.[0] === want;
    if (!ok) bad++;
    console.log(ok ? 'ok  ' : 'BAD ', `N=${N} r=${r} p=${q}`, `“${p.slice(0, 16)}”`, `${got[i]?.[1]} ms`);
  });
  process.exitCode = bad ? 1 : 0;
} finally {
  rmSync(dir, { recursive: true, force: true });
}
