import { chromium } from "playwright";
import { spawn, spawnSync } from "node:child_process";
import { createServer } from "node:http";
import { readFile, mkdir, writeFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { once } from "node:events";

const RENDER_DIR = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_DIR = path.resolve(RENDER_DIR, "..");
const OUTPUT_DIR = path.join(PROJECT_DIR, "assets", "media", "home-hero");

function argument(name, fallback) {
  const index = process.argv.indexOf(name);
  return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}
function hasFlag(name) {
  return process.argv.includes(name);
}
function requireCommand(command, args = ["-version"]) {
  const result = spawnSync(command, args, { stdio: "ignore" });
  if (result.error || result.status !== 0) {
    throw new Error(command + " is required but could not be executed.");
  }
}

const requestedLayout = argument("--layout", "desktop");
if (requestedLayout !== "desktop") {
  throw new Error("Render the desktop master once; the mobile video is derived from the same frames.");
}
const layout = "desktop";
const width = Number(argument("--width", "1920"));
const height = Number(argument("--height", "1080"));
const mobileWidth = Number(argument("--mobile-width", "900"));
const mobileHeight = Number(argument("--mobile-height", "1600"));
const mobileContentWidth = Number(argument("--mobile-content-width", "750"));
const mobileContentHeight = Number(argument("--mobile-content-height", "1000"));
const fps = Number(argument("--fps", "60"));
const seconds = Number(argument("--seconds", "10"));
const frames = Math.round(fps * seconds);
const port = Number(argument("--port", "4178"));
const mobileCropWidth = Math.floor((height * mobileContentWidth / mobileContentHeight) / 2) * 2;
const mobileCropX = Math.max(0, Math.min(
  width - mobileCropWidth,
  Math.floor((width * 0.561 - mobileCropWidth / 2) / 2) * 2
));

if (!Number.isInteger(width) || width < 320 || width > 3840 ||
    !Number.isInteger(height) || height < 320 || height > 3840 ||
    !Number.isInteger(mobileWidth) || mobileWidth < 320 || mobileWidth > 2160 ||
    !Number.isInteger(mobileHeight) || mobileHeight < 320 || mobileHeight > 3840 ||
    !Number.isInteger(mobileContentWidth) || mobileContentWidth < 320 || mobileContentWidth > mobileWidth ||
    !Number.isInteger(mobileContentHeight) || mobileContentHeight < 320 || mobileContentHeight > mobileHeight ||
    mobileCropWidth < 2 || mobileCropWidth > width ||
    !Number.isInteger(fps) || fps < 12 || fps > 60 ||
    !Number.isInteger(seconds) || seconds < 4 || seconds > 20) {
  throw new Error("Invalid render settings. Check desktop/mobile dimensions, fps, and duration.");
}

requireCommand("ffmpeg");
requireCommand("ffprobe");
const encoders = spawnSync("ffmpeg", ["-hide_banner", "-encoders"], { encoding: "utf8" });
if (!encoders.stdout.includes("libvpx-vp9") || !encoders.stdout.includes("libx264")) {
  throw new Error("FFmpeg must include both libvpx-vp9 and libx264 encoders.");
}

const mime = new Map([
  [".html", "text/html; charset=utf-8"],
  [".js", "text/javascript; charset=utf-8"],
  [".json", "application/json; charset=utf-8"],
  [".map", "application/json; charset=utf-8"]
]);
const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url || "/", "http://127.0.0.1:" + port);
    let target;
    if (url.pathname.startsWith("/node_modules/")) {
      target = path.join(RENDER_DIR, "node_modules", decodeURIComponent(url.pathname.slice("/node_modules/".length)));
    } else {
      const relative = url.pathname === "/" ? "render.html" : decodeURIComponent(url.pathname.replace(/^\/+/, ""));
      target = path.join(RENDER_DIR, relative);
    }
    const resolved = path.resolve(target);
    const allowedRoot = path.resolve(RENDER_DIR) + path.sep;
    const allowedModules = path.resolve(RENDER_DIR, "node_modules") + path.sep;
    if (!resolved.startsWith(allowedRoot) && !resolved.startsWith(allowedModules)) {
      response.writeHead(403).end("Forbidden");
      return;
    }
    const body = await readFile(resolved);
    response.writeHead(200, {
      "content-type": mime.get(path.extname(resolved)) || "application/octet-stream",
      "cache-control": "no-store",
      "access-control-allow-origin": "*"
    });
    response.end(body);
  } catch (error) {
    response.writeHead(404).end("Not found");
  }
});

