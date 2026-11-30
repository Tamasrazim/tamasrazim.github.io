/* Collastation 2.5D scene
 * Layered 2D planes create the depth illusion; no 3D model or WebGL renderer is used.
 */
(function () {
  "use strict";

  const stage = document.querySelector("[data-collastation-scene]");
  if (!stage || stage.dataset.initialized === "true") return;
  stage.dataset.initialized = "true";

  const artworkPlane = document.getElementById("artworkPlane");
  const sourceArtwork = document.getElementById("sourceArtwork");
  const pixelCanvas = document.getElementById("pixelCanvas");
  const particleBackCanvas = document.getElementById("particleCanvasBack");
  const particleFrontCanvas = document.getElementById("particleCanvasFront");
  const constellationCanvas = document.getElementById("constellationCanvas");
  const toggle = document.getElementById("motionToggle");
  const toggleLabel = document.getElementById("motionToggleLabel");
  const status = document.getElementById("sceneStatus");

  const reducedMotionQuery = window.matchMedia
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : null;
  const finePointerQuery = window.matchMedia
    ? window.matchMedia("(pointer: fine)")
    : null;

  const state = {
    reducedMotion: Boolean(reducedMotionQuery && reducedMotionQuery.matches),
    finePointer: Boolean(finePointerQuery && finePointerQuery.matches),
    pausedByUser: false,
    inView: true,
    visible: document.visibilityState !== "hidden",
    frameId: 0,
    lastFrame: 0,
    lastPaint: 0,
    width: 0,
    height: 0,
    dpr: 1,
    targetX: 0,
    targetY: 0,
    pointerX: 0,
    pointerY: 0,
    scrollY: 0,
    scrollFrameId: 0,
    stars: [],
    particlesBack: [],
    particlesFront: [],
    contexts: Object.create(null)
  };

  const MAX_DPR = 1.5;
  const FRAME_INTERVAL = 1000 / 30;
  const SOURCE_URL = "https://d2ol7oe51mr4n9.cloudfront.net/user_3JjQ2WNhSz4pcpdIPCwGxVn24im/c66104b1-9186-461f-a3fe-01ac40a7bf8a.webp";

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function hash01(x, y, seed) {
    const value = Math.sin((x * 127.1) + (y * 311.7) + (seed * 74.7)) * 43758.5453123;
    return value - Math.floor(value);
  }

  function canvasContext(canvas) {
    if (!canvas || typeof canvas.getContext !== "function") return null;
    try {
      return canvas.getContext("2d", { alpha: true, desynchronized: true });
    } catch (error) {
      return canvas.getContext("2d");
    }
  }

  function sizeCanvas(canvas, width, height) {
    const ctx = canvasContext(canvas);
    if (!ctx) return null;

    const dpr = state.dpr;
    const backingWidth = Math.max(1, Math.round(width * dpr));
    const backingHeight = Math.max(1, Math.round(height * dpr));

    if (canvas.width !== backingWidth || canvas.height !== backingHeight) {
      canvas.width = backingWidth;
      canvas.height = backingHeight;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    return ctx;
  }

  function makeParticles(count, seed, depth, foreground) {
    const particles = [];
    for (let index = 0; index < count; index += 1) {
      const xSeed = hash01(index, seed, 1);
      const ySeed = hash01(index, seed, 2);
      const speedSeed = hash01(index, seed, 3);
      const sizeSeed = hash01(index, seed, 4);

      particles.push({
        x: xSeed,
        y: ySeed,
        vx: (speedSeed - 0.5) * (foreground ? 0.008 : 0.0035),
        vy: (hash01(index, seed, 5) - 0.5) * (foreground ? 0.006 : 0.0028),
        size: foreground ? 0.55 + sizeSeed * 1.35 : 0.45 + sizeSeed * 1.05,
        alpha: (foreground ? 0.12 : 0.07) + sizeSeed * (foreground ? 0.24 : 0.16),
        depth: depth + xSeed * 0.35,
        phase: hash01(index, seed, 6) * Math.PI * 2
      });
    }
    return particles;
  }

  function resize() {
    const stageRect = stage.getBoundingClientRect();
    const artWidth = artworkPlane.clientWidth || 1;
    const artHeight = artworkPlane.clientHeight || 1;

    state.width = Math.max(1, stageRect.width);
    state.height = Math.max(1, stageRect.height);
    state.dpr = Math.min(MAX_DPR, Math.max(1, window.devicePixelRatio || 1));

    state.contexts.pixel = sizeCanvas(pixelCanvas, state.width, state.height);
    state.contexts.back = sizeCanvas(particleBackCanvas, state.width, state.height);
    state.contexts.front = sizeCanvas(particleFrontCanvas, state.width, state.height);
    state.contexts.stars = sizeCanvas(constellationCanvas, artWidth, artHeight);

    const compact = state.width < 560;
    state.particlesBack = makeParticles(compact ? 30 : 58, 17, 0.12, false);
    state.particlesFront = makeParticles(compact ? 13 : 24, 61, 0.55, true);

    drawPixelField();
    paintConstellation(0);
    paintParticles(state.contexts.back, state.particlesBack, 0, false, 0, 0);
    paintParticles(state.contexts.front, state.particlesFront, 0, true, 0, 0);
  }

  function drawPixelField() {
    const ctx = state.contexts.pixel;
    if (!ctx) return;

    const width = state.width;
    const height = state.height;
    const tile = width < 560 ? 16 : 21;
    const gap = width < 560 ? 5 : 6;
    const step = tile + gap;
    const columns = Math.ceil(width / step);
    const rows = Math.ceil(height / step);
    const artWidth = artworkPlane.offsetWidth || 1;
    const artHeight = artworkPlane.offsetHeight || 1;
    const artLeft = (width - artWidth) * 0.5;
    const artTop = (height - artHeight) * 0.5;

    // The pixel field is shaped by the existing star map rather than by a
    // generic centered blob. Use untransformed layout dimensions so pointer
    // perspective cannot skew the registered points during a resize.
    const mappedPoints = state.stars.map(star => ({
      x: artLeft + (star.x / 100) * artWidth,
      y: artTop + (star.y / 100) * artHeight
    }));

    ctx.clearRect(0, 0, width, height);
    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        const noise = hash01(column, row, 23);
        const x = column * step;
        const y = row * step;
        const nx = (x + tile * 0.5) / width;
        const ny = (y + tile * 0.5) / height;

        const dx = (nx - 0.52) / 0.58;
        const dy = (ny - 0.49) / 0.78;
        const ambientField = Math.exp(-((dx * dx) + (dy * dy)) * 1.35);

        let nearest = Infinity;
        const sampleX = x + tile * 0.5;
        const sampleY = y + tile * 0.5;
        for (let index = 0; index < mappedPoints.length; index += 1) {
          const point = mappedPoints[index];
          const distance = Math.hypot(point.x - sampleX, point.y - sampleY);
          if (distance < nearest) nearest = distance;
        }

        const starField = mappedPoints.length
          ? Math.exp(-nearest / (tile * 2.65))
          : 0;
        const density = clamp(ambientField * 0.12 + starField * 0.72, 0, 0.82);
        const threshold = 0.94 - density * 0.52;
        if (noise < threshold) continue;

        const strength = 0.018 + density * 0.085 + (noise - threshold) * 0.08;
        const side = tile * (0.46 + hash01(row, column, 9) * 0.46);
        ctx.fillStyle = "rgba(238,238,232," + clamp(strength, 0.018, 0.105).toFixed(3) + ")";
        ctx.fillRect(x, y, side, side);
      }
    }
  }

  function prepareStarConnections() {
    // The stored x/y values are percentages (0–100), so normalize before
    // comparing distances. Connections are inferred from nearby bright nodes;
    // the original map stores point positions, not an authored edge graph.
    const bright = state.stars.filter(star => star.bright);
    const connections = [];
    const maxDistance = 0.145;
    const maxNeighbors = 2;

    bright.forEach(star => {
      const nearest = bright
        .filter(candidate => candidate !== star)
        .map(candidate => {
          const dx = (candidate.x - star.x) / 100;
          const dy = (candidate.y - star.y) / 100;
          return { candidate, distance: Math.hypot(dx, dy) };
        })
        .filter(entry => entry.distance <= maxDistance)
        .sort((a, b) => a.distance - b.distance)
        .slice(0, maxNeighbors);

      nearest.forEach(entry => {
        const candidate = entry.candidate;
        const duplicate = connections.some(connection =>
          (connection.a === star && connection.b === candidate) ||
          (connection.a === candidate && connection.b === star)
        );
        if (!duplicate) connections.push({ a: star, b: candidate });
      });
    });

    return connections;
  }

  let starConnections = [];

  function paintConstellation(time) {
    const ctx = state.contexts.stars;
    if (!ctx) return;

    const canvasWidth = constellationCanvas.clientWidth || 1;
    const canvasHeight = constellationCanvas.clientHeight || 1;
    ctx.clearRect(0, 0, canvasWidth, canvasHeight);

    if (!state.stars.length) return;

    if (!starConnections.length) starConnections = prepareStarConnections();

    ctx.save();
    ctx.lineWidth = Math.max(0.55, canvasWidth * 0.0009);
    ctx.strokeStyle = "rgba(235,235,230,0.075)";
    starConnections.forEach(connection => {
      ctx.beginPath();
      ctx.moveTo(connection.a.x * canvasWidth / 100, connection.a.y * canvasHeight / 100);
      ctx.lineTo(connection.b.x * canvasWidth / 100, connection.b.y * canvasHeight / 100);
      ctx.stroke();
    });
    ctx.restore();

    const seconds = time / 1000;
    state.stars.forEach(star => {
      const x = star.x * canvasWidth / 100;
      const y = star.y * canvasHeight / 100;
      const baseRadius = clamp((star.size / 100) * canvasWidth * 0.55, 0.8, 2.45);
      const phase = ((seconds + star.delay) / Math.max(1.2, star.period + 1.1)) * Math.PI * 2;
      const wave = state.reducedMotion ? 0.56 : (0.5 + Math.sin(phase) * 0.5);
      const alpha = star.bright ? 0.45 + wave * 0.43 : 0.1 + wave * 0.31;
      const radius = baseRadius * (star.bright ? 1.05 + wave * 0.16 : 0.82 + wave * 0.32);

      ctx.beginPath();
      ctx.fillStyle = "rgba(250,250,246," + alpha.toFixed(3) + ")";
      ctx.shadowColor = "rgba(255,255,255," + (star.bright ? 0.8 : 0.28) + ")";
      ctx.shadowBlur = star.bright ? 7 : 2.2;
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      if (star.bright) {
        const glint = radius * (2.3 + wave * 1.2);
        ctx.globalAlpha = 0.16 + wave * 0.22;
        ctx.strokeStyle = "rgba(250,250,246,0.72)";
        ctx.lineWidth = 0.65;
        ctx.beginPath();
        ctx.moveTo(x - glint, y);
        ctx.lineTo(x + glint, y);
        ctx.moveTo(x, y - glint);
        ctx.lineTo(x, y + glint);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    });
  }

  function paintParticles(ctx, particles, delta, foreground, pointerX, pointerY) {
    if (!ctx) return;
    const width = foreground ? state.width : state.width;
    const height = state.height;
    ctx.clearRect(0, 0, width, height);

    particles.forEach(particle => {
      if (delta > 0 && !state.reducedMotion) {
        particle.x += particle.vx * delta;
        particle.y += particle.vy * delta;

        if (particle.x < -0.03) particle.x = 1.03;
        if (particle.x > 1.03) particle.x = -0.03;
        if (particle.y < -0.03) particle.y = 1.03;
        if (particle.y > 1.03) particle.y = -0.03;
      }

      const x = particle.x * width + pointerX * particle.depth * (foreground ? 20 : 11);
      const y = particle.y * height + pointerY * particle.depth * (foreground ? 15 : 8);
      const breathe = state.reducedMotion ? 1 : 0.82 + Math.sin((particle.phase + performance.now() / 2100)) * 0.18;
      const alpha = particle.alpha * breathe;

      ctx.beginPath();
      ctx.fillStyle = "rgba(245,245,240," + alpha.toFixed(3) + ")";
      ctx.arc(x, y, particle.size, 0, Math.PI * 2);
      ctx.fill();

      if (foreground && particle.size > 1.25) {
        ctx.strokeStyle = "rgba(245,245,240," + (alpha * 0.48).toFixed(3) + ")";
        ctx.lineWidth = 0.55;
        ctx.beginPath();
        ctx.moveTo(x - particle.size * 2.1, y);
        ctx.lineTo(x + particle.size * 2.1, y);
        ctx.moveTo(x, y - particle.size * 2.1);
        ctx.lineTo(x, y + particle.size * 2.1);
        ctx.stroke();
      }
    });
  }

  function applyParallax(x, y) {
    stage.style.setProperty("--px", x.toFixed(4));
    stage.style.setProperty("--py", y.toFixed(4));

    stage.style.setProperty("--void-x", (x * -4).toFixed(2) + "px");
    stage.style.setProperty("--void-y", (y * -3).toFixed(2) + "px");
    stage.style.setProperty("--pixel-x", (x * -12).toFixed(2) + "px");
    stage.style.setProperty("--pixel-y", (y * -8).toFixed(2) + "px");
    stage.style.setProperty("--far-x", (x * -6).toFixed(2) + "px");
    stage.style.setProperty("--far-y", (y * -4).toFixed(2) + "px");
    stage.style.setProperty("--near-x", (x * 12).toFixed(2) + "px");
    stage.style.setProperty("--near-y", (y * 9).toFixed(2) + "px");

    stage.style.setProperty("--art-x", (x * -8).toFixed(2) + "px");
    stage.style.setProperty("--art-y", (y * -6).toFixed(2) + "px");
    stage.style.setProperty("--art-rx", (y * -1.05).toFixed(3) + "deg");
    stage.style.setProperty("--art-ry", (x * 1.2).toFixed(3) + "deg");
    stage.style.setProperty("--void-scroll-y", (state.scrollY * 0.28).toFixed(2) + "px");
    stage.style.setProperty("--pixel-scroll-y", (state.scrollY * 0.55).toFixed(2) + "px");
    stage.style.setProperty("--far-scroll-y", (state.scrollY * 0.38).toFixed(2) + "px");
    stage.style.setProperty("--art-scroll-y", (state.scrollY * 0.16).toFixed(2) + "px");
    stage.style.setProperty("--near-scroll-y", (state.scrollY * -0.72).toFixed(2) + "px");
  }

  function updateScrollDepth() {
    state.scrollFrameId = 0;
    if (!state.inView || state.reducedMotion || !state.finePointer) return;
    const rect = stage.getBoundingClientRect();
    const viewportCenter = window.innerHeight * 0.5;
    const stageCenter = rect.top + rect.height * 0.5;
    const distance = clamp((stageCenter - viewportCenter) / Math.max(1, window.innerHeight), -1.25, 1.25);
    state.scrollY = distance * -7;
    applyParallax(state.pointerX, state.pointerY);
  }

  function scheduleScrollDepth() {
    if (state.scrollFrameId || !state.inView || state.reducedMotion || !state.finePointer) return;
    state.scrollFrameId = requestAnimationFrame(updateScrollDepth);
  }

  function canAnimate() {
    return state.finePointer &&
      !state.reducedMotion &&
      !state.pausedByUser &&
      state.inView &&
      state.visible;
  }

  function stopLoop() {
    if (state.frameId) cancelAnimationFrame(state.frameId);
    state.frameId = 0;
    state.lastFrame = 0;
  }

  function drawStatic() {
    paintConstellation(0);
    paintParticles(state.contexts.back, state.particlesBack, 0, false, 0, 0);
    paintParticles(state.contexts.front, state.particlesFront, 0, true, 0, 0);
  }

  function renderFrame(time) {
    state.frameId = 0;
    if (!canAnimate()) return;

    if (state.lastFrame && time - state.lastFrame < FRAME_INTERVAL) {
      state.frameId = requestAnimationFrame(renderFrame);
      return;
    }

    const delta = state.lastFrame ? Math.min(64, time - state.lastFrame) : FRAME_INTERVAL;
    state.lastFrame = time;
    state.pointerX += (state.targetX - state.pointerX) * 0.075;
    state.pointerY += (state.targetY - state.pointerY) * 0.075;

    if (Math.abs(state.targetX - state.pointerX) < 0.001) state.pointerX = state.targetX;
    if (Math.abs(state.targetY - state.pointerY) < 0.001) state.pointerY = state.targetY;

    applyParallax(state.pointerX, state.pointerY);
    paintConstellation(time);
    paintParticles(state.contexts.back, state.particlesBack, delta, false, state.pointerX, state.pointerY);
    paintParticles(state.contexts.front, state.particlesFront, delta, true, state.pointerX, state.pointerY);

    state.frameId = requestAnimationFrame(renderFrame);
  }

  function startLoop() {
    if (canAnimate() && !state.frameId) {
      state.frameId = requestAnimationFrame(renderFrame);
    } else if (!canAnimate()) {
      stopLoop();
      drawStatic();
    }
  }

  function setMotionPaused(paused, fromUser) {
    state.pausedByUser = Boolean(paused);
    stage.classList.toggle("is-still", state.pausedByUser || state.reducedMotion);

    if (toggle) {
      toggle.setAttribute("aria-pressed", String(state.pausedByUser));
      if (toggleLabel) {
        toggleLabel.textContent = state.pausedByUser ? "RESUME MOTION" : "PAUSE MOTION";
      }
    }

    if (state.pausedByUser) {
      stopLoop();
      state.targetX = 0;
      state.targetY = 0;
      state.pointerX = 0;
      state.pointerY = 0;
      state.scrollY = 0;
      if (state.scrollFrameId) cancelAnimationFrame(state.scrollFrameId);
      state.scrollFrameId = 0;
      applyParallax(0, 0);
      drawStatic();
      if (fromUser && status) status.textContent = "Motion paused. The full artwork remains visible.";
    } else {
      if (fromUser && status) status.textContent = state.finePointer
        ? "Move your pointer gently to explore the depth."
        : "Touch devices use the complete static composition.";
      scheduleScrollDepth();
      startLoop();
    }
  }

  function onPointerMove(event) {
    if (!state.finePointer || state.reducedMotion || state.pausedByUser) return;
    const rect = stage.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    state.targetX = clamp(((event.clientX - rect.left) / rect.width - 0.5) * 2, -1, 1);
    state.targetY = clamp(((event.clientY - rect.top) / rect.height - 0.5) * 2, -1, 1);
    startLoop();
  }

  function onPointerLeave() {
    state.targetX = 0;
    state.targetY = 0;
    startLoop();
  }

  function onMotionPreferenceChange(event) {
    state.reducedMotion = event.matches;
    if (state.reducedMotion) {
      state.targetX = 0;
      state.targetY = 0;
      state.pointerX = 0;
      state.pointerY = 0;
      state.scrollY = 0;
      if (state.scrollFrameId) cancelAnimationFrame(state.scrollFrameId);
      state.scrollFrameId = 0;
      applyParallax(0, 0);
    }
    stage.classList.toggle("is-still", state.reducedMotion || state.pausedByUser || !state.finePointer);
    if (!state.reducedMotion) scheduleScrollDepth();
    startLoop();
  }

  function setVisibility() {
    state.visible = document.visibilityState !== "hidden";
    if (state.visible) {
      scheduleScrollDepth();
      startLoop();
    } else {
      stopLoop();
    }
  }

  function loadStarMap() {
    fetch("./star-map.json", { cache: "force-cache" })
      .then(response => {
        if (!response.ok) throw new Error("Star map request returned " + response.status);
        return response.json();
      })
      .then(data => {
        if (!data || !Array.isArray(data.stars) || data.stars.length !== 425) {
          throw new Error("Star map did not contain the expected 425 points.");
        }

        state.stars = data.stars.filter(star =>
          Number.isFinite(star.x) &&
          Number.isFinite(star.y) &&
          Number.isFinite(star.size) &&
          star.x >= 0 && star.x <= 100 &&
          star.y >= 0 && star.y <= 100
        );

        starConnections = [];
        if (state.stars.length !== 425) throw new Error("Some mapped points were outside the valid coordinate range.");
        resize();
        startLoop();

        if (status) {
          status.textContent = state.finePointer && !state.reducedMotion
            ? "Move your pointer gently to explore the depth."
            : "A layered monochrome scene built from the original artwork.";
        }
      })
      .catch(error => {
        console.error("[Collastation] Unable to load the mapped star field:", error);
        state.stars = [];
        resize();
        if (status) status.textContent = "The original artwork is available; its mapped star layer could not be loaded.";
        startLoop();
      });
  }

  if (sourceArtwork) {
    sourceArtwork.addEventListener("error", function () {
      stage.classList.add("image-unavailable");
      if (status) status.textContent = "The original artwork could not be loaded from its media source.";
    }, { once: true });
    sourceArtwork.addEventListener("load", function () {
      stage.classList.remove("image-unavailable");
    }, { once: true });
    if (sourceArtwork.complete && sourceArtwork.naturalWidth === 0) {
      stage.classList.add("image-unavailable");
    }
  }

  if (toggle) {
    toggle.addEventListener("click", function () {
      setMotionPaused(!state.pausedByUser, true);
    });
  }

  if (state.finePointer) {
    stage.addEventListener("pointermove", onPointerMove, { passive: true });
    stage.addEventListener("pointerleave", onPointerLeave, { passive: true });
  }

  if (reducedMotionQuery) {
    if (typeof reducedMotionQuery.addEventListener === "function") {
      reducedMotionQuery.addEventListener("change", onMotionPreferenceChange);
    } else if (typeof reducedMotionQuery.addListener === "function") {
      reducedMotionQuery.addListener(onMotionPreferenceChange);
    }
  }

  if (finePointerQuery) {
    const onPointerPreferenceChange = function (event) {
      state.finePointer = event.matches;
      if (!state.finePointer) {
        state.targetX = 0;
        state.targetY = 0;
        state.pointerX = 0;
        state.pointerY = 0;
        state.scrollY = 0;
        if (state.scrollFrameId) cancelAnimationFrame(state.scrollFrameId);
        state.scrollFrameId = 0;
        applyParallax(0, 0);
      } else if (!state.reducedMotion) {
        stage.addEventListener("pointermove", onPointerMove, { passive: true });
        stage.addEventListener("pointerleave", onPointerLeave, { passive: true });
      }
      stage.classList.toggle("is-still", state.reducedMotion || state.pausedByUser || !state.finePointer);
      if (state.finePointer) scheduleScrollDepth();
      startLoop();
    };

    if (typeof finePointerQuery.addEventListener === "function") {
      finePointerQuery.addEventListener("change", onPointerPreferenceChange);
    } else if (typeof finePointerQuery.addListener === "function") {
      finePointerQuery.addListener(onPointerPreferenceChange);
    }
  }

  document.addEventListener("visibilitychange", setVisibility);
  window.addEventListener("scroll", scheduleScrollDepth, { passive: true });
  window.addEventListener("resize", scheduleScrollDepth, { passive: true });

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        state.inView = entry.isIntersecting;
        if (state.inView) {
          scheduleScrollDepth();
          startLoop();
        } else {
          stopLoop();
          if (state.scrollFrameId) cancelAnimationFrame(state.scrollFrameId);
          state.scrollFrameId = 0;
        }
      });
    }, { threshold: 0.05 });
    observer.observe(stage);
  }

  if ("ResizeObserver" in window) {
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(stage);
    resizeObserver.observe(artworkPlane);
  } else {
    window.addEventListener("resize", resize, { passive: true });
  }

  resize();
  loadStarMap();
  if (state.reducedMotion) {
    stage.classList.add("is-still");
    drawStatic();
  } else {
    startLoop();
  }
})();
