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
    const contentType = mime.get(path.extname(filePath)) || "application/octet-stream";
    const range = request.headers.range;
    if (range && /^bytes=\d*-\d*$/.test(range)) {
      const [startText, endText] = range.slice(6).split("-");
      const start = startText ? Number(startText) : Math.max(0, body.length - Number(endText));
      const end = endText && startText ? Math.min(body.length - 1, Number(endText)) : body.length - 1;
      if (!Number.isInteger(start) || !Number.isInteger(end) || start > end || start >= body.length) {
        response.writeHead(416, { "content-range": "bytes */" + body.length });
        response.end();
        return;
      }
      const chunk = body.subarray(start, end + 1);
      response.writeHead(206, {
        "content-type": contentType,
        "content-length": chunk.length,
        "content-range": "bytes " + start + "-" + end + "/" + body.length,
        "accept-ranges": "bytes",
        "cache-control": "no-store"
      });
      response.end(chunk);
      return;
    }
    response.writeHead(200, {
      "content-type": contentType,
      "content-length": body.length,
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

  const rangeProbe = await fetch("http://127.0.0.1:" + port + "/experiments/homepage-cinematic/assets/media/home-hero/hero-desktop.webm", {
    headers: { Range: "bytes=0-15" }
  });
  assert(rangeProbe.status === 206, "The static test server must support HTTP byte-range responses.");
  assert((rangeProbe.headers.get("content-range") || "").startsWith("bytes 0-15/"), "The video byte-range response header is invalid.");
  await rangeProbe.arrayBuffer();

  browser = await chromium.launch({
    headless: true,
    args: ["--enable-webgl", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--use-angle=swiftshader", "--disable-dev-shm-usage"]
  });

  async function inspectKeyboardAccess() {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, colorScheme: "dark" });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("http://127.0.0.1:" + port + "/experiments/homepage-cinematic/", { waitUntil: "load" });
  await page.bringToFront();
  const bodyFocused = await page.evaluate(() => {
    window.scrollTo(0, 0);
    document.body.tabIndex = -1;
    document.body.focus({ preventScroll: true });
    return document.activeElement === document.body;
  });
  assert(bodyFocused, "Keyboard test could not focus the document body before the first Tab.");
  await page.waitForTimeout(80);
  await page.keyboard.press("Tab");
  await page.waitForFunction(() => document.activeElement?.classList.contains("skip-link"), null, { timeout: 3000 });

  const state = await page.evaluate(() => {
    const active = document.activeElement;
    const rect = active?.getBoundingClientRect();
    return {
      isSkipLink: active?.classList.contains("skip-link") || false,
      focusVisible: Boolean(rect && rect.width > 0 && rect.height > 0 && rect.top >= 0),
      href: active?.getAttribute("href") || null,
      outlineStyle: active ? getComputedStyle(active).outlineStyle : "none"
    };
  });
  assert(state.isSkipLink && state.focusVisible, "The first keyboard stop must reveal the Skip to content link.");
  assert(state.href === "#main" && state.outlineStyle !== "none", "Skip link target or keyboard focus styling is missing.");
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => location.hash === "#main");
  await page.close();
  return state;
}