function closeProcess(child) {
  return new Promise((resolve, reject) => {
    child.once("error", reject);
    child.once("close", code => code === 0 ? resolve() : reject(new Error("FFmpeg exited with code " + code)));
  });
}
async function writeWithBackpressure(stream, buffer) {
  if (!stream.write(buffer)) await once(stream, "drain");
}
function inspectVideo(filePath, expectedWidth = width, expectedHeight = height) {
  const result = spawnSync("ffprobe", [
    "-v", "error", "-select_streams", "v:0", "-count_frames",
    "-show_entries", "stream=codec_name,width,height,r_frame_rate,nb_read_frames:format=duration",
    "-of", "json", filePath
  ], { encoding: "utf8" });
  if (result.error || result.status !== 0) {
    throw new Error("Could not inspect rendered video: " + filePath + "\\n" + (result.stderr || ""));
  }
  const document = JSON.parse(result.stdout);
  const stream = document.streams && document.streams[0];
  if (!stream) throw new Error("No video stream found in " + filePath);
  const [rateNumerator, rateDenominator] = String(stream.r_frame_rate || "0/1").split("/").map(Number);
  const frameRate = rateNumerator / Math.max(1, rateDenominator);
  const frameCount = Number(stream.nb_read_frames);
  const duration = Number(document.format && document.format.duration);
  if (!Number.isFinite(frameCount) || !Number.isFinite(duration)) {
    throw new Error("Video duration or decoded frame count is missing: " + filePath);
  }
  if (stream.width !== expectedWidth || stream.height !== expectedHeight) {
    throw new Error("Unexpected video dimensions in " + filePath + ": " + stream.width + "x" + stream.height);
  }
  if (Math.abs(frameRate - fps) > 0.001 || frameCount !== frames) {
    throw new Error("Unexpected frame timing in " + filePath + ": " + frameRate + " fps / " + frameCount + " frames");
  }
  if (Math.abs(duration - seconds) > (1 / fps)) {
    throw new Error("Unexpected duration in " + filePath + ": " + duration + " seconds");
  }
  return { codec: stream.codec_name, width: stream.width, height: stream.height, fps: frameRate, frameCount, durationSeconds: duration };
}

