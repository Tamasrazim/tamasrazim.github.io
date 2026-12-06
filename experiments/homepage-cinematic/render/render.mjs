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

const layout = argument("--layout", "desktop");
if (!["desktop", "mobile"].includes(layout)) {
  throw new Error("Use --layout desktop or --layout mobile.");
}
const width = Number(argument("--width", layout === "mobile" ? "900" : "1920"));
const height = Number(argument("--height", layout === "mobile" ? "1200" : "1080"));
const fps = Number(argument("--fps", "30"));
const seconds = Number(argument("--seconds", "10"));
const frames = Math.round(fps * seconds);
const port = Number(argument("--port", "4178"));

if (!Number.isInteger(width) || width < 320 || width > 3840 ||
    !Number.isInteger(height) || height < 320 || height > 3840 ||
    !Number.isInteger(fps) || fps < 12 || fps > 60 ||
    !Number.isInteger(seconds) || seconds < 4 || seconds > 20) {
  throw new Error("Invalid render settings. Check width, height, fps, and duration.");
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
function inspectVideo(filePath) {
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
  if (stream.width !== width || stream.height !== height) {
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

  const [webmInfo, mp4Info, posterInfo] = await Promise.all([stat(webmPath), stat(mp4Path), stat(posterPath)]);
  const webmVerification = inspectVideo(webmPath);
  const mp4Verification = inspectVideo(mp4Path);
  if (webmVerification.codec !== "vp9") throw new Error("WebM output is not VP9 encoded.");
  if (mp4Verification.codec !== "h264") throw new Error("MP4 output is not H.264 encoded.");
  const posterBytes = await readFile(posterPath);
  const posterDimensions = {
    width: posterBytes.readUInt32BE(16),
    height: posterBytes.readUInt32BE(20)
  };
  if (posterDimensions.width !== width || posterDimensions.height !== height) {
    throw new Error("Poster dimensions do not match the selected render size.");
  }

  const manifest = {
    layout,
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
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  process.stdout.write("\nCompleted " + layout + " render.\n");
  process.stdout.write(JSON.stringify(manifest, null, 2) + "\n");
} catch (error) {
  if (webmEncoder && webmEncoder.stdin && !webmEncoder.stdin.destroyed) webmEncoder.stdin.destroy();
  if (mp4Encoder && mp4Encoder.stdin && !mp4Encoder.stdin.destroyed) mp4Encoder.stdin.destroy();
  throw error;
} finally {
  if (browser) await browser.close();
  await new Promise(resolve => server.close(() => resolve()));
}
