import { createServer } from "node:http";
import { access, readFile, stat, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "./render/node_modules/playwright/index.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
const output = process.env.CINEMATIC_QA_DIR || "/tmp/homepage-cinematic-qa";
const port = Number(process.env.CINEMATIC_QA_PORT || 4181);
const mime = new Map([
  [".html", "text/html; charset=utf-8"],
  [".css", "text/css; charset=utf-8"],
  [".js", "text/javascript; charset=utf-8"],
  [".json", "application/json; charset=utf-8"],
  [".svg", "image/svg+xml"],
  [".png", "image/png"],
  [".jpg", "image/jpeg"],
  [".webm", "video/webm"],
  [".mp4", "video/mp4"],
  [".woff2", "font/woff2"]
]);

function assert(condition, message) {
  if (!condition) throw new Error(message);
}
const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url || "/", "http://127.0.0.1:" + port);
    const relative = decodeURIComponent(url.pathname.replace(/^\/+/, "")) || "index.html";
    const target = path.resolve(root, relative);
    if (!target.startsWith(root + path.sep) && target !== root) {
      response.writeHead(403).end("Forbidden");
      return;
    }
    const info = await stat(target);
    const filePath = info.isDirectory() ? path.join(target, "index.html") : target;
    const body = await readFile(filePath);
    response.writeHead(200, {
      "content-type": mime.get(path.extname(filePath)) || "application/octet-stream",
      "cache-control": "no-store",
      "accept-ranges": "bytes"
    });
    response.end(body);
  } catch {
    response.writeHead(404).end("Not found");
  }
});

let browser;
const errors = [];
try {
  await mkdir(output, { recursive: true });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", resolve);
  });
  browser = await chromium.launch({
    headless: true,
    args: ["--enable-webgl", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--use-angle=swiftshader", "--disable-dev-shm-usage"]
  });

  async function inspectViewport(name, viewport, expectedSource, expectedPoster) {
    const page = await browser.newPage({ viewport, deviceScaleFactor: 1, colorScheme: "dark" });
    page.on("pageerror", error => errors.push(name + ": " + error.message));
    page.on("console", message => {
      if (message.type() === "error") errors.push(name + ": " + message.text());
    });

    await page.goto("http://127.0.0.1:" + port + "/experiments/homepage-cinematic/", { waitUntil: "domcontentloaded" });
    await page.waitForFunction(source => {
      const video = document.getElementById("heroVideo");
      return video && (video.getAttribute("src") || "").includes(source);
    }, expectedSource, { timeout: 12000 });

    const state = await page.evaluate(() => {
      const video = document.getElementById("heroVideo");
      const hero = document.querySelector(".hero");
      const nav = document.getElementById("siteNav");
      return {
        viewportWidth: innerWidth,
        documentWidth: document.documentElement.scrollWidth,
        bodyWidth: document.body.scrollWidth,
        heroHeight: Math.round(hero.getBoundingClientRect().height),
        videoSource: video.getAttribute("src"),
        poster: video.poster,
        canPlayWebm: Boolean(video.canPlayType('video/webm; codecs="vp9"')),
        canPlayMp4: Boolean(video.canPlayType('video/mp4; codecs="avc1.42E01E"')),
        navigationLinks: nav.querySelectorAll("a").length
      };
    });

    assert(state.documentWidth <= state.viewportWidth + 1, name + " layout overflows horizontally: " + state.documentWidth + "px.");
    assert(state.bodyWidth <= state.viewportWidth + 1, name + " body overflows horizontally: " + state.bodyWidth + "px.");
    assert(state.videoSource.includes(expectedSource), name + " chose the wrong hero video.");
    assert(state.poster.includes(expectedPoster), name + " chose the wrong hero poster.");
    assert(state.navigationLinks >= 4, name + " navigation links are missing.");

    if (name === "desktop") {
      const motionButton = page.locator("#motionToggle");
      await motionButton.click();
      assert(await motionButton.getAttribute("aria-pressed") === "true", "Desktop motion control did not pause.");
      assert(await motionButton.innerText() === "Play motion", "Desktop motion control label did not update.");
      await motionButton.click();
      assert(await motionButton.getAttribute("aria-pressed") === "false", "Desktop motion control did not resume.");
    } else {
      const menuButton = page.locator("#menuToggle");
      await menuButton.click();
      assert(await menuButton.getAttribute("aria-expanded") === "true", "Mobile menu did not open.");
      assert(await page.locator("#siteNav").evaluate(element => element.classList.contains("is-open")), "Mobile navigation is not visible after opening.");
      await menuButton.click();
      assert(await menuButton.getAttribute("aria-expanded") === "false", "Mobile menu did not close.");
    }

    await page.screenshot({ path: path.join(output, name + ".png"), fullPage: true });
    await page.close();
    return state;
  }

  const desktop = await inspectViewport("desktop", { width: 1440, height: 960 }, "hero-desktop", "hero-poster-desktop.png");
  const mobile = await inspectViewport("mobile", { width: 390, height: 844 }, "hero-mobile", "hero-poster-mobile.png");
  assert(errors.length === 0, "Browser console/page errors: " + errors.join(" | "));

  process.stdout.write(JSON.stringify({ desktop, mobile, consoleErrors: errors.length }, null, 2) + "\n");
  process.stdout.write("Homepage cinematic browser smoke tests passed.\n");
} finally {
  if (browser) await browser.close();
  await new Promise(resolve => server.close(() => resolve()));
}