let browser;
let webmEncoder;
let mp4Encoder;
try {
  await mkdir(OUTPUT_DIR, { recursive: true });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", resolve);
  });

  browser = await chromium.launch({
    headless: true,
    args: ["--enable-webgl", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--use-angle=swiftshader", "--disable-dev-shm-usage"]
  });
  const page = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor: 1,
    colorScheme: "dark",
    reducedMotion: "reduce"
  });
  page.on("console", message => {
    if (message.type() === "error") process.stderr.write("[browser] " + message.text() + "\n");
  });
  page.on("pageerror", error => process.stderr.write("[browser error] " + error.message + "\n"));

  const url = "http://127.0.0.1:" + port + "/render.html?width=" + width + "&height=" + height + "&layout=" + layout;
  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForFunction(() => window.__HERO_READY__ === true);
  await page.evaluate(() => document.fonts?.ready);

  const webmPath = path.join(OUTPUT_DIR, "hero-" + layout + ".webm");
  const mp4Path = path.join(OUTPUT_DIR, "hero-" + layout + ".mp4");
  const posterPath = path.join(OUTPUT_DIR, "hero-poster-" + layout + ".png");
  const manifestPath = path.join(OUTPUT_DIR, "render-" + layout + ".json");

  webmEncoder = spawn("ffmpeg", [
    "-hide_banner", "-loglevel", "error", "-y",
    "-f", "image2pipe", "-vcodec", "png", "-framerate", String(fps), "-i", "pipe:0",
    "-an", "-c:v", "libvpx-vp9", "-crf", "22", "-b:v", "0",
    "-pix_fmt", "yuv420p", "-row-mt", "1", "-deadline", "good", "-cpu-used", "4",
    "-g", String(fps * 2), webmPath
  ], { stdio: ["pipe", "ignore", "inherit"] });

  mp4Encoder = spawn("ffmpeg", [
    "-hide_banner", "-loglevel", "error", "-y",
    "-f", "image2pipe", "-vcodec", "png", "-framerate", String(fps), "-i", "pipe:0",
    "-an", "-c:v", "libx264", "-preset", "medium", "-crf", "20",
    "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-g", String(fps * 2),
    "-keyint_min", String(fps * 2), "-sc_threshold", "0", mp4Path
  ], { stdio: ["pipe", "ignore", "inherit"] });

  const webmDone = closeProcess(webmEncoder);
  const mp4Done = closeProcess(mp4Encoder);

  for (let frame = 0; frame < frames; frame += 1) {
    await page.evaluate(({ frameIndex, frameCount }) => window.renderFrame(frameIndex, frameCount), {
      frameIndex: frame,
      frameCount: frames
    });
    const image = await page.locator("#renderCanvas").screenshot({ type: "png" });
    if (frame === 0) await writeFile(posterPath, image);
    await Promise.all([
      writeWithBackpressure(webmEncoder.stdin, image),
      writeWithBackpressure(mp4Encoder.stdin, image)
    ]);
    if (frame % fps === 0) {
      process.stdout.write("Rendered " + (frame + 1) + "/" + frames + " frames\\n");
    }
  }

  webmEncoder.stdin.end();
  mp4Encoder.stdin.end();
  await Promise.all([webmDone, mp4Done]);
  webmEncoder = null;
  mp4Encoder = null;

  const posterBytes = await readFile(posterPath);
  const posterDimensions = {
    width: posterBytes.readUInt32BE(16),
    height: posterBytes.readUInt32BE(20)
  };
  if (posterDimensions.width !== width || posterDimensions.height !== height) {
    throw new Error("Desktop poster dimensions do not match the master render size.");
  }

  /* Derive the vertical mobile framing from the same master video.
     This keeps the camera motion and frame timing identical without a second 3D render.
     The generated files are committed only after rebasing their media-only commit onto
     the latest redesign branch, so page-copy edits made during a render are preserved. */
  const mobileWebmPath = path.join(OUTPUT_DIR, "hero-mobile.webm");
  const mobileMp4Path = path.join(OUTPUT_DIR, "hero-mobile.mp4");
  const mobilePosterPath = path.join(OUTPUT_DIR, "hero-poster-mobile.png");
  const mobileManifestPath = path.join(OUTPUT_DIR, "render-mobile.json");
  const mobileFilter = "crop=" + mobileCropWidth + ":" + height + ":" + mobileCropX + ":0" +
    ",scale=" + mobileContentWidth + ":" + mobileContentHeight + ":flags=lanczos" +
    ",pad=" + mobileWidth + ":" + mobileHeight + ":(ow-iw)/2:(oh-ih)/2:0x050605,setsar=1";

  function runFfmpeg(args, label) {
    const result = spawnSync("ffmpeg", args, { stdio: "inherit" });
    if (result.error || result.status !== 0) {
      throw new Error(label + " generation failed.");
    }
  }

  runFfmpeg([
    "-hide_banner", "-loglevel", "error", "-y",
    "-i", webmPath, "-vf", mobileFilter,
    "-an", "-c:v", "libvpx-vp9", "-crf", "22", "-b:v", "0",
    "-pix_fmt", "yuv420p", "-row-mt", "1", "-deadline", "good", "-cpu-used", "4",
    "-g", String(fps * 2), mobileWebmPath
  ], "Mobile WebM");

  runFfmpeg([
    "-hide_banner", "-loglevel", "error", "-y",
    "-i", webmPath, "-vf", mobileFilter,
    "-an", "-c:v", "libx264", "-preset", "medium", "-crf", "20",
    "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-g", String(fps * 2),
    "-keyint_min", String(fps * 2), "-sc_threshold", "0", mobileMp4Path
  ], "Mobile MP4");

  runFfmpeg([
    "-hide_banner", "-loglevel", "error", "-y",
    "-i", posterPath, "-vf", mobileFilter, "-frames:v", "1", mobilePosterPath
  ], "Mobile poster");

  const [webmInfo, mp4Info, posterInfo, mobileWebmInfo, mobileMp4Info, mobilePosterInfo] =
    await Promise.all([
      stat(webmPath), stat(mp4Path), stat(posterPath),
      stat(mobileWebmPath), stat(mobileMp4Path), stat(mobilePosterPath)
    ]);

  const webmVerification = inspectVideo(webmPath, width, height);
  const mp4Verification = inspectVideo(mp4Path, width, height);
  const mobileWebmVerification = inspectVideo(mobileWebmPath, mobileWidth, mobileHeight);
  const mobileMp4Verification = inspectVideo(mobileMp4Path, mobileWidth, mobileHeight);

  if (webmVerification.codec !== "vp9") throw new Error("Desktop WebM output is not VP9 encoded.");
  if (mp4Verification.codec !== "h264") throw new Error("Desktop MP4 output is not H.264 encoded.");
  if (mobileWebmVerification.codec !== "vp9") throw new Error("Mobile WebM output is not VP9 encoded.");
  if (mobileMp4Verification.codec !== "h264") throw new Error("Mobile MP4 output is not H.264 encoded.");

  const mobilePosterBytes = await readFile(mobilePosterPath);
  const mobilePosterDimensions = {
    width: mobilePosterBytes.readUInt32BE(16),
    height: mobilePosterBytes.readUInt32BE(20)
  };
  if (mobilePosterDimensions.width !== mobileWidth || mobilePosterDimensions.height !== mobileHeight) {
    throw new Error("Mobile poster dimensions do not match the mobile render size.");
  }

  const desktopManifest = {
    layout: "desktop",
    width,
    height,
    fps,
    durationSeconds: frames / fps,
    frameCount: frames,
    loop: "Periodic camera, rig, and light motion; one full period sampled without a duplicated endpoint.",
    verification: {
      webm: webmVerification,
      mp4: mp4Verification,
      poster: posterDimensions
    },
    files: {
      webm: { path: path.basename(webmPath), bytes: webmInfo.size },
      mp4: { path: path.basename(mp4Path), bytes: mp4Info.size },
      poster: { path: path.basename(posterPath), bytes: posterInfo.size }
    }
  };
  const mobileManifest = {
    layout: "mobile",
    width: mobileWidth,
    height: mobileHeight,
    fps,
    durationSeconds: frames / fps,
    frameCount: frames,
    source: "Derived from the desktop master frames; no second 3D render.",
    crop: { x: mobileCropX, y: 0, width: mobileCropWidth, height },
    content: { width: mobileContentWidth, height: mobileContentHeight, padColor: "0x050605" },
    verification: {
      webm: mobileWebmVerification,
      mp4: mobileMp4Verification,
      poster: mobilePosterDimensions
    },
    files: {
      webm: { path: path.basename(mobileWebmPath), bytes: mobileWebmInfo.size },
      mp4: { path: path.basename(mobileMp4Path), bytes: mobileMp4Info.size },
      poster: { path: path.basename(mobilePosterPath), bytes: mobilePosterInfo.size }
    }
  };
  await Promise.all([
    writeFile(manifestPath, JSON.stringify(desktopManifest, null, 2) + "\n", "utf8"),
    writeFile(mobileManifestPath, JSON.stringify(mobileManifest, null, 2) + "\n", "utf8")
  ]);

  process.stdout.write("\nCompleted one master render and derived the mobile crop.\n");
  process.stdout.write(JSON.stringify({ desktop: desktopManifest, mobile: mobileManifest }, null, 2) + "\n");
} catch (error) {
  if (webmEncoder && webmEncoder.stdin && !webmEncoder.stdin.destroyed) webmEncoder.stdin.destroy();
  if (mp4Encoder && mp4Encoder.stdin && !mp4Encoder.stdin.destroyed) mp4Encoder.stdin.destroy();
  throw error;
} finally {
  if (browser) await browser.close();
  await new Promise(resolve => server.close(() => resolve()));
}
