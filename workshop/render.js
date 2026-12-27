// Draws each job in small tiles, many samples deep, then posts three pictures
// side by side: light, colour, extras.
const say = (m) => { document.getElementById('log').textContent += m + '\n'; };
const gl = document.getElementById('c').getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('no float targets');
gl.getExtension('EXT_float_blend');
const text = (u) => fetch(u, { cache: 'no-store' }).then((r) => r.text());
const VS = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0, 1); }`;
const compile = (type, src) => {
  const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { const m = gl.getShaderInfoLog(s); throw new Error(m + '\n' + src.split('\n').map((l, i) => `${i + 1}: ${l}`).filter((_, i) => new RegExp(`:${i + 1}:`).test(m)).join('\n')); }
  return s;
};
const programs = new Map();
async function program(piece, defs = {}) {
  const id = piece + JSON.stringify(defs);
  if (programs.has(id)) return programs.get(id);
  const [lib, shape, light] = await Promise.all([text('lib.glsl'), text(`pieces/${piece}.glsl`), text('light.glsl')]);
  const p = gl.createProgram(); const t = performance.now();
  const set = Object.entries(defs).map(([k, v]) => `#define ${k} ${v}\n`).join('');
  gl.attachShader(p, compile(gl.VERTEX_SHADER, VS)); gl.attachShader(p, compile(gl.FRAGMENT_SHADER, `${lib}\n${set}\n${shape}\n${light}`)); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  await fetch(`/note?m=${encodeURIComponent(`${piece} compiled in ${((performance.now() - t) / 1000).toFixed(1)}s`)}`);
  programs.set(id, p); return p;
}
const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
const rest = () => new Promise((r) => setTimeout(r, 0));

async function draw(job) {
  const t0 = performance.now(); const { w, h } = job; const p = await program(job.piece, job.defs); gl.useProgram(p); gl.bindAttribLocation(p, 0, 'p');
  const tex = [0, 1, 2].map(() => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, w, h); return t; });
  const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); tex.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0));
  gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.COLOR_ATTACHMENT2]); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.disable(gl.SCISSOR_TEST); gl.clear(gl.COLOR_BUFFER_BIT);
  const u = (n) => gl.getUniformLocation(p, n);
  gl.uniform2f(u('uRes'), w, h); gl.uniform4f(u('uView'), job.x ?? 0, job.y ?? 0, job.half, job.pitch ?? 0); gl.uniform1f(u('uYaw'), job.yaw ?? 0); gl.uniform1f(u('uFov'), job.fov ?? 0); gl.uniform1i(u('uPart'), job.part ?? 99);
  gl.uniform4f(u('uK'), ...(job.k ?? [0, 0, 0, 0])); gl.uniform4f(u('uK2'), ...(job.k2 ?? [0, 0, 0, 0])); gl.uniform1f(u('uScale'), job.scale ?? 26);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.enable(gl.SCISSOR_TEST);
  const T = job.tile ?? 128, spp = job.spp ?? 48; const area = job.crop ?? [0, 0, w, h];
  for (let y = area[1]; y < area[3]; y += T) for (let x = area[0]; x < area[2]; x += T) {
    gl.scissor(x, y, Math.min(T, area[2] - x), Math.min(T, area[3] - y));
    for (let s = 0; s < spp; s++) { gl.uniform1i(u('uFrame'), s); gl.drawArrays(gl.TRIANGLES, 0, 3); if (s % 2) gl.flush(); }
    gl.finish(); await rest();
  }
  const out = new ImageData(w * 3, h); const px = new Float32Array(w * h * 4);
  for (let k = 0; k < 3; k++) {
    gl.readBuffer(gl.COLOR_ATTACHMENT0 + k); gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, px);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = ((h - 1 - y) * w + x) * 4, o = (y * w * 3 + x + k * w) * 4, a = px[i + 3] / spp;
      // Square-root coding keeps the shadows smooth in 8 bits.
      for (let c = 0; c < 3; c++) out.data[o + c] = a > 0 ? Math.round(255 * Math.sqrt(Math.min(1, px[i + c] / px[i + 3] / (k === 1 ? 1.25 : 1.6)))) : 0;
      out.data[o + 3] = Math.round(255 * Math.min(1, a));
    }
  }
  tex.forEach((t) => gl.deleteTexture(t)); gl.deleteFramebuffer(fb);
  const cv = new OffscreenCanvas(w * 3, h); cv.getContext('2d').putImageData(out, 0, 0);
  const blob = await cv.convertToBlob({ type: 'image/png' });
  await fetch(`/save?name=${encodeURIComponent(job.name)}`, { method: 'POST', body: blob });
  return performance.now() - t0;
}
try {
  const jobs = await (await fetch('/jobs')).json(); say(gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER));
  await fetch(`/note?m=${encodeURIComponent(document.getElementById('log').textContent.trim())}`);
  for (const j of jobs) { const ms = await draw(j); await fetch(`/note?m=${encodeURIComponent(`${j.name} ${j.w}x${j.h} ${(ms / 1000).toFixed(1)}s`)}`); }
  await fetch('/done');
} catch (e) { await fetch(`/fail`, { method: 'POST', body: String(e?.message ?? e) }); }