async function inspectReducedMotion() {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
  const videoRequests = [];
  page.on("request", request => {
    if (/hero-(desktop|mobile)\.(webm|mp4)(?:$|\?)/.test(request.url())) {
      videoRequests.push(request.url());
    }
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("http://127.0.0.1:" + port + "/experiments/homepage-cinematic/", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => {
    const video = document.getElementById("heroVideo");
    return video && !video.getAttribute("src") && video.poster.includes("hero-poster.svg");
  }, null, { timeout: 12000 });

  const state = await page.evaluate(() => {
    const video = document.getElementById("heroVideo");
    const button = document.getElementById("motionToggle");
    return {
      preference: matchMedia("(prefers-reduced-motion: reduce)").matches,
      motionControlDisabled: button.disabled,
      motionLabel: document.getElementById("motionToggleLabel").textContent.trim(),
      videoPaused: video.paused,
      videoHidden: getComputedStyle(video).display === "none",
      readyClass: video.classList.contains("is-ready")
    };
  });
  assert(state.preference, "Reduced-motion emulation was not applied.");
  assert(state.motionControlDisabled && state.motionLabel === "Reduced motion", "Reduced-motion control state is incorrect.");
  assert(state.videoPaused && state.videoHidden && !state.readyClass, "Hero video must remain paused and hidden for reduced-motion visitors.");
  assert(videoRequests.length === 0, "Reduced-motion visitors must not download encoded hero video: " + videoRequests.join(", "));
  await page.close();
  return { ...state, encodedVideoRequests: videoRequests.length };
}

async function inspectResponsiveMediaSwitch() {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 960 },
    colorScheme: "dark"
  });
  page.on("pageerror", error => errors.push("media-switch: " + error.message));
  page.on("console", message => {
    if (message.type() === "error" && message.location().url.startsWith("http://127.0.0.1:" + port + "/")) {
      errors.push("media-switch: " + message.text());
    }
  });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("http://127.0.0.1:" + port + "/experiments/homepage-cinematic/", { waitUntil: "domcontentloaded" });

  async function waitForVariant(variant, poster) {
    await page.waitForFunction(({ expectedSource, expectedPoster }) => {
      const video = document.getElementById("heroVideo");
      return video &&
        (video.getAttribute("src") || "").includes(expectedSource) &&
        video.poster.includes(expectedPoster) &&
        video.readyState >= 1 &&
        !video.paused &&
        video.classList.contains("is-ready");
    }, { expectedSource: variant, expectedPoster: poster }, { timeout: 15000 });
  }

  await waitForVariant("hero-desktop", "hero-poster.svg");
  await page.setViewportSize({ width: 390, height: 844 });
  await waitForVariant("hero-mobile", "hero-poster-mobile.svg");
  const mobile = await page.evaluate(() => ({
    width: innerWidth,
    source: document.getElementById("heroVideo").getAttribute("src"),
    poster: document.getElementById("heroVideo").poster
  }));

  await page.setViewportSize({ width: 1440, height: 960 });
  await waitForVariant("hero-desktop", "hero-poster.svg");
  const desktop = await page.evaluate(() => ({
    width: innerWidth,
    source: document.getElementById("heroVideo").getAttribute("src"),
    poster: document.getElementById("heroVideo").poster
  }));

  assert(mobile.width === 390 && mobile.source.includes("hero-mobile") &&
    mobile.poster.includes("hero-poster-mobile.svg"),
    "Narrow viewport did not switch the hero to mobile media: " + JSON.stringify(mobile));
  assert(desktop.width === 1440 && desktop.source.includes("hero-desktop") &&
    desktop.poster.includes("hero-poster.svg"),
    "Wide viewport did not restore desktop media: " + JSON.stringify(desktop));
  await page.close();
  return { desktop, mobile };
}

