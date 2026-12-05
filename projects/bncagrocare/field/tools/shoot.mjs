// Headless render test: node tools/shoot.mjs [quality] [view ...]
// Needs `npm run build && npx vite preview --port 4173` running, and a Chromium (set CHROME=/path).
import { createRequire } from 'node:module';
const require = createRequire('/opt/npm-tools/node_modules/');
const { chromium } = require('playwright');

const quality = process.argv[2] || 'high';
const wanted = process.argv.slice(3);
const V = (x, y, z) => [x, y, z];
const VIEWS = {
  start:  { t: 0 },
  mid:    { t: 30 },
  rise:   { t: 55 },
  wide:   { t: 75 },
  hero:   { pos: V(-0.15, 1.05, 16.3), look: V(-0.78, 0.95, 17.55) },
  hero2:  { pos: V(-0.2, 1.1, 18.6), look: V(-0.78, 0.9, 17.55) },
  flowers:{ pos: V(-0.35, 1.18, 17.05), look: V(-0.75, 1.12, 17.5) },
  flowersB:{ pos: V(-0.35, 1.18, 17.05), look: V(-0.75, 1.12, 17.5), t: 14.4 },
  flowersC:{ pos: V(-0.35, 1.18, 17.05), look: V(-0.75, 1.12, 17.5), t: 12.5 },
  leaf:   { pos: V(-0.55, 0.62, 18.3), look: V(-0.95, 0.35, 17.6) },
  soil:   { pos: V(0.1, 0.45, 19), look: V(0.0, 0.0, 14) },
  down:   { pos: V(0.0, 2.6, 18), look: V(0.0, 0.0, 8) },
  sky:    { pos: V(0.15, 1.5, 19.6), look: V(1.5, 14, 0) },
  horizon:{ pos: V(0.15, 2.4, 10), look: V(-0.5, 2.0, -200) },
};
const names = wanted.length ? wanted : Object.keys(VIEWS);

const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome',
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--enable-webgl'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
page.setDefaultTimeout(240000);
const errors = [];
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errors.push(`[${m.type()}] ${m.text().slice(0, 400)}`); });
page.on('pageerror', (e) => errors.push('[pageerror] ' + e.message.slice(0, 400)));
const t0 = Date.now();
await page.goto(`http://127.0.0.1:4173/?manual&debug&quality=${quality}&pr=1`);
await page.waitForFunction(() => window.__mustard, null, { timeout: 180000 });
console.log('scene ready in', ((Date.now() - t0) / 1000).toFixed(1), 's');
const info = await page.evaluate(() => { const e = window.__mustard; return { plants: e.stats.plants, tris: e.stats.geoTris }; });
console.log('plants', info.plants);
for (const name of names) {
  const v = VIEWS[name];
  const ts = Date.now();
  const r = await page.evaluate(({ v }) => {
    const e = window.__mustard;
    const T = (a) => new e.camera.position.constructor(...a);
    const t = v.t ?? 12.5;
    if (v.pos) { e.setPose(T(v.pos), T(v.look)); } else e.setPose(null);
    e.update(t, 0.016); e.field.forceRebucket(); e.update(t, 0.016);
    const t1 = performance.now(); e.render(); e.renderer.getContext().finish();
    const i = e.renderer.info;
    return { ms: performance.now() - t1, calls: i.render.calls, tris: i.render.triangles, drawn: e.stats.drawn.slice(), png: e.renderer.domElement.toDataURL('image/png') };
  }, { v });
  (await import('node:fs')).writeFileSync(`shots/${name}.png`, Buffer.from(r.png.split(',')[1], 'base64'));
  console.log(name.padEnd(8), 'render', r.ms.toFixed(0) + 'ms', 'calls', r.calls, 'tris', (r.tris / 1e6).toFixed(2) + 'M', 'drawn plants LOD0/1/2', r.drawn.join('/'), '(' + ((Date.now() - ts) / 1000).toFixed(1) + 's)');
}
console.log(errors.length ? 'CONSOLE ISSUES:\n' + [...new Set(errors)].join('\n') : 'no console errors/warnings');
await browser.close();
