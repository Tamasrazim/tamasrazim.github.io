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
const [html, css, js, scene, renderScript] = await Promise.all([
  readFile(htmlPath, "utf8"),
  readFile(cssPath, "utf8"),
  readFile(jsPath, "utf8"),
  readFile(path.join(here, "render", "scene.js"), "utf8"),
  readFile(path.join(here, "render", "render.mjs"), "utf8")
]);

const structuredDataStart = html.indexOf('<script type="application/ld+json">');
assert(structuredDataStart >= 0, "Person and website structured data is missing.");
const structuredDataEnd = html.indexOf("</script>", structuredDataStart);
assert(structuredDataEnd > structuredDataStart, "Structured data script is incomplete.");
const structuredData = JSON.parse(html.slice(
  structuredDataStart + '<script type="application/ld+json">'.length,
  structuredDataEnd
));
assert(structuredData["@graph"]?.some(entity => entity["@type"] === "Person" && entity.name === "Robiul Rumman Razim"), "Person structured data is incomplete.");
assert(structuredData["@graph"]?.some(entity => entity["@type"] === "WebSite" && entity.name === "Tamasrazim"), "Website structured data is incomplete.");

const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
const duplicateIds = ids.filter((id, index) => ids.indexOf(id) !== index);
assert(duplicateIds.length === 0, "Duplicate HTML id(s): " + [...new Set(duplicateIds)].join(", "));
const idSet = new Set(ids);
const missingAnchors = [...html.matchAll(/href="#([^"]+)"/g)]
  .map(match => match[1])
  .filter(id => !idSet.has(id));
assert(missingAnchors.length === 0, "Missing in-page anchor target(s): " + [...new Set(missingAnchors)].join(", "));