async function inspectOffscreenLazyLoad() {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 960 },
    colorScheme: "dark"
  });
  const videoRequests = [];
  page.on("request", request => {
    if (/hero-(desktop|mobile)\.(webm|mp4)(?:$|\?)/.test(request.url())) {
      videoRequests.push(request.url());
    }
  });
  page.on("pageerror", error => errors.push("lazy-video: " + error.message));
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("http://127.0.0.1:" + port + "/experiments/homepage-cinematic/#contact", {
    waitUntil: "domcontentloaded"
  });
  await page.waitForFunction(() => {
    const hero = document.getElementById("top");
    const contact = document.getElementById("contact");
    return hero && contact && hero.getBoundingClientRect().bottom <= 0 &&
      contact.getBoundingClientRect().top < innerHeight;
  }, null, { timeout: 10000 });
  await page.waitForTimeout(700);

  const offscreen = await page.evaluate(() => {
    const video = document.getElementById("heroVideo");
    return {
      scrollY: window.scrollY,
      source: video.getAttribute("src"),
      paused: video.paused,
      readyClass: video.classList.contains("is-ready"),
      heroVisible: document.getElementById("top").getBoundingClientRect().bottom > 0
    };
  });
  assert(offscreen.source === null && offscreen.paused && !offscreen.readyClass && !offscreen.heroVisible,
    "Offscreen hero video must stay unassigned, paused, and visually inactive: " + JSON.stringify(offscreen));
  assert(videoRequests.length === 0,
    "Offscreen hero video must not start downloading: " + videoRequests.join(", "));

  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await page.waitForFunction(() => {
    const video = document.getElementById("heroVideo");
    return video && !video.paused && video.classList.contains("is-ready");
  }, null, { timeout: 15000 });
  assert(videoRequests.length > 0, "Hero video did not start loading when it entered the viewport.");
  await page.close();
  return { offscreen, requestsBeforeEntry: 0, requestsAfterEntry: videoRequests.length };
}

async function inspectUnsupportedMedia() {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 960 },
    colorScheme: "dark"
  });
  const videoRequests = [];
  page.on("request", request => {
    if (/hero-(desktop|mobile)\.(webm|mp4)(?:$|\?)/.test(request.url())) {
      videoRequests.push(request.url());
    }
  });
  page.on("pageerror", error => errors.push("unsupported-media: " + error.message));
  await page.addInitScript(() => {
    HTMLMediaElement.prototype.canPlayType = function () { return ""; };
  });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("http://127.0.0.1:" + port + "/experiments/homepage-cinematic/", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(500);

  const state = await page.evaluate(() => {
    const video = document.getElementById("heroVideo");
    const motion = document.getElementById("motionToggle");
    return {
      source: video.getAttribute("src"),
      poster: video.poster,
      unsupported: video.dataset.mediaUnsupported === "true",
      paused: video.paused,
      buttonDisabled: motion.disabled,
      buttonLabel: document.getElementById("motionToggleLabel").textContent.trim()
    };
  });
  assert(state.source === null && state.unsupported && state.paused,
    "Unsupported video codecs must leave the image poster as the fallback: " + JSON.stringify(state));
  assert(state.buttonDisabled && state.buttonLabel === "Video unavailable",
    "The hero motion control must explain that no supported video codec is available.");
  assert(state.poster.includes("hero-poster.svg"),
    "The desktop poster must remain selected when video playback is unsupported.");
  assert(videoRequests.length === 0,
    "Unsupported codecs must not trigger encoded video downloads: " + videoRequests.join(", "));
  await page.close();
  return { ...state, encodedVideoRequests: videoRequests.length };
}

async function inspectDataSaver() {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 960 },
    colorScheme: "dark"
  });
  const videoRequests = [];
  page.on("request", request => {
    if (/hero-(desktop|mobile)\.(webm|mp4)(?:$|\?)/.test(request.url())) {
      videoRequests.push(request.url());
    }
  });
  page.on("pageerror", error => errors.push("data-saver: " + error.message));
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "connection", {
      configurable: true,
      value: {
        saveData: true,
        addEventListener() {},
        removeEventListener() {}
      }
    });
  });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("http://127.0.0.1:" + port + "/experiments/homepage-cinematic/", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(450);

  const state = await page.evaluate(() => ({
    saveData: navigator.connection?.saveData === true,
    buttonDisabled: document.getElementById("motionToggle").disabled,
    buttonLabel: document.getElementById("motionToggleLabel").textContent.trim(),
    videoPaused: document.getElementById("heroVideo").paused,
    readyClass: document.getElementById("heroVideo").classList.contains("is-ready"),
    source: document.getElementById("heroVideo").getAttribute("src")
  }));
  assert(state.saveData && state.buttonDisabled && state.buttonLabel === "Data saver",
    "Data Saver mode must disable the hero motion control.");
  assert(state.videoPaused && !state.readyClass,
    "Data Saver mode must keep the hero video stopped.");
  assert(videoRequests.length === 0,
    "Data Saver mode must not download an encoded hero video: " + videoRequests.join(", "));
  await page.close();
  return { ...state, encodedVideoRequests: videoRequests.length };
}

