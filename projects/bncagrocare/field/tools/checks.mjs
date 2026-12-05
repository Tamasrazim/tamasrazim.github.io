// Behavioural checks: resize, determinism, independent plant motion. Needs `vite preview --port 4173`.
import { createRequire } from 'node:module';
const require = createRequire('/opt/npm-tools/node_modules/');
const { chromium } = require('playwright');
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1000, height: 600 } });
page.setDefaultTimeout(240000);
await page.goto('http://127.0.0.1:4173/?manual&debug&quality=medium&pr=1');
await page.waitForFunction(() => window.__mustard);
const r = await page.evaluate(async () => {
  const e = window.__mustard, out = {};
  out.sizeBefore = [e.renderer.domElement.width, e.renderer.domElement.height, +e.camera.aspect.toFixed(3)];
  e.resize(640, 480);
  out.sizeAfter = [e.renderer.domElement.width, e.renderer.domElement.height, +e.camera.aspect.toFixed(3)];
  e.resize(1000, 600);
  const grab = (t) => { e.update(t, 0.016); e.render(); const c = e.renderer.domElement, g = document.createElement('canvas'); g.width = c.width; g.height = c.height; const x = g.getContext('2d'); x.drawImage(c, 0, 0); return x.getImageData(0, 0, g.width, g.height).data; };
  const diff = (a, b) => { let s = 0; for (let i = 0; i < a.length; i += 4) s += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]); return s / (a.length / 4) / 3; };
  const a1 = grab(20), a2 = grab(20), b = grab(21.7);
  out.sameTimeDiff = diff(a1, a2);           // deterministic: must be 0
  out.laterTimeDiff = diff(a1, b);           // animated: must be > 0
  return out;
});
console.log(JSON.stringify(r, null, 1));
await browser.close();
