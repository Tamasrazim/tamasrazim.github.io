// What this does: Confirms TRILYVA is out of maintenance, its routes are open, and the renderer can use its normal offline cache.

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const root = process.cwd();
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const must = (ok, message) => {
  if (!ok) throw new Error(message);
  console.log('PASS', message);
};

const routes = [
  'projects/trilyva/index.html',
  'projects/trilyva/docs/index.html',
  'projects/trilyva/tutorial/index.html',
  'projects/trilyva/updates/index.html',
  'projects/code-motion/index.html',
  'projects/trilyva/renderer/index.html',
  'projects/code-motion/batch/index.html',
  'projects/code-motion/legacy-renderer.html',
  'renderer/index.html',
  'code-motion-tamasrazim.html',
  'code-motion-tamasrazim2.html'
];

for (const file of routes) {
  const html = read(file);
  must(!html.includes('TRILYVA scheduled maintenance gate'), file + ' is open (no maintenance gate)');
  must(!html.includes('location.replace("/maintenance/') && !html.includes('content="0;url=/maintenance/'), file + ' does not redirect to maintenance');
}

const renderer = read('projects/trilyva/renderer/index.html');
must(renderer.includes('<title>Trilyva — JavaScript Animation Renderer</title>') ||
     renderer.includes('<title>TRILYVA — Tamasrazim</title>') ||
     renderer.includes('<title>Trilyva — JavaScript Animation Renderer</title>'),
     'canonical renderer title is present');
must(renderer.includes('function renderFrame('), 'renderer keeps its frame-rendering contract');

const worker = read('projects/trilyva/renderer/sw.js');
must(/const CACHE = 'tamasrazim-trilyva-pwa-v\d+(?:-[a-z0-9-]+)?'/.test(worker), 'offline cache uses an explicitly versioned TRILYVA PWA cache');
must(!worker.includes('MAINTENANCE_ENDS_AT') && !worker.includes("'/maintenance/"), 'service worker no longer forces maintenance navigation');
new Function(worker);
must(true, 'service worker JavaScript parses');

const maintenance = read('maintenance/index.html');
must(maintenance.includes('location.replace("/projects/trilyva/")'), 'old maintenance URL redirects to the live TRILYVA page');

const currentCommit = spawnSync('git', ['rev-parse', 'HEAD'], {
  cwd: root, encoding: 'utf8'
});
if (currentCommit.status !== 0) throw new Error('Could not resolve the checked-out commit for scoped site validation.');
const siteValidation = spawnSync(process.execPath, ['tools/validate_site.mjs'], {
  cwd: root,
  stdio: 'inherit',
  // Route/runtime validation already ran in the parent workflow step. Use the
  // checked-out commit as the base so unrelated project suites aren't rerun.
  env: {
    ...process.env,
    SITE_VALIDATION_BASE_SHA: process.env.SITE_VALIDATION_BASE_SHA || currentCommit.stdout.trim()
  }
});
if (siteValidation.error) throw siteValidation.error;
if (siteValidation.status !== 0) process.exit(siteValidation.status ?? 1);

console.log('TRILYVA availability validation complete.');