async function inspectViewport(name, viewport, expectedSource, expectedPoster) {
    const page = await browser.newPage({
      viewport,
      deviceScaleFactor: 1,
      colorScheme: "dark",
      isMobile: name === "mobile",
      hasTouch: name === "mobile"
    });
    page.on("pageerror", error => errors.push(name + ": " + error.message));
    page.on("console", message => {
      if (message.type() === "error" && message.location().url.startsWith("http://127.0.0.1:" + port + "/")) {
        errors.push(name + ": " + message.text());
      }
    });
    page.on("requestfailed", request => {
      if (request.url().startsWith("http://127.0.0.1:" + port + "/")) {
        errors.push(name + " request failed: " + request.url() + " — " + request.failure()?.errorText);
      }
    });

    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("http://127.0.0.1:" + port + "/experiments/homepage-cinematic/", { waitUntil: "domcontentloaded" });
    await page.waitForFunction(source => {
      const video = document.getElementById("heroVideo");
      return video && (video.getAttribute("src") || "").includes(source);
    }, expectedSource, { timeout: 12000 });

    await page.waitForFunction(() => {
      const video = document.getElementById("heroVideo");
      return video && video.readyState >= 1;
    }, null, { timeout: 15000 });
    await page.waitForFunction(() => {
      const video = document.getElementById("heroVideo");
      return video && !video.paused && video.classList.contains("is-ready");
    }, null, { timeout: 15000 });
    /* The final staggered hero item has a 520 ms delay and 800 ms duration. */
    await page.waitForTimeout(1750);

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
        videoReadyState: video.readyState,
        videoPlaying: !video.paused,
        videoReadyClass: video.classList.contains("is-ready"),
        videoError: video.error ? video.error.code : null,
        poster: video.poster,
        canPlayWebm: Boolean(video.canPlayType('video/webm; codecs="vp9"')),
        canPlayMp4: Boolean(video.canPlayType('video/mp4; codecs="avc1.42E01E"')),
        navigationLinks: nav.querySelectorAll("a").length
      };
    });

    assert(state.documentWidth <= state.viewportWidth + 1, name + " layout overflows horizontally: " + state.documentWidth + "px.");
    assert(state.bodyWidth <= state.viewportWidth + 1, name + " body overflows horizontally: " + state.bodyWidth + "px.");
    assert(state.videoSource.includes(expectedSource), name + " chose the wrong hero video.");
    assert(state.videoReadyState >= 1 && state.videoPlaying && state.videoReadyClass && state.videoError === null, name + " hero video did not begin playing.");
    assert(state.poster.includes(expectedPoster), name + " chose the wrong hero poster.");
    assert(state.navigationLinks >= 4, name + " navigation links are missing.");
    assert(await page.locator("#heroTitle").evaluate(element => {
      const rect = element.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0 && getComputedStyle(element).visibility === "visible";
    }), name + " hero title is not visible.");

    await page.screenshot({ path: path.join(output, name + ".png"), fullPage: false });

    if (name === "desktop") {
      const motionButton = page.locator("#motionToggle");
      await motionButton.click();
      assert(await motionButton.getAttribute("aria-pressed") === "true", "Desktop motion control did not pause.");
      assert((await page.locator("#motionToggleLabel").textContent()).trim() === "Play motion", "Desktop motion control label did not update.");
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

    const capturePoints = await page.evaluate(() => {
      const viewport = innerHeight;
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - viewport);
      const point = (id, fraction = 0) => {
        const element = document.getElementById(id);
        const top = element.getBoundingClientRect().top + window.scrollY;
        const available = Math.max(0, element.scrollHeight - viewport);
        return {
          name: id + (fraction === 0 ? "" : "-" + Math.round(fraction * 100)),
          top: Math.min(maxScroll, Math.max(0, Math.round(top + available * fraction)))
        };
      };
      return [
        point("work"),
        point("work", 0.5),
        point("work", 1),
        point("about"),
        point("approach"),
        point("elsewhere"),
        point("contact")
      ];
    });
    let lastProgress = 0;
    const expectedActiveLinks = new Map([
      ["work", "#work"],
      ["about", "#about"],
      ["approach", "#approach"],
      ["elsewhere", "#elsewhere"],
      ["contact", "#contact"]
    ]);
    for (const capture of capturePoints) {
      await page.evaluate(top => window.scrollTo({ top, behavior: "instant" }), capture.top);
      await page.waitForFunction(top => Math.abs(window.scrollY - top) <= 2, capture.top);
      await page.waitForTimeout(450);

      const navigationState = await page.evaluate(() => ({
        active: document.querySelector('.site-nav a[aria-current="location"], .header-contact[aria-current="location"]')?.getAttribute("href") || null,
        progress: Number.parseFloat(getComputedStyle(document.querySelector(".site-header")).getPropertyValue("--scroll-progress")) || 0
      }));
      assert(navigationState.progress + 0.15 >= lastProgress, name + " scroll progress moved backwards.");
      lastProgress = navigationState.progress;
      const expectedActive = expectedActiveLinks.get(capture.name);
      if (expectedActive) {
        assert(navigationState.active === expectedActive, name + " active navigation is wrong at " + capture.name + ": " + navigationState.active);
      }

      await page.screenshot({ path: path.join(output, name + "-" + capture.name + ".png"), fullPage: false });
    }
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    const identityCard = page.locator(".identity-card");
    await identityCard.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => {
      const image = document.getElementById("identityConstellation");
      return image && image.complete && image.naturalWidth === 1000 && image.naturalHeight === 1000;
    }, null, { timeout: 10000 });
    await page.waitForFunction(() => {
      const video = document.getElementById("heroVideo");
      const hero = document.getElementById("top");
      return video && video.paused && hero.getBoundingClientRect().bottom <= 0;
    }, null, { timeout: 6000 });
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await page.waitForFunction(() => {
      const video = document.getElementById("heroVideo");
      return video && !video.paused && video.classList.contains("is-ready");
    }, null, { timeout: 15000 });
    const identityBox = await identityCard.boundingBox();
    assert(identityBox && identityBox.width <= viewport.width + 1, name + " identity card exceeds the viewport.");
    assert((await page.locator("#identityCardName").textContent()).trim() === "Robiul Rumman Razim", name + " identity-card name is missing.");
    await identityCard.screenshot({ path: path.join(output, name + "-identity-card.png") });
    if (name === "mobile") {
      const touchState = await identityCard.evaluate(element => {
        const rect = element.getBoundingClientRect();
        element.dispatchEvent(new PointerEvent("pointermove", {
          bubbles: true,
          clientX: rect.left + rect.width * 0.9,
          clientY: rect.top + rect.height * 0.1,
          pointerType: "touch",
          isPrimary: true
        }));
        return {
          maxTouchPoints: navigator.maxTouchPoints,
          coarsePointer: matchMedia("(pointer: coarse)").matches,
          noHover: matchMedia("(hover: none)").matches,
          rx: element.style.getPropertyValue("--rx"),
          ry: element.style.getPropertyValue("--ry")
        };
      });
      assert(touchState.maxTouchPoints > 0,
        "Mobile browser did not expose touch input: " + JSON.stringify(touchState));
      assert(touchState.rx === "" && touchState.ry === "",
        "Touch input must not tilt the identity card: " + JSON.stringify(touchState));
    }
    if (name === "desktop") {
      await identityCard.evaluate(element => {
        const rect = element.getBoundingClientRect();
        element.dispatchEvent(new PointerEvent("pointermove", {
          bubbles: true,
          clientX: rect.left + 24,
          clientY: rect.top + 22,
          pointerType: "mouse"
        }));
      });
      await page.waitForFunction(() => {
        const element = document.querySelector(".identity-card");
        return element?.style.getPropertyValue("--rx") !== "" &&
          element?.style.getPropertyValue("--ry") !== "";
      }, null, { timeout: 3000 });
      const tilt = await identityCard.evaluate(element => ({
        transform: getComputedStyle(element).transform,
        rx: element.style.getPropertyValue("--rx"),
        ry: element.style.getPropertyValue("--ry")
      }));
      assert(tilt.transform !== "none" && tilt.rx !== "" && tilt.ry !== "",
        "Desktop identity card should respond to a fine-pointer tilt.");
      await identityCard.evaluate(element => {
        element.dispatchEvent(new PointerEvent("pointerleave", { bubbles: true, pointerType: "mouse" }));
      });
    }
    await page.close();
    return state;
  }


