// node workshop/run.mjs <jobs.json> <outDir>   Renders with a private Chrome window that nobody sees.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const jobs = JSON.parse(readFileSync(process.argv[2], 'utf8')); const out = process.argv[3]; mkdirSync(out, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.glsl': 'text/plain' };
const chrome = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome'].find(existsSync);
const profile = mkdtempSync(join(tmpdir(), 'mio-workshop-')); const t0 = Date.now(); let child;
const finish = (code) => { child?.kill(); server.close(); setTimeout(() => { try { rmSync(profile, { recursive: true, force: true }); } catch {} process.exit(code); }, 400); };
const server = createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x'); const body = async () => { const c = []; for await (const x of req) c.push(x); return Buffer.concat(c); };
  if (u.pathname === '/jobs') return res.end(JSON.stringify(jobs));
  if (u.pathname === '/save') { writeFileSync(join(out, `${u.searchParams.get('name')}.png`), await body()); return res.end(); }
  if (u.pathname === '/note') { console.log(u.searchParams.get('m')); return res.end(); }
  if (u.pathname === '/done') { res.end(); console.log(`all ${jobs.length} done in ${((Date.now() - t0) / 1000).toFixed(0)}s`); return finish(0); }
  if (u.pathname === '/fail') { console.error('FAILED', (await body()).toString().slice(0, 3000)); res.end(); return finish(1); }
  const f = join(here, u.pathname === '/' ? 'index.html' : u.pathname); if (!f.startsWith(here) || !existsSync(f)) { res.statusCode = 404; return res.end(); }
  res.setHeader('content-type', TYPES[extname(f)] ?? 'application/octet-stream'); res.end(readFileSync(f));
}).listen(0, '127.0.0.1', () => {
  child = spawn(chrome, ['--headless=new', `--user-data-dir=${profile}`, '--no-first-run', `--use-angle=${process.env.ANGLE ?? 'vulkan'}`, '--enable-gpu', '--ignore-gpu-blocklist', '--disable-gpu-watchdog', '--disable-background-timer-throttling', `http://127.0.0.1:${server.address().port}/`], { stdio: 'ignore' });
});
setTimeout(() => { console.error('gave up waiting'); finish(2); }, Number(process.env.LIMIT ?? 110) * 1000);