for (const required of ["heroTitle", "heroVideo", "menuToggle", "siteNav", "work", "about", "approach", "elsewhere", "contact", "copyEmail", "copyStatus", "motionToggle", "motionToggleLabel", "identityConstellation", "identityCardName"]) {
  assert(idSet.has(required), "Required DOM id is missing: " + required);
}
const identitySvg = await readFile(path.join(here, "assets", "media", "identity-constellation.svg"), "utf8");
const identityNodes = (identitySvg.match(/<circle class="node/g) || []).length;
const identityBrightNodes = (identitySvg.match(/class="node node--bright"/g) || []).length;
const identityLinks = (identitySvg.match(/<line /g) || []).length;
assert(identityNodes === 425 && identityBrightNodes === 39 && identityLinks === 47, "The identity constellation should contain 425 stars, 39 bright points, and 47 connecting lines.");
assert(html.includes('class="identity-card reveal"') && html.includes('src="./assets/media/identity-constellation.svg"'), "The local vector identity card is missing from About.");
assert(!html.includes("d2ol7oe51mr4n9.cloudfront.net"), "The identity card must not depend on the remote production portrait.");
assert(/<video\b[^>]*id="heroVideo"/s.test(html), "Hero video element is missing.");
assert(html.includes('poster="./assets/media/home-hero/hero-poster.svg"') && js.includes('const poster = "./assets/media/home-hero/hero-poster"') && js.includes('? "-mobile" : ""') && js.includes('".svg"'), "Hero must use the lightweight matching desktop/mobile SVG posters.");
assert(!html.includes("hero-poster-desktop.png") && !js.includes("hero-poster-mobile.png"), "The large generated PNG review posters must not be fetched by the live page.");
assert(js.includes("canPlayType") && js.includes('source.replace(/\\.webm$/, ".mp4")'), "Hero playback must fall back from WebM to MP4 when needed.");
assert(js.includes('video.dataset.mediaUnsupported === "true"') && js.includes('video.removeAttribute("src")') && js.includes('"Video unavailable"'), "Unsupported codecs must leave the poster visible without downloading an unusable video.");
assert(js.includes("avc1.640034") && js.includes("avc1.64002A"), "H.264 capability checks must match the desktop and mobile encoded profile levels.");
assert((await exists(path.join(here, "assets", "media", "home-hero", "hero-poster.svg"))), "Desktop vector poster fallback is missing.");
assert(css.includes('hero-poster.svg') && css.includes('hero-poster-mobile.svg') &&
  !css.includes("hero-poster-desktop.png") && !css.includes("hero-poster-mobile.png"),
  "The CSS fallback must use the compact SVG posters, not full-resolution PNGs.");
for (const poster of ["hero-poster.svg", "hero-poster-mobile.svg"]) {
  const posterInfo = await stat(path.join(here, "assets", "media", "home-hero", poster));
  assert(posterInfo.size <= 10 * 1024,
    "The live-page SVG poster must stay below 10 KB: " + poster + " (" + posterInfo.size + " bytes).");
}
assert((await exists(path.join(here, "assets", "media", "home-hero", "hero-poster-mobile.svg"))), "Mobile vector poster fallback is missing.");
assert(!/type="module"[^>]+three|from\s+["']three["']/.test(html + js), "Three.js must not be loaded by the public page.");
assert(css.includes("@media (prefers-reduced-motion: reduce)"), "Reduced-motion styles are missing.");
assert(js.includes("IntersectionObserver"), "Video/reveal lifecycle should be viewport-aware.");
assert(js.includes("initialHashTarget") && js.includes('doc.addEventListener("DOMContentLoaded", finalizeInitialLayout') && js.includes("win.setTimeout(finalizeInitialLayout, 50)") && js.includes("intersectsViewport"), "Hero video must wait for initial fragment navigation and a real viewport intersection before starting.");
const syncLayoutSource = js.slice(js.indexOf("function syncLayout()"), js.indexOf("function syncMotionControl()"));
assert(syncLayoutSource.includes("pendingSource =") && !syncLayoutSource.includes('setAttribute("src"'),
  "Responsive layout selection must not assign or fetch the encoded video until playback is allowed.");
assert(js.includes('siteHeader.classList.toggle("is-scrolled"'), "The navigation should remain usable after the hero scrolls away.");
assert(js.includes("--scroll-progress") && js.includes('setAttribute("aria-current", "location")'), "Scroll progress and active navigation state are missing.");
assert(js.includes("atPageEnd") && js.includes("sectionLinks[sectionLinks.length - 1]"), "The final contact section must become active at the bottom of the page.");
assert(css.includes(".site-header::after") && css.includes('.site-nav a[aria-current="location"]'), "The scroll indicator and active link styling are missing.");
assert(js.includes("userPaused") && js.includes("syncMotionControl"), "The decorative hero animation must have a working pause/resume control.");
assert(js.includes("if (userPaused) {") && js.includes("video.pause();\n        return;"), "Pause must preserve the current video frame.");
assert(!/<source\b/.test(html), "Hero source choice should be controlled by the responsive media controller.");
assert(/<video\b[^>]*preload="none"/s.test(html), "Hero video must not preload before the viewport-aware media controller requests it.");
assert(js.includes('if (event.pointerType !== "mouse") return;'),
  "Identity-card tilt must ignore touch and pen pointer input.");
assert(css.includes(".hero-media::after") && js.includes("--pointer-x"), "The hero pointer light must remain a lightweight CSS interaction.");
assert(css.includes("rgba(5,5,5,.985)") && css.includes(".scroll-cue { white-space: nowrap; }"), "Mobile hero copy and controls must remain legible over the portrait artwork.");
assert(html.includes("Content-Security-Policy"), "The prototype should retain a restrictive content security policy.");
assert(html.includes('class="skip-link" href="#main"') && css.includes(":focus-visible"), "Keyboard skip navigation and visible focus styling are required.");
assert(html.includes('rel="icon"'), "The prototype favicon is missing.");
assert(html.includes('property="og:title"') && html.includes('name="twitter:card"'), "Social preview metadata is missing.");
assert(html.includes("linkedin.com/in/Tamasrazim"), "LinkedIn profile link is missing from Elsewhere.");
assert(html.includes("facebook.com/trilyva") && html.includes('href="/licences/"'), "Footer links to TRILYVA and Licences must be retained.");

const projectRoutes = [
  "/projects/trilyva/", "/projects/bncagrocare/", "/projects/trss/",
  "/projects/neo/", "/projects/kynestra/", "/projects/tunrun/",
  "/projects/code-to-svg/", "/projects/format-forge/", "/projects/asset-vault/",
  "/projects/repo-token-meter/", "/projects/webedyts/", "/projects/qalyvyron/",
  "/projects/phasebreak/", "/projects/vectyz/", "/projects/", "/about/", "/approach/", "/licences/"
];
const featuredCount = html.split('<article class="project-card ').length - 1 + (html.includes('class="feature-project') ? 1 : 0);
assert(featuredCount >= 14, "Expected the feature project plus the complete selected-work gallery; found " + featuredCount + ".");
const artworkIndexes = html.split('class="art-corner">').slice(1).map(part => Number(part.slice(0, 2))).filter(Number.isFinite);
assert(artworkIndexes.length === 14 && artworkIndexes.every((value, index) => value === index + 1), "Project artwork indexes must run continuously from 01 through 14.");
for (const name of ["TRILYVA", "BNC AgroCare", "TrSS", "NEO", "TUNRUN", "CODE → SVG / EPS", "Format Forge", "Stock Asset Vault", "KYNESTRA", "Repo Token Meter", "WEBEDYTS", "QALYVYRON", "PHASEBREAK", "Vectyz"]) {
  assert(html.includes(name), "Selected project is missing: " + name);
}
for (const route of projectRoutes) {
  const target = path.join(root, route.replace(/^\//, ""));
  const directory = await exists(target) && (await stat(target)).isDirectory();
  const file = await exists(target);
  const index = await exists(path.join(target, "index.html"));
  assert(file && (!directory || index), "Local route is not present in the repository: " + route);
}

const mediaDir = path.join(here, "assets", "media", "home-hero");
const desktopManifest = JSON.parse(await readFile(path.join(mediaDir, "render-desktop.json"), "utf8"));
const mobileManifest = JSON.parse(await readFile(path.join(mediaDir, "render-mobile.json"), "utf8"));
const mediaIs4k60 =
  desktopManifest.width === 3840 && desktopManifest.height === 2160 &&
  mobileManifest.width === 900 && mobileManifest.height === 1600 &&
  desktopManifest.fps === 60 && mobileManifest.fps === 60 &&
  desktopManifest.frameCount === 600 && mobileManifest.frameCount === 600;
const mediaIsPreviousBuild =
  desktopManifest.width === 1920 && desktopManifest.height === 1080 &&
  mobileManifest.width === 900 && mobileManifest.height === 1600 &&
  [30, 60].includes(desktopManifest.fps) &&
  mobileManifest.fps === desktopManifest.fps &&
  desktopManifest.frameCount === desktopManifest.fps * 10 &&
  mobileManifest.frameCount === mobileManifest.fps * 10;
assert(mediaIs4k60 || mediaIsPreviousBuild, "Hero media is neither the 4K60 target nor a complete prior build.");
assert(renderScript.includes('argument("--width", "3840")') && renderScript.includes('argument("--height", "2160")'), "Render defaults must target native 4K UHD.");
assert(renderScript.includes('argument("--fps", "60")'), "Render defaults must target 60 fps.");
if (mediaIs4k60) {
  process.stdout.write("Verified generated 4K UHD 60 fps hero media.\\n");
} else {
  process.stdout.write("Verified the prior Full HD hero media build.\\n");
}
assert(renderScript.includes("0x050605,setsar=1"), "Mobile background padding must match the near-black scene background.");
assert(mobileManifest.content?.padColor === "black" || mobileManifest.content?.padColor === "0x050605", "Mobile render manifest is missing its pad colour.");
const mediaAssets = [
  ["hero-desktop.webm", desktopManifest.files.webm, "desktop"],
  ["hero-desktop.mp4", desktopManifest.files.mp4, "desktop"],
  ["hero-poster-desktop.png", desktopManifest.files.poster, "desktop"],
  ["hero-mobile.webm", mobileManifest.files.webm, "mobile"],
  ["hero-mobile.mp4", mobileManifest.files.mp4, "mobile"],
  ["hero-poster-mobile.png", mobileManifest.files.poster, "mobile"]
];
for (const [file, manifestEntry, layout] of mediaAssets) {
  const assetPath = path.join(mediaDir, file);
  assert(await exists(assetPath), "Generated hero media is missing: " + file);
  const assetInfo = await stat(assetPath);
  assert(assetInfo.size > 100000, "Generated hero media is unexpectedly small: " + file);
  assert(manifestEntry?.path === file, layout + " manifest path does not match " + file + ".");
  assert(manifestEntry.bytes === assetInfo.size,
    layout + " manifest byte count does not match the committed asset: " + file + ".");
}

if (mediaIs4k60) {
  const expectedStreams = [
    [desktopManifest.verification?.webm, "vp9", 3840, 2160, "desktop WebM"],
    [desktopManifest.verification?.mp4, "h264", 3840, 2160, "desktop MP4"],
    [mobileManifest.verification?.webm, "vp9", 900, 1600, "mobile WebM"],
    [mobileManifest.verification?.mp4, "h264", 900, 1600, "mobile MP4"]
  ];
  for (const [stream, codec, width, height, label] of expectedStreams) {
    assert(stream?.codec === codec, label + " codec is not " + codec + ".");
    assert(stream.width === width && stream.height === height, label + " dimensions are incorrect.");
    assert(stream.fps === 60 && stream.frameCount === 600,
      label + " must contain 600 frames at 60 fps.");
    assert(Math.abs(stream.durationSeconds - 10) < 1 / 60,
      label + " duration must be ten seconds.");
  }
  assert(desktopManifest.verification?.poster?.width === 3840 &&
    desktopManifest.verification?.poster?.height === 2160,
    "Desktop poster verification dimensions are incorrect.");
  assert(mobileManifest.verification?.poster?.width === 900 &&
    mobileManifest.verification?.poster?.height === 1600,
    "Mobile poster verification dimensions are incorrect.");
  assert(mobileManifest.source?.includes("desktop master"),
    "Mobile video must be derived from the desktop master.");
  assert(mobileManifest.crop?.width === 1620 && mobileManifest.crop?.height === 2160,
    "Mobile crop dimensions do not match the 4K master.");
}

const posterPath = path.join(here, "assets", "media", "home-hero", "hero-poster.svg");
assert(await exists(posterPath), "Static hero poster is missing.");
assert(scene.includes("window.renderFrame") && scene.includes("new THREE.WebGLRenderer"), "Three.js frame renderer contract is missing.");
assert(renderScript.includes("libvpx-vp9") && renderScript.includes("libx264"), "WebM and MP4 encoders must both be configured.");
assert(renderScript.includes("ffprobe") && renderScript.includes("nb_read_frames"), "Encoded outputs must be checked for actual frame counts and dimensions.");
assert(renderScript.includes("window.renderFrame"), "Render script must drive the scene by frame index.");
assert(renderScript.includes("mobileFilter") && renderScript.includes("crop=") && renderScript.includes("scale="), "Mobile media must be derived from the master render.");
assert(renderScript.includes("height * mobileContentWidth / mobileContentHeight"), "The mobile source crop must preserve the inner image aspect ratio before portrait padding.");
assert(renderScript.includes('mobile-content-width", "750"') && renderScript.includes('mobile-content-height", "1000"'), "The mobile T mark must use the larger portrait safe area.");
assert(scene.includes("const baseZ = (index - (layerCount - 1) / 2) * 0.11;") && scene.includes("depth: 0.035"), "The typographic plates must remain visibly separated.");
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