async function inspectH264Selection() {
  const variants = [
    { name: "desktop", viewport: { width: 1440, height: 960 }, mobile: false, codec: "avc1.640034" },
    { name: "mobile", viewport: { width: 390, height: 844 }, mobile: true, codec: "avc1.64002A" }
  ];
  const results = [];

  for (const variant of variants) {
    const page = await browser.newPage({
      viewport: variant.viewport,
      deviceScaleFactor: 1,
      colorScheme: "dark",
      isMobile: variant.mobile,
      hasTouch: variant.mobile
    });
    page.on("pageerror", error => errors.push("h264-" + variant.name + ": " + error.message));
    page.on("console", message => {
      if (message.type() === "error" && message.location().url.startsWith("http://127.0.0.1:" + port + "/")) {
        errors.push("h264-" + variant.name + ": " + message.text());
      }
    });
    await page.addInitScript(() => {
      const nativeCanPlayType = HTMLMediaElement.prototype.canPlayType;
      HTMLMediaElement.prototype.canPlayType = function (type) {
        if (type.startsWith("video/webm")) return "";
        return nativeCanPlayType.call(this, type);
      };
    });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("http://127.0.0.1:" + port + "/experiments/homepage-cinematic/", { waitUntil: "domcontentloaded" });

    await page.waitForFunction(() => {
      const video = document.getElementById("heroVideo");
      return video && (video.getAttribute("src") || "").endsWith(".mp4");
    }, null, { timeout: 12000 });
    await page.waitForFunction(() => {
      const video = document.getElementById("heroVideo");
      return video && video.readyState >= 1;
    }, null, { timeout: 15000 });
    await page.waitForFunction(() => {
      const video = document.getElementById("heroVideo");
      return video && !video.paused && video.classList.contains("is-ready");
    }, null, { timeout: 15000 });

    const state = await page.evaluate(codec => {
      const video = document.getElementById("heroVideo");
      return {
        source: video.getAttribute("src"),
        expectedCodec: codec,
        codecSupport: video.canPlayType('video/mp4; codecs="' + codec + '"'),
        readyState: video.readyState,
        playing: !video.paused && video.classList.contains("is-ready"),
        error: video.error ? video.error.code : null
      };
    }, variant.codec);
    assert(state.source.endsWith(".mp4"), variant.name + " did not select the H.264 fallback.");
    assert(state.codecSupport.length > 0, variant.name + " H.264 profile-level capability query failed.");
    assert(state.readyState >= 1 && state.playing && state.error === null,
      variant.name + " H.264 fallback failed to start: " + JSON.stringify(state));
    results.push({ ...state, variant: variant.name });
    await page.close();
  }
  return results;
}

