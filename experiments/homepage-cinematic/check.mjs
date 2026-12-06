import { readFile, access, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
const htmlPath = path.join(here, "index.html");
const cssPath = path.join(here, "site.css");
const jsPath = path.join(here, "site.js");

function assert(condition, message) {
  if (!condition) throw new Error(message);
}
async function exists(filePath) {
  try { await access(filePath); return true; } catch { return false; }
}
function checkNode(filePath, module = false) {
  const args = module ? ["--input-type=module", "--check"] : ["--check", filePath];
  const result = module
    ? spawnSync(process.execPath, args, { input: requireContent, encoding: "utf8" })
    : spawnSync(process.execPath, args, { encoding: "utf8" });
  assert(result.status === 0, "JavaScript syntax check failed for " + path.relative(root, filePath) + ": " + (result.stderr || result.stdout));
}

const [html, css, js, scene, renderScript] = await Promise.all([
  readFile(htmlPath, "utf8"),
  readFile(cssPath, "utf8"),
  readFile(jsPath, "utf8"),
  readFile(path.join(here, "render", "scene.js"), "utf8"),
  readFile(path.join(here, "render", "render.mjs"), "utf8")
]);

const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
const duplicateIds = ids.filter((id, index) => ids.indexOf(id) !== index);
assert(duplicateIds.length === 0, "Duplicate HTML id(s): " + [...new Set(duplicateIds)].join(", "));
const idSet = new Set(ids);
const missingAnchors = [...html.matchAll(/href="#([^"]+)"/g)]
  .map(match => match[1])
  .filter(id => !idSet.has(id));
assert(missingAnchors.length === 0, "Missing in-page anchor target(s): " + [...new Set(missingAnchors)].join(", "));

for (const required of ["heroTitle", "heroVideo", "menuToggle", "siteNav", "work", "about", "approach", "elsewhere", "contact", "copyEmail", "copyStatus"]) {
  assert(idSet.has(required), "Required DOM id is missing: " + required);
}
assert(/<video\b[^>]*id="heroVideo"/s.test(html), "Hero video element is missing.");
assert(html.includes("hero-poster.svg"), "Hero must have a static poster fallback.");
assert(!/type="module"[^>]+three|from\s+["']three["']/.test(html + js), "Three.js must not be loaded by the public page.");
assert(css.includes("@media (prefers-reduced-motion: reduce)"), "Reduced-motion styles are missing.");
assert(js.includes("IntersectionObserver"), "Video/reveal lifecycle should be viewport-aware.");

const projectRoutes = [
  "/projects/trilyva/", "/projects/bncagrocare/", "/projects/trss/",
  "/projects/neo/", "/projects/kynestra/", "/projects/tunrun/",
  "/projects/code-to-svg/", "/projects/", "/about/", "/approach/", "/licences/"
];
for (const route of projectRoutes) {
  const target = path.join(root, route.replace(/^\//, ""));
  const directory = await exists(target) && (await stat(target)).isDirectory();
  const file = await exists(target);
  const index = await exists(path.join(target, "index.html"));
  assert(file && (!directory || index), "Local route is not present in the repository: " + route);
}

const posterPath = path.join(here, "assets", "media", "home-hero", "hero-poster.svg");
assert(await exists(posterPath), "Static hero poster is missing.");
assert(scene.includes("window.renderFrame") && scene.includes("new THREE.WebGLRenderer"), "Three.js frame renderer contract is missing.");
assert(renderScript.includes("libvpx-vp9") && renderScript.includes("libx264"), "WebM and MP4 encoders must both be configured.");
assert(renderScript.includes("window.renderFrame"), "Render script must drive the scene by frame index.");
assert(!/\brequestAnimationFrame\s*\(/.test(scene), "Offline scene must not animate from wall-clock requestAnimationFrame.");

const siteCheck = spawnSync(process.execPath, ["--check", jsPath], { encoding: "utf8" });
assert(siteCheck.status === 0, "site.js syntax error: " + siteCheck.stderr);
const renderCheck = spawnSync(process.execPath, ["--check", path.join(here, "render", "render.mjs")], { encoding: "utf8" });
assert(renderCheck.status === 0, "render.mjs syntax error: " + renderCheck.stderr);
const sceneCheck = spawnSync(process.execPath, ["--input-type=module", "--check"], { input: scene, encoding: "utf8" });
assert(sceneCheck.status === 0, "render/scene.js syntax error: " + sceneCheck.stderr);

process.stdout.write("Homepage cinematic checks passed.\n");
process.stdout.write("Unique ids: " + ids.length + "\n");
process.stdout.write("Local project routes verified: " + projectRoutes.length + "\n");
process.stdout.write("Three.js renderer stays outside the public page.\n");
