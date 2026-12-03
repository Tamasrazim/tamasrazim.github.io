(() => {
  "use strict";

  const THREE_URLS = [
    "https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.webgpu.js",
    "https://unpkg.com/three@0.180.0/build/three.webgpu.js"
  ];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = (a, b, t) => {
    const x = clamp((t - a) / (b - a), 0, 1);
    return x * x * (3 - 2 * x);
  };
  const lerp = (a, b, t) => a + (b - a) * t;

  setupNavigation();
  setupFogWipe();
  setupProductGrid();
  setupReveal();
  setupPageProgress();
  setupChapterIndex();
  setupTrilyvaFilm();

  function setupNavigation() {
    const button = document.getElementById("mobile-menu");
    const nav = document.querySelector(".navigation");
    if (!button || !nav) return;
    button.addEventListener("click", () => {
      const open = nav.classList.toggle("open");
      button.setAttribute("aria-expanded", String(open));
    });
    nav.querySelectorAll("a").forEach(link => link.addEventListener("click", () => {
      nav.classList.remove("open");
      button.setAttribute("aria-expanded", "false");
    }));
  }

  function setupFogWipe() {
    const panel = document.getElementById("frost-panel");
    const canvas = document.getElementById("fog-canvas");
    if (!panel || !canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;
    let width = 1, height = 1, dpr = 1, strokes = [];
    let cleared = false;
    function resize() {
      const rect = panel.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = width + "px";
      canvas.style.height = height + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      paintFog();
      strokes.forEach(s => erase(s.x, s.y, s.radius));
    }
    function paintFog() {
      ctx.clearRect(0, 0, width, height);
      const fog = ctx.createLinearGradient(0, 0, width, height);
      fog.addColorStop(0, "rgba(225,230,210,.24)");
      fog.addColorStop(.42, "rgba(190,198,177,.16)");
      fog.addColorStop(1, "rgba(218,205,164,.2)");
      ctx.fillStyle = fog;
      ctx.fillRect(0, 0, width, height);
      let seed = 8917;
      const random = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
      };
      for (let i = 0; i < 1800; i++) {
        const x = random() * width, y = random() * height;
        const r = .3 + random() * 1.4;
        ctx.fillStyle = random() > .5 ? "rgba(255,255,240,.075)" : "rgba(5,9,5,.055)";
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      const haze = ctx.createRadialGradient(width * .48, height * .44, 5, width * .48, height * .44, width * .65);
      haze.addColorStop(0, "rgba(239,240,219,.22)");
      haze.addColorStop(1, "rgba(239,240,219,0)");
      ctx.fillStyle = haze;
      ctx.fillRect(0, 0, width, height);
    }
    function erase(x, y, radius) {
      ctx.save();
      ctx.globalCompositeOperation = "destination-out";
      const brush = ctx.createRadialGradient(x, y, radius * .08, x, y, radius);
      brush.addColorStop(0, "rgba(0,0,0,.96)");
      brush.addColorStop(.62, "rgba(0,0,0,.72)");
      brush.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = brush;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    panel.addEventListener("pointermove", event => {
      const rect = panel.getBoundingClientRect();
      const x = event.clientX - rect.left, y = event.clientY - rect.top;
      const radius = Math.max(48, Math.min(92, width * .19));
      erase(x, y, radius);
      strokes.push({ x, y, radius });
      if (strokes.length > 900) strokes.shift();
      if (!cleared) {
        cleared = true;
        panel.classList.add("is-wiped");
        const hint = panel.querySelector(".wipe-instruction");
        if (hint) hint.classList.add("is-dimmed");
      }
    }, { passive: true });
    panel.addEventListener("pointerdown", event => {
      if (event.pointerType === "touch") {
        const rect = panel.getBoundingClientRect();
        const x = event.clientX - rect.left, y = event.clientY - rect.top;
        erase(x, y, Math.max(64, width * .22));
        strokes.push({ x, y, radius: Math.max(64, width * .22) });
      }
    }, { passive: true });
    if (typeof ResizeObserver !== "undefined") new ResizeObserver(resize).observe(panel);
    else window.addEventListener("resize", resize, { passive: true });
    resize();
  }

  function setupProductGrid() {
    const root = document.getElementById("product-grid");
    const list = Array.isArray(window.BNC_PRODUCTS) ? window.BNC_PRODUCTS : [];
    const count = document.getElementById("product-count");
    if (!root) return;
    if (count) count.textContent = String(list.length).padStart(2, "0");
    const escape = value => String(value == null ? "" : value).replace(/[&<>"']/g, char => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[char]));
    if (!list.length) {
      root.innerHTML = '<div class="product-loading">The product list could not be loaded. Open the full catalogue or contact BNC AgroCare.</div>';
      return;
    }
    const packshots = {
      "02": "./catalog/IMG-20260713-WA0002.jpg",
      "03": "./catalog/IMG-20260713-WA0000.jpg",
      "07": "./catalog/IMG-20260713-WA0001.jpg",
      "09": "./catalog/IMG-20260713-WA0003.jpg"
    };
    root.innerHTML = list.map(product => {
      const packs = Array.isArray(product.packs) ? product.packs : [];
      const photo = packshots[product.code];
      return '<article class="product-card reveal' + (photo ? ' has-image' : '') + '">' +
        '<div class="product-card-head"><span>PRODUCT / ' + escape(product.code) + '</span><span class="product-pack-count">' + packs.length + ' PACK FORMAT' + (packs.length === 1 ? "" : "S") + '</span></div>' +
        '<div class="product-main"><div class="product-copy"><h3>' + escape(product.name) + '</h3><div class="pack-heading">SUPPLIED PACK FORMATS</div></div>' +
        (photo ? '<div class="product-visual"><img src="' + photo + '" alt="' + escape(product.name) + ' product pack" loading="lazy" decoding="async"></div>' : '') +
        '</div>' +
        '<div class="product-packs">' + packs.map(pack => '<span class="product-pack">' + escape(pack) + '</span>').join("") + '</div>' +
        '</article>';
    }).join("");
    observeReveals(root);
  }

  function setupReveal() {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    observeReveals(document);
  }
  function observeReveals(root) {
    const nodes = root.querySelectorAll ? root.querySelectorAll(".reveal:not(.is-visible)") : [];
    if (!("IntersectionObserver" in window)) {
      nodes.forEach(node => node.classList.add("is-visible"));
      return;
    }
    if (!window.__bncRevealObserver) {
      window.__bncRevealObserver = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          window.__bncRevealObserver.unobserve(entry.target);
        });
      }, { threshold: .12, rootMargin: "0px 0px -5% 0px" });
    }
    nodes.forEach(node => window.__bncRevealObserver.observe(node));
  }

  function setupChapterIndex() {
    const output = document.querySelector(".topbar-index b");
    const hudTitle = document.getElementById("scene-hud-title");
    const hudDetail = document.getElementById("scene-hud-detail");
    const hudCounter = document.getElementById("scene-hud-counter");
    const hudProgress = document.getElementById("scene-hud-progress");
    const chapters = Array.from(document.querySelectorAll("main .chapter[data-chapter]"));
    if (!chapters.length) return;

    const stages = {
      arrival: { title: "THE SPECIMEN", detail: "A CLOSER LOOK AT THE MUSTARD PLANT" },
      field: { title: "THROUGH THE ROWS", detail: "A FIELD BUILT FROM INDIVIDUAL PLANTS" },
      growth: { title: "THE CANOPY", detail: "LEAVES, BLOSSOMS AND SEED PODS" },
      products: { title: "PRODUCT RANGE", detail: "THE BNC AGROCARE RANGE" },
      contact: { title: "DIRECT CONTACT", detail: "SPEAK WITH THE BNC AGROCARE TEAM" }
    };
    const total = String(chapters.length).padStart(2, "0");
    let activeChapter = null;

    function activate(chapter) {
      if (!chapter || chapter === activeChapter) return;
      activeChapter = chapter;
      const index = chapters.indexOf(chapter) + 1;
      const stage = stages[chapter.dataset.chapter] || {
        title: "BNC AGROCARE",
        detail: "CARE FOR EVERY GROWING SEASON"
      };
      if (output) output.textContent = String(index).padStart(2, "0") + " / " + total;
      if (hudTitle) hudTitle.textContent = stage.title;
      if (hudDetail) hudDetail.textContent = stage.detail;
      if (hudCounter) hudCounter.textContent = String(index).padStart(2, "0") + " / " + total;
      if (hudProgress) hudProgress.style.width = ((index / chapters.length) * 100) + "%";
    }

    activate(chapters[0]);
    if (!("IntersectionObserver" in window)) {
      const update = () => {
        const center = window.innerHeight * .5;
        const current = chapters.find(chapter => {
          const rect = chapter.getBoundingClientRect();
          return rect.top <= center && rect.bottom > center;
        }) || chapters.reduce((nearest, chapter) => {
          const distance = Math.abs(chapter.getBoundingClientRect().top - center);
          return distance < Math.abs(nearest.getBoundingClientRect().top - center) ? chapter : nearest;
        }, chapters[0]);
        activate(current);
      };
      window.addEventListener("scroll", update, { passive: true });
      window.addEventListener("resize", update, { passive: true });
      update();
      return;
    }

    const ratios = new Map(chapters.map(chapter => [chapter, 0]));
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => ratios.set(entry.target, entry.isIntersecting ? entry.intersectionRatio : 0));
      let active = chapters[0];
      let highest = -1;
      chapters.forEach(chapter => {
        const ratio = ratios.get(chapter) || 0;
        if (ratio > highest) {
          highest = ratio;
          active = chapter;
        }
      });
      activate(active);
    }, { threshold: [0, .12, .3, .5, .7, 1] });

    chapters.forEach(chapter => observer.observe(chapter));
  }

  function setupPageProgress() {
    const bar = document.getElementById("page-progress");
    let raf = 0;
    const draw = () => {
      raf = 0;
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const p = clamp(window.scrollY / max, 0, 1);
      document.documentElement.style.setProperty("--progress", p.toFixed(4));
      if (bar) bar.style.width = (p * 100) + "%";
    };
    window.addEventListener("scroll", () => {
      if (!raf) raf = requestAnimationFrame(draw);
    }, { passive: true });
    window.addEventListener("resize", draw, { passive: true });
    draw();
  }

  function setupTrilyvaFilm() {
    const canvas = document.getElementById("film-canvas");
    if (!canvas || typeof window.renderFrame !== "function") return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;
    const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let width = 1, height = 1, dpr = 1, raf = 0, start = performance.now(), running = false;
    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, window.innerWidth);
      height = Math.max(1, window.innerHeight);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = width + "px";
      canvas.style.height = height + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw(performance.now());
    }
    function draw(now) {
      const time = motionPreference.matches ? 0 : ((now - start) / 1000) % 12;
      const fps = 60;
      const frame = Math.floor(time * fps) % 720;
      window.renderFrame(time, frame, fps, ctx, width, height);
    }
    function tick(now) {
      if (!running || document.hidden || motionPreference.matches) return;
      draw(now);
      raf = requestAnimationFrame(tick);
    }
    function startLoop() {
      if (running || document.hidden || motionPreference.matches) {
        if (motionPreference.matches) draw(performance.now());
        return;
      }
      running = true;
      start = performance.now();
      raf = requestAnimationFrame(tick);
    }
    function stopLoop() {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    }
    function syncMotion() {
      stopLoop();
      if (motionPreference.matches) draw(performance.now());
      else startLoop();
    }
    window.addEventListener("resize", resize, { passive: true });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) stopLoop();
      else startLoop();
    });
    if (typeof motionPreference.addEventListener === "function") {
      motionPreference.addEventListener("change", syncMotion);
    } else if (typeof motionPreference.addListener === "function") {
      motionPreference.addListener(syncMotion);
    }
    resize();
    startLoop();
  }

  async function bootExperience() {
    const canvas = document.getElementById("world-canvas");
    if (!canvas) return;

    // Prefer Three.js WebGPURenderer. It uses native WebGPU when available
    // and can use WebGL2 as its own compatibility backend when needed.
    let THREE = null;
    let importError = null;
    for (const source of THREE_URLS) {
      try {
        THREE = await import(source);
        if (typeof THREE.WebGPURenderer !== "function") {
          throw new Error("This Three.js build does not expose WebGPURenderer.");
        }
        break;
      } catch (error) {
        importError = error;
        THREE = null;
        console.warn("BNC Three.js WebGPU source failed; trying the next source.", source, error);
      }
    }
    if (!THREE) {
      throw new Error("Three.js WebGPURenderer could not be loaded from either CDN.", { cause: importError });
    }

    const renderer = new THREE.WebGPURenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
      forceWebGL: false
    });
    await renderer.init();

    const scene = new THREE.Scene();
    scene.background = null;
    scene.fog = new THREE.FogExp2(0xc5bdab, 0.00345);
    const camera = new THREE.PerspectiveCamera(39, window.innerWidth / window.innerHeight, 0.1, 520);
    camera.position.set(0, 3.25, 10.8);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.innerWidth < 700 ? 1.2 : 1.5));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    if (renderer.shadowMap) {
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }

    scene.add(new THREE.HemisphereLight(0xe3edf0, 0x5a4937, 1.24));

    const sun = new THREE.DirectionalLight(0xffe2bd, 3.35);
    sun.position.set(-38, 58, -62);
    sun.target.position.set(0, 0, -45);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -78;
    sun.shadow.camera.right = 78;
    sun.shadow.camera.top = 64;
    sun.shadow.camera.bottom = -64;
    sun.shadow.camera.near = .5;
    sun.shadow.camera.far = 260;
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.bias = -0.00012;
    sun.shadow.normalBias = 0.028;
    sun.shadow.radius = 2.6;
    scene.add(sun, sun.target);

    const skyFill = new THREE.DirectionalLight(0xd5e3d9, .52);
    skyFill.position.set(48, 25, -8);
    skyFill.target.position.set(0, 0, -48);
    skyFill.castShadow = false;
    scene.add(skyFill, skyFill.target);

    const warmRim = new THREE.DirectionalLight(0xffd8a2, .24);
    warmRim.position.set(-12, 18, -156);
    warmRim.target.position.set(0, 1, -72);
    warmRim.castShadow = false;
    scene.add(warmRim, warmRim.target);

    const [detail, specimen] = await Promise.all([
      import("./environment.mjs?v=20261203-02"),
      import("./mustard-specimen.mjs?v=20261203-02")
    ]);
    let seed = 1912026;
    const random = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    const world = new THREE.Group();
    world.name = "BNC / Living Field";
    scene.add(world);

    const atmosphere = detail.createAtmosphere(THREE, scene, random);
    const terrain = detail.createTerrain(THREE, random);
    world.add(terrain.ground, terrain.horizon);

    const fieldAssets = specimen.createMustardFieldAssets(THREE);
    const mustardField = detail.createMustardField(THREE, world, random, fieldAssets);
    const grass = detail.createGrassField(THREE, world, random);
    const fieldDetails = detail.createFieldDetails(THREE, world, random);

    const plant = specimen.createMustardSpecimen(THREE, random, { profile: "bari-sarisha-11" });
    // The botanical module is authored in metres; the cinematic field uses
    // 0.32 m per world unit. Keep this adapter outside the specimen geometry.
    plant.position.set(2.05, .33, 2.5);
    plant.scale.setScalar(3.125);
    plant.traverse(object => {
      if (object.isMesh) {
        object.castShadow = true;
        object.receiveShadow = true;
      }
    });
    scene.add(plant);

    const pollen = detail.createPollen(THREE, random);
    scene.add(pollen.points);

    // Three.js r180 WebGPU depth-of-field pipeline. If the post-processing
    // addon cannot load, the normal renderer remains available.
    let postProcessing = null;
    let focusDistanceNode = null;
    let focalLengthNode = null;
    let bokehScaleNode = null;
    try {
      const [tsl, dofModule] = await Promise.all([
        import("three/tsl"),
        import("three/addons/tsl/display/DepthOfFieldNode.js")
      ]);
      const scenePass = tsl.pass(scene, camera);
      focusDistanceNode = tsl.uniform(7);
      focalLengthNode = tsl.uniform(34);
      bokehScaleNode = tsl.uniform(1.9);
      const dofPass = dofModule.dof(
        scenePass.getTextureNode(),
        scenePass.getViewZNode(),
        focusDistanceNode,
        focalLengthNode,
        bokehScaleNode
      );
      postProcessing = new THREE.PostProcessing(renderer);
      postProcessing.outputNode = dofPass;
    } catch (error) {
      console.warn("BNC depth-of-field is unavailable; using the standard field renderer.", error);
    }

    const focusTarget = new THREE.Vector3();
    // Timed camera marks form one continuous field-film move:
    // specimen macro -> crop-height passage -> canopy reveal -> aerial field.
    const cameraKeys = [
      { at: 0, pos: [2.35, 2.8, 9.4], target: [2.0, 1.62, 2.5], fov: 34, focalLength: 38, bokehScale: 2.05, roll: -.004 },
      { at: .115, pos: [1.95, 2.62, 7.1], target: [2.0, 2.22, 2.62], fov: 31, focalLength: 48, bokehScale: 2.15, roll: .003 },
      { at: .245, pos: [-1.8, 3.8, 13.2], target: [-.2, 1.4, -12], fov: 37, focalLength: 56, bokehScale: 1.85, roll: .006 },
      { at: .385, pos: [6.2, 7.6, 28], target: [0, .9, -34], fov: 41, focalLength: 70, bokehScale: 1.65, roll: -.005 },
      { at: .54, pos: [-11.5, 14.2, 54], target: [0, .45, -63], fov: 45, focalLength: 83, bokehScale: 1.48, roll: -.008 },
      { at: .69, pos: [16, 22, 84], target: [0, .55, -90], fov: 43, focalLength: 91, bokehScale: 1.32, roll: .005 },
      { at: .85, pos: [-27, 32, 120], target: [0, .7, -105], fov: 40, focalLength: 96, bokehScale: 1.2, roll: -.003 },
      { at: 1, pos: [0, 43, 138], target: [0, .8, -112], fov: 39, focalLength: 96, bokehScale: 1.12, roll: 0 }
    ];
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    let scrollProgress = 0;
    let cameraProgress = 0;
    let lastFrameTime = 0;
    const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reduced = reducedQuery.matches;
    const onReducedMotionChange = event => { reduced = event.matches; };
    if (typeof reducedQuery.addEventListener === "function") {
      reducedQuery.addEventListener("change", onReducedMotionChange);
    } else if (typeof reducedQuery.addListener === "function") {
      reducedQuery.addListener(onReducedMotionChange);
    }

    function resize() {
      camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
      camera.fov = window.innerWidth < 700 ? 43 : 39;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.innerWidth < 700 ? 1.2 : 1.5));
      renderer.setSize(window.innerWidth, window.innerHeight, false);
    }
    function sampleCamera(progress) {
      const t = clamp(progress, 0, 1);
      let segment = cameraKeys.length - 2;
      for (let i = 0; i < cameraKeys.length - 1; i++) {
        if (t >= cameraKeys[i].at && t <= cameraKeys[i + 1].at) {
          segment = i;
          break;
        }
      }

      const a = cameraKeys[segment];
      const b = cameraKeys[segment + 1];
      const previous = cameraKeys[Math.max(0, segment - 1)];
      const next = cameraKeys[Math.min(cameraKeys.length - 1, segment + 2)];
      const duration = b.at - a.at;
      const u = clamp((t - a.at) / duration, 0, 1);
      const u2 = u * u;
      const u3 = u2 * u;
      const h00 = 2 * u3 - 3 * u2 + 1;
      const h10 = u3 - 2 * u2 + u;
      const h01 = -2 * u3 + 3 * u2;
      const h11 = u3 - u2;

      const valueAt = (key, property, axis) =>
        axis === undefined ? key[property] : key[property][axis];
      const interpolate = (property, axis) => {
        const p0 = valueAt(previous, property, axis);
        const p1 = valueAt(a, property, axis);
        const p2 = valueAt(b, property, axis);
        const p3 = valueAt(next, property, axis);
        const m1 = segment === 0 ? 0 : ((p2 - p0) / (b.at - previous.at)) * duration;
        const m2 = segment === cameraKeys.length - 2 ? 0 : ((p3 - p1) / (next.at - a.at)) * duration;
        return h00 * p1 + h10 * m1 + h01 * p2 + h11 * m2;
      };

      return {
        pos: [0, 1, 2].map(axis => interpolate("pos", axis)),
        target: [0, 1, 2].map(axis => interpolate("target", axis)),
        fov: clamp(interpolate("fov"), 30, 48),
        focalLength: clamp(interpolate("focalLength"), 28, 100),
        bokehScale: clamp(interpolate("bokehScale"), .35, 2.2),
        roll: clamp(interpolate("roll"), -.02, .02)
      };
    }
    function updateScroll() {
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      scrollProgress = clamp(window.scrollY / max, 0, 1);
    }
    window.addEventListener("scroll", updateScroll, { passive: true });
    window.addEventListener("resize", resize, { passive: true });
    window.addEventListener("pointermove", event => {
      if (event.pointerType === "touch") return;
      pointer.tx = (event.clientX / Math.max(1, window.innerWidth) - .5) * .28;
      pointer.ty = (event.clientY / Math.max(1, window.innerHeight) - .5) * .18;
    }, { passive: true });
    updateScroll();
    cameraProgress = scrollProgress;
    resize();

    let animationFrame = 0;
    let running = false;
    let graphicsFailed = false;
    let lastRenderAt = -Infinity;
    const renderInterval = 1000 / 60;
    function tick(now) {
      if (!running) return;
      animationFrame = requestAnimationFrame(tick);
      if (now - lastRenderAt < renderInterval) return;
      lastRenderAt = now;
      const time = now * .001;
      const delta = lastFrameTime ? Math.min(.05, (now - lastFrameTime) / 1000) : 1 / 60;
      lastFrameTime = now;
      const drift = reduced ? 0 : time;
      pointer.x = lerp(pointer.x, pointer.tx, .035);
      pointer.y = lerp(pointer.y, pointer.ty, .035);

      // A short, frame-rate-independent follow keeps scroll input fluid without
      // making the camera feel detached from the reader's position.
      const cameraFollow = reduced ? 1 : 1 - Math.exp(-delta * 9);
      cameraProgress += (scrollProgress - cameraProgress) * cameraFollow;
      const pose = sampleCamera(cameraProgress);
      camera.position.set(
        pose.pos[0] + pointer.x * (1 - cameraProgress * .45),
        pose.pos[1] - pointer.y * (1 - cameraProgress * .45),
        pose.pos[2]
      );
      camera.lookAt(pose.target[0], pose.target[1], pose.target[2]);
      camera.rotation.z = pose.roll + pointer.x * .006;
      if (Math.abs(camera.fov - pose.fov) > .02) {
        camera.fov = pose.fov;
        camera.updateProjectionMatrix();
      }
      if (focusDistanceNode) {
        focusTarget.set(pose.target[0], pose.target[1], pose.target[2]);
        focusDistanceNode.value = camera.position.distanceTo(focusTarget);
        focalLengthNode.value = pose.focalLength;
        bokehScaleNode.value = pose.bokehScale;
      }
      plant.rotation.y = reduced ? 0 : .04 * Math.sin(drift * .25);
      plant.userData.leaves.forEach((leaf, index) => {
        const amount = reduced ? 0 :
          Math.sin(drift * (1.03 + index * .045) + leaf.userData.phase) * .052 * (leaf.userData.windWeight || 1);
        leaf.rotation.z = leaf.userData.baseZ + amount;
        leaf.rotation.y = leaf.userData.baseY + (reduced ? 0 : Math.sin(drift * .7 + leaf.userData.phase) * .03);
      });
      plant.userData.branches.forEach(branch => {
        const amount = reduced ? 0 :
          Math.sin(drift * .78 + branch.userData.phase) * .034 * branch.userData.windWeight;
        branch.rotation.z = branch.userData.baseZ + amount;
      });
      plant.userData.flowerClusters.forEach((cluster, index) => {
        const amount = reduced ? 0 :
          Math.sin(drift * .94 + index * .8) * .018;
        cluster.rotation.z = amount;
      });
      atmosphere.update(drift, reduced);
      mustardField.update(drift, reduced, camera);
      grass.update(drift, reduced, camera);
      fieldDetails.update(drift, reduced);
      pollen.update(drift, reduced);
      sun.intensity = 3.35 + (reduced ? 0 : Math.sin(drift * .12) * .035);
      skyFill.intensity = .52 + (reduced ? 0 : Math.sin(drift * .1 + 1.4) * .018);
      if (postProcessing) {
        try {
          postProcessing.render();
        } catch (error) {
          console.warn("BNC depth-of-field render failed; switching to direct rendering.", error);
          postProcessing = null;
          renderer.render(scene, camera);
        }
      } else {
        renderer.render(scene, camera);
      }
    }
    function startRendering() {
      if (running || document.hidden || graphicsFailed) return;
      running = true;
      animationFrame = requestAnimationFrame(tick);
    }
    function stopRendering() {
      running = false;
      if (animationFrame) cancelAnimationFrame(animationFrame);
      animationFrame = 0;
    }
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) stopRendering();
      else startRendering();
    });
    // A lost WebGPU device otherwise leaves the sky canvas on its blue CSS
    // backdrop. Switch to the procedural Canvas field instead of leaving a blank scene.
    const graphicsDevice = renderer.backend && renderer.backend.device;
    if (graphicsDevice && graphicsDevice.lost && typeof graphicsDevice.lost.then === "function") {
      graphicsDevice.lost.then(info => {
        graphicsFailed = true;
        stopRendering();
        document.documentElement.classList.add("scene-device-lost");
        console.error("BNC WebGPU device was lost; activating the botanical fallback.", info && info.message);
        if (typeof window.startBNCFieldCanvasFallback === "function") {
          window.startBNCFieldCanvasFallback();
        }
      });
    }
    canvas.addEventListener("webglcontextlost", event => {
      event.preventDefault();
      stopRendering();
      document.documentElement.classList.add("scene-context-lost");
    }, false);
    canvas.addEventListener("webglcontextrestored", () => {
      document.documentElement.classList.remove("scene-context-lost");
      startRendering();
    }, false);
    startRendering();
    window.__BNC_FIELD_EXPERIENCE__ = {
      renderer, backend: "Three.js WebGPU", scene, camera, plant, mustardField, grass: grass.near,
      atmosphere, terrain, fieldDetails, postProcessing,
      get progress() { return scrollProgress; },
      get depthOfFieldEnabled() { return !!postProcessing; },
      get running() { return running; }
    };
  }

  bootExperience().catch(error => {
    console.error("BNC field experience failed to initialise.", error);
    document.documentElement.classList.add("scene-unavailable");

    // A failed CDN import, renderer setup or WebGL initialisation must not
    // leave the entire botanical scene blank.
    try {
      if (typeof window.startBNCFieldCanvasFallback === "function") {
        window.startBNCFieldCanvasFallback();
      }
    } catch (fallbackError) {
      console.error("BNC Canvas fallback also failed.", fallbackError);
    }
    if (window.__BNC_FIELD_FALLBACK__) return;

    let status = document.getElementById("scene-error");
    if (!status) {
      status = document.createElement("div");
      status.id = "scene-error";
      status.setAttribute("role", "status");
      status.textContent = "The field animation could not start in this browser.";
      document.body.appendChild(status);
    }
    status.hidden = false;
  });
})();