async function inspectResponsiveLayouts() {
  const matrix = [
    { width: 320, height: 740 },
    { width: 360, height: 780 },
    { width: 375, height: 812 },
    { width: 680, height: 900 },
    { width: 681, height: 900 },
    { width: 768, height: 900 },
    { width: 820, height: 900 },
    { width: 1024, height: 900 },
    { width: 1040, height: 900 },
    { width: 1041, height: 960 },
    { width: 1280, height: 960 },
    { width: 1920, height: 1080 }
  ];
  const screenshotWidths = new Set([320, 768, 1024, 1920]);
  const results = [];

  for (const viewport of matrix) {
    const page = await browser.newPage({ viewport, deviceScaleFactor: 1, colorScheme: "dark" });
    page.on("pageerror", error => errors.push("responsive-" + viewport.width + ": " + error.message));
    page.on("console", message => {
      if (message.type() === "error" && message.location().url.startsWith("http://127.0.0.1:" + port + "/")) {
        errors.push("responsive-" + viewport.width + ": " + message.text());
      }
    });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("http://127.0.0.1:" + port + "/experiments/homepage-cinematic/", { waitUntil: "domcontentloaded" });
    await page.evaluate(() => document.fonts?.ready);
    await page.waitForTimeout(100);

    const state = await page.evaluate(() => {
      const box = selector => {
        const element = document.querySelector(selector);
        if (!element) return null;
        const rect = element.getBoundingClientRect();
        const visible = getComputedStyle(element).display !== "none" && rect.width > 0 && rect.height > 0;
        return { visible, left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom };
      };
      const grid = document.querySelector(".project-grid");
      return {
        viewportWidth: innerWidth,
        documentWidth: document.documentElement.scrollWidth,
        bodyWidth: document.body.scrollWidth,
        mobileMenuExpected: innerWidth <= 680,
        mobileMenuVisible: box("#menuToggle")?.visible || false,
        navVisible: box("#siteNav")?.visible || false,
        projectGridBox: (() => {
          const element = document.querySelector(".project-grid");
          if (!element) return null;
          const rect = element.getBoundingClientRect();
          const style = getComputedStyle(element);
          return {
            left: rect.left, right: rect.right, width: rect.width,
            clientWidth: element.clientWidth, scrollWidth: element.scrollWidth,
            display: style.display, gridTemplateColumns: style.gridTemplateColumns,
            parent: element.parentElement ? {
              className: element.parentElement.className,
              width: element.parentElement.getBoundingClientRect().width,
              clientWidth: element.parentElement.clientWidth,
              scrollWidth: element.parentElement.scrollWidth
            } : null
          };
        })(),
        overflowingElements: [...document.querySelectorAll("body *")].map(element => {
          const rect = element.getBoundingClientRect();
          const style = getComputedStyle(element);
          const ancestors = [];
          let parent = element.parentElement;
          while (parent && ancestors.length < 7) {
            const box = parent.getBoundingClientRect();
            ancestors.push({
              tag: parent.tagName.toLowerCase(),
              id: parent.id || null,
              className: typeof parent.className === "string" ? parent.className : null,
              left: Math.round(box.left * 10) / 10,
              right: Math.round(box.right * 10) / 10,
              width: Math.round(box.width * 10) / 10,
              display: getComputedStyle(parent).display
            });
            parent = parent.parentElement;
          }
          return {
            tag: element.tagName.toLowerCase(),
            id: element.id || null,
            className: typeof element.className === "string" ? element.className : null,
            text: (element.textContent || "").trim().replace(/\\s+/g, " ").slice(0, 55),
            left: Math.round(rect.left * 10) / 10,
            right: Math.round(rect.right * 10) / 10,
            width: Math.round(rect.width * 10) / 10,
            display: style.display,
            position: style.position,
            ancestors
          };
        }).filter(item => item.display !== "none" && (item.left < -1 || item.right > innerWidth + 1))
          .sort((a, b) => b.right - a.right).slice(0, 5),
        boxes: {
          brand: box(".brand"),
          nav: box("#siteNav"),
          contact: box(".header-contact"),
          menu: box("#menuToggle"),
          heroTitle: box("#heroTitle")
        },
        projectGrid: grid ? { clientWidth: grid.clientWidth, scrollWidth: grid.scrollWidth } : null
      };
    });

    assert(state.documentWidth <= viewport.width + 1,
      viewport.width + "px layout overflows document: " + state.documentWidth + "px. Grid: " + JSON.stringify(state.projectGridBox) + " Offenders: " + JSON.stringify(state.overflowingElements));
    assert(state.bodyWidth <= viewport.width + 1, viewport.width + "px layout overflows body: " + state.bodyWidth + "px.");
    assert(state.mobileMenuVisible === state.mobileMenuExpected, viewport.width + "px mobile-menu breakpoint is incorrect.");
    assert(state.navVisible === !state.mobileMenuExpected, viewport.width + "px navigation visibility is incorrect.");
    assert(state.boxes.brand?.visible && state.boxes.heroTitle?.visible, viewport.width + "px brand or hero title is missing.");
    assert(state.boxes.heroTitle.right <= viewport.width + 1, viewport.width + "px hero title extends beyond the viewport.");
    assert(state.projectGrid && state.projectGrid.scrollWidth <= state.projectGrid.clientWidth + 1, viewport.width + "px project grid has internal horizontal overflow.");

    const visibleHeaderBoxes = Object.entries({
      brand: state.boxes.brand,
      nav: state.boxes.nav,
      contact: state.boxes.contact,
      menu: state.boxes.menu
    }).filter(([, value]) => value?.visible);
    for (let left = 0; left < visibleHeaderBoxes.length; left += 1) {
      for (let right = left + 1; right < visibleHeaderBoxes.length; right += 1) {
        const [leftName, leftBox] = visibleHeaderBoxes[left];
        const [rightName, rightBox] = visibleHeaderBoxes[right];
        const horizontalOverlap = Math.min(leftBox.right, rightBox.right) - Math.max(leftBox.left, rightBox.left);
        const verticalOverlap = Math.min(leftBox.bottom, rightBox.bottom) - Math.max(leftBox.top, rightBox.top);
        assert(horizontalOverlap <= 1 || verticalOverlap <= 1,
          viewport.width + "px header elements overlap: " + leftName + " / " + rightName + ".");
      }
    }

    if (screenshotWidths.has(viewport.width)) {
      await page.screenshot({ path: path.join(output, "responsive-" + viewport.width + ".png"), fullPage: false });
    }
    results.push({
      width: viewport.width,
      height: viewport.height,
      documentWidth: state.documentWidth,
      mobileMenu: state.mobileMenuVisible,
      navigation: state.navVisible
    });
    await page.close();
  }
  return results;
}

  const desktop = await inspectViewport("desktop", { width: 1440, height: 960 }, "hero-desktop", "hero-poster.svg");
  const mobile = await inspectViewport("mobile", { width: 390, height: 844 }, "hero-mobile", "hero-poster-mobile.svg");
  const h264Fallback = await inspectH264Selection();
  const responsiveMediaSwitch = await inspectResponsiveMediaSwitch();
  const responsive = await inspectResponsiveLayouts();
  const reducedMotion = await inspectReducedMotion();
  const dataSaver = await inspectDataSaver();
  const unsupportedMedia = await inspectUnsupportedMedia();
  const offscreenLazyLoad = await inspectOffscreenLazyLoad();
  const keyboard = await inspectKeyboardAccess();
  assert(errors.length === 0, "Browser console/page errors: " + errors.join(" | "));

  process.stdout.write(JSON.stringify({ desktop, mobile, h264Fallback, responsiveMediaSwitch, responsive, reducedMotion, dataSaver, unsupportedMedia, offscreenLazyLoad, keyboard, consoleErrors: errors.length }, null, 2) + "\n");
  process.stdout.write("Homepage cinematic browser smoke tests passed.\n");
} finally {
  if (browser) await browser.close();
  await new Promise(resolve => server.close(() => resolve()));
}
