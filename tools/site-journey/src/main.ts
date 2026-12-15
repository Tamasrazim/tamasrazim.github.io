import { createJourneyWorld, type JourneyWorld } from "./journey-world";

const canvas = document.getElementById("journey-world");
const main = document.querySelector<HTMLElement>(".v3-main");
const scenes = main
  ? Array.from(main.querySelectorAll<HTMLElement>(":scope > [data-journey]"))
  : [];

const world: JourneyWorld | null = canvas instanceof HTMLCanvasElement
  ? createJourneyWorld(canvas)
  : null;

if (!world) document.body.classList.add("journey-no-webgl");
if (main && scenes.length > 0) bindGalaxyJourney(main, scenes, world);

bindProjectDirectory();
bindProjectRail();

function bindGalaxyJourney(
  mainElement: HTMLElement,
  sceneElements: HTMLElement[],
  galaxy: JourneyWorld | null
): void {
  document.body.classList.add("journey-galaxy");
  mainElement.classList.add("journey-galaxy-stage");
  prepareTextAnimations();

  const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  let reducedMotion = motionQuery.matches;
  let targetProgress = 0;
  let currentProgress = 0;
  let pointerTargetX = 0;
  let pointerTargetY = 0;
  let pointerX = 0;
  let pointerY = 0;
  let activeIndex = -1;
  let frameHandle = 0;
  let lastFrameTime = 0;
  let touchStartY = 0;
  let touchStartedInScrollablePanel = false;
  let pendingDestination: string | null = null;
  let disposed = false;
  const sectionCount = sceneElements.length;
  const chapterNode = document.getElementById("journeyChapter");
  const progressNode = document.getElementById("journeyProgress");
  const percentNode = document.getElementById("journeyPercent");
  const projectRail = document.querySelector<HTMLElement>(".v3-index-grid");

  const clamp = (value: number, minimum = 0, maximum = 1): number =>
    Math.max(minimum, Math.min(maximum, value));

  const smoothstep = (edge0: number, edge1: number, value: number): number => {
    const x = clamp((value - edge0) / (edge1 - edge0));
    return x * x * (3 - 2 * x);
  };

  function activeScene(): HTMLElement {
    return sceneElements[Math.max(0, activeIndex)];
  }

  function canScrollPanel(scene: HTMLElement, direction: number): boolean {
    const maximum = Math.max(0, scene.scrollHeight - scene.clientHeight);
    if (direction > 0) return scene.scrollTop < maximum - 2;
    return scene.scrollTop > 2;
  }

  function scrollWithinScene(scene: HTMLElement, destination: HTMLElement): void {
    const sceneRect = scene.getBoundingClientRect();
    const targetRect = destination.getBoundingClientRect();
    const nextTop = scene.scrollTop + targetRect.top - sceneRect.top - 24;
    scene.scrollTo({ top: Math.max(0, nextTop), behavior: reducedMotion ? "auto" : "smooth" });
  }

  function revealScene(scene: HTMLElement): void {
    scene.querySelectorAll<HTMLElement>(".journey-reveal").forEach((node) => {
      node.classList.add("is-journey-visible");
    });
  }

  function updateScenePresence(progress: number): void {
    const position = progress * (sectionCount - 1);
    const nearest = Math.max(0, Math.min(sectionCount - 1, Math.round(position)));

    if (nearest !== activeIndex) {
      activeIndex = nearest;
      const active = sceneElements[activeIndex];
      document.body.dataset.journeyChapter = String(activeIndex);

      if (chapterNode) {
        chapterNode.textContent =
          String(activeIndex).padStart(2, "0") + " / " + (active.dataset.journey ?? "GALAXY");
      }

      sceneElements.forEach((scene, index) => {
        const isActive = index === activeIndex;
        scene.classList.toggle("is-active", isActive);
        scene.inert = !isActive;
        scene.setAttribute("aria-hidden", String(!isActive));
      });

      revealScene(active);

      if (!pendingDestination && active.id && window.location.hash !== "#" + active.id) {
        window.history.replaceState({ galaxy: activeIndex }, "", "#" + active.id);
      }

      if (pendingDestination) {
        const destination = document.getElementById(pendingDestination);
        pendingDestination = null;
        if (destination) scrollWithinScene(active, destination);
      }
    }

    sceneElements.forEach((scene, index) => {
      const distance = Math.abs(position - index);
      const presence = 1 - smoothstep(0.34, 0.68, distance);
      const depth = 100 * (1 - presence);
      const scale = 0.955 + presence * 0.045;
      const verticalOffset = (1 - presence) * 24;
      const blur = (1 - presence) * 12;
      scene.style.setProperty("--scene-presence", presence.toFixed(3));
      scene.style.setProperty("--scene-depth", depth.toFixed(1) + "px");
      scene.style.setProperty("--scene-scale", scale.toFixed(4));
      scene.style.setProperty("--scene-y", verticalOffset.toFixed(1) + "px");
      scene.style.setProperty("--scene-blur", blur.toFixed(2) + "px");
      scene.classList.toggle("is-nearby", presence > 0.015);
    });

    if (progressNode) progressNode.style.width = (progress * 100).toFixed(2) + "%";
    if (percentNode) percentNode.textContent = String(Math.round(progress * 100)).padStart(2, "0") + "%";
  }

  function requestFrame(): void {
    if (disposed || document.hidden || frameHandle !== 0) return;
    frameHandle = window.requestAnimationFrame(renderFrame);
  }

  function renderFrame(now: number): void {
    frameHandle = 0;
    if (disposed || document.hidden) return;

    const elapsed = lastFrameTime ? Math.min(0.05, (now - lastFrameTime) / 1000) : 1 / 60;
    lastFrameTime = now;
    const smoothing = reducedMotion ? 1 : 1 - Math.exp(-elapsed * 4.6);
    currentProgress += (targetProgress - currentProgress) * smoothing;
    if (Math.abs(targetProgress - currentProgress) < 0.00005) currentProgress = targetProgress;

    const pointerSmoothing = reducedMotion ? 1 : 1 - Math.exp(-elapsed * 5.5);
    pointerX += (pointerTargetX - pointerX) * pointerSmoothing;
    pointerY += (pointerTargetY - pointerY) * pointerSmoothing;

    updateScenePresence(currentProgress);
    galaxy?.render(now * 0.001, currentProgress, pointerX, pointerY, reducedMotion);

    if (!reducedMotion || Math.abs(targetProgress - currentProgress) > 0.00005) requestFrame();
  }

  function setTarget(progress: number, pushHistory = false, destinationId?: string): void {
    targetProgress = clamp(progress);
    if (destinationId) pendingDestination = destinationId;

    if (pushHistory) {
      const destination = destinationId || sceneElements[
        Math.round(targetProgress * (sectionCount - 1))
      ].id;
      if (destination) window.history.pushState({ galaxy: targetProgress }, "", "#" + destination);
    }

    requestFrame();
  }

  function onWheel(event: WheelEvent): void {
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest("input, textarea, select, button, [contenteditable='true']")) return;

    if (projectRail && target && projectRail.contains(target)) {
      if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
        projectRail.scrollLeft += event.deltaY;
        event.preventDefault();
      }
      return;
    }

    const direction = event.deltaY > 0 ? 1 : -1;
    if (!event.deltaY) return;

    const scene = activeScene();
    if (target && scene.contains(target) && canScrollPanel(scene, direction)) return;

    event.preventDefault();
    let delta = event.deltaY;
    if (event.deltaMode === WheelEvent.DOM_DELTA_LINE) delta *= 16;
    if (event.deltaMode === WheelEvent.DOM_DELTA_PAGE) delta *= window.innerHeight;
    setTarget(targetProgress + delta * 0.00046);
  }

  function onTouchStart(event: TouchEvent): void {
    if (event.touches.length !== 1) return;
    touchStartY = event.touches[0].clientY;
    const target = event.target instanceof Element ? event.target : null;
    const scene = activeScene();
    touchStartedInScrollablePanel = Boolean(
      target && scene.contains(target) && scene.scrollHeight > scene.clientHeight + 2
    );
  }

  function onTouchEnd(event: TouchEvent): void {
    if (!event.changedTouches.length) return;
    const delta = touchStartY - event.changedTouches[0].clientY;
    if (Math.abs(delta) < 38) return;

    const direction = delta > 0 ? 1 : -1;
    if (touchStartedInScrollablePanel && canScrollPanel(activeScene(), direction)) {
      touchStartedInScrollablePanel = false;
      return;
    }

    setTarget(targetProgress + delta * 0.00055);
    touchStartedInScrollablePanel = false;
  }

  function onPointerMove(event: PointerEvent): void {
    if (reducedMotion || event.pointerType === "touch") return;
    pointerTargetX = clamp((event.clientX / Math.max(1, window.innerWidth) - 0.5) * 2, -1, 1);
    pointerTargetY = clamp((event.clientY / Math.max(1, window.innerHeight) - 0.5) * -2, -1, 1);
    requestFrame();
  }

  function onKeyDown(event: KeyboardEvent): void {
    const target = event.target instanceof HTMLElement ? event.target : null;
    if (target?.matches("input, textarea, select, button, a, summary, [contenteditable='true']")) return;

    if (["ArrowDown", "PageDown"].includes(event.key) || (event.key === " " && !event.shiftKey)) {
      event.preventDefault();
      setTarget(targetProgress + (event.key === "PageDown" ? 0.12 : 0.045));
    } else if (["ArrowUp", "PageUp"].includes(event.key) || (event.key === " " && event.shiftKey)) {
      event.preventDefault();
      setTarget(targetProgress - (event.key === "PageUp" ? 0.12 : 0.045));
    } else if (event.key === "Home") {
      event.preventDefault();
      setTarget(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setTarget(1);
    }
  }

  function onDocumentClick(event: MouseEvent): void {
    const target = event.target instanceof Element ? event.target : null;
    const anchor = target?.closest<HTMLAnchorElement>("a[href]");
    if (!anchor) return;

    const href = anchor.getAttribute("href");
    if (!href?.startsWith("#")) return;

    let destinationId = href.slice(1);
    try {
      destinationId = decodeURIComponent(destinationId);
    } catch {
      // Keep malformed fragments unchanged.
    }

    const destination = document.getElementById(destinationId);
    if (!destination) return;
    const index = sceneElements.findIndex((scene) => scene === destination || scene.contains(destination));
    if (index < 0) return;

    event.preventDefault();
    const nextProgress = index / Math.max(1, sectionCount - 1);
    if (index === activeIndex && destination !== sceneElements[index]) {
      scrollWithinScene(sceneElements[index], destination);
      window.history.pushState({ galaxy: nextProgress }, "", "#" + destinationId);
    } else {
      setTarget(nextProgress, true, destination !== sceneElements[index] ? destinationId : undefined);
    }
  }

  function onHistoryChange(): void {
    const hash = window.location.hash;
    let id = hash.slice(1);
    try {
      id = decodeURIComponent(id);
    } catch {
      // Keep malformed fragments unchanged.
    }

    const destination = id ? document.getElementById(id) : sceneElements[0];
    if (!destination) return;
    const index = sceneElements.findIndex((scene) => scene === destination || scene.contains(destination));
    if (index < 0) return;
    setTarget(index / Math.max(1, sectionCount - 1), false, destination !== sceneElements[index] ? id : undefined);
  }

  function onVisibilityChange(): void {
    if (document.hidden) {
      if (frameHandle) window.cancelAnimationFrame(frameHandle);
      frameHandle = 0;
      return;
    }
    lastFrameTime = 0;
    requestFrame();
  }

  function onMotionPreferenceChange(event: MediaQueryListEvent): void {
    reducedMotion = event.matches;
    if (reducedMotion) {
      currentProgress = targetProgress;
      document.querySelectorAll<HTMLElement>(".kinetic-word").forEach((word) => {
        word.style.animation = "none";
        word.style.opacity = "1";
        word.style.transform = "none";
        word.style.filter = "none";
      });
    } else {
      document.querySelectorAll<HTMLElement>(".kinetic-word").forEach((word) => {
        word.style.removeProperty("animation");
        word.style.removeProperty("opacity");
        word.style.removeProperty("transform");
        word.style.removeProperty("filter");
      });
    }
    requestFrame();
  }

  function onResize(): void {
    galaxy?.resize();
    requestFrame();
  }

  function onContextLost(event: Event): void {
    event.preventDefault();
    document.body.classList.add("journey-no-webgl");
  }

  function onContextRestored(): void {
    document.body.classList.remove("journey-no-webgl");
    galaxy?.resize();
    requestFrame();
  }

  function onPageHide(event: PageTransitionEvent): void {
    if (event.persisted) return;
    disposed = true;
    if (frameHandle) window.cancelAnimationFrame(frameHandle);
    frameHandle = 0;
    galaxy?.dispose();
    if (canvas instanceof HTMLCanvasElement) {
      canvas.removeEventListener("webglcontextlost", onContextLost);
      canvas.removeEventListener("webglcontextrestored", onContextRestored);
    }
    window.removeEventListener("wheel", onWheel);
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("touchstart", onTouchStart);
    window.removeEventListener("touchend", onTouchEnd);
    window.removeEventListener("resize", onResize);
    window.removeEventListener("popstate", onHistoryChange);
    window.removeEventListener("hashchange", onHistoryChange);
    document.removeEventListener("click", onDocumentClick);
    document.removeEventListener("visibilitychange", onVisibilityChange);
    window.removeEventListener("pagehide", onPageHide);
    motionQuery.removeEventListener("change", onMotionPreferenceChange);
  }

  const hint = document.querySelector<HTMLElement>(".v3-hero-bottom span:last-child");
  if (hint) hint.textContent = "SCROLL TO TRAVEL THROUGH THE GALAXY";

  sceneElements.forEach((scene) => {
    scene.inert = true;
    scene.setAttribute("aria-hidden", "true");
  });

  window.addEventListener("wheel", onWheel, { passive: false });
  window.addEventListener("pointermove", onPointerMove, { passive: true });
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("touchstart", onTouchStart, { passive: true });
  window.addEventListener("touchend", onTouchEnd, { passive: true });
  window.addEventListener("resize", onResize, { passive: true });
  if (canvas instanceof HTMLCanvasElement) {
    canvas.addEventListener("webglcontextlost", onContextLost, false);
    canvas.addEventListener("webglcontextrestored", onContextRestored, false);
  }
  window.addEventListener("popstate", onHistoryChange);
  window.addEventListener("hashchange", onHistoryChange);
  document.addEventListener("click", onDocumentClick);
  document.addEventListener("visibilitychange", onVisibilityChange);
  window.addEventListener("pagehide", onPageHide, { once: true });
  motionQuery.addEventListener("change", onMotionPreferenceChange);

  const initialHash = window.location.hash;
  if (initialHash) {
    let id = initialHash.slice(1);
    try {
      id = decodeURIComponent(id);
    } catch {
      // Keep malformed fragments unchanged.
    }
    const initialTarget = document.getElementById(id);
    const initialIndex = initialTarget
      ? sceneElements.findIndex((scene) => scene === initialTarget || scene.contains(initialTarget))
      : 0;
    if (initialIndex > 0) targetProgress = currentProgress = initialIndex / Math.max(1, sectionCount - 1);
  }

  updateScenePresence(currentProgress);
  galaxy?.resize();
  requestFrame();
}

function prepareTextAnimations(): void {
  document.querySelectorAll<HTMLElement>(
    ".unified-about-archive .about-section, .unified-licences .lic-section, .v3-index-card, .v3-approach-item"
  ).forEach((node) => node.classList.add("journey-reveal"));

  const targets = document.querySelectorAll<HTMLElement>(
    ".v3-hero h1, .v3-section-title, .v3-work-intro, .v3-hero-copy > p, .about-section h2, .about-section h3, .v3-approach-item h3, .lic-hero h1, .lic-section h2, .lic-fulltext h3"
  );

  targets.forEach((element) => {
    if (element.dataset.kineticText === "true") return;
    element.dataset.kineticText = "true";

    const accessibleText = (element.textContent ?? "").replace(/\s+/g, " ").trim();
    if (accessibleText) element.setAttribute("aria-label", accessibleText);

    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const textNodes: Text[] = [];
    while (walker.nextNode()) {
      const node = walker.currentNode as Text;
      if (node.textContent?.trim()) textNodes.push(node);
    }

    let wordIndex = 0;
    textNodes.forEach((node) => {
      const fragment = document.createDocumentFragment();
      node.data.split(/(\s+)/).forEach((part) => {
        if (!part) return;
        if (/^\s+$/.test(part)) {
          fragment.append(document.createTextNode(part));
        } else {
          const word = document.createElement("span");
          word.className = "kinetic-word";
          word.style.setProperty("--word-index", String(wordIndex));
          word.textContent = part;
          fragment.append(word);
          wordIndex += 1;
        }
      });
      node.replaceWith(fragment);
    });
  });
}

function bindProjectDirectory(): void {
  const projectCards = Array.from(document.querySelectorAll<HTMLElement>(".v3-index-card"));
  const searchInput = document.getElementById("piSearch") as HTMLInputElement | null;
  const filterButtons = Array.from(document.querySelectorAll<HTMLButtonElement>(".v3-filters [data-filter]"));
  const result = document.getElementById("piResult");
  const empty = document.getElementById("piEmpty");
  let activeFilter = "all";

  function drawProjects(): void {
    const term = searchInput?.value.trim().toLowerCase() ?? "";
    let visible = 0;

    projectCards.forEach((card) => {
      const category = card.dataset.category ?? "";
      const searchableText = ((card.dataset.search ?? "") + " " + (card.textContent ?? "")).toLowerCase();
      const matches = (activeFilter === "all" || category === activeFilter)
        && (!term || searchableText.includes(term));
      card.hidden = !matches;
      if (matches) visible += 1;
    });

    if (result) result.textContent = "Showing " + visible + " of " + projectCards.length + " projects.";
    if (empty) empty.hidden = visible !== 0;
  }

  filterButtons.forEach((button) => {
    button.addEventListener("click", () => {
      activeFilter = button.dataset.filter ?? "all";
      filterButtons.forEach((item) => {
        const active = item === button;
        item.classList.toggle("is-active", active);
        item.setAttribute("aria-pressed", String(active));
      });
      drawProjects();
    });
  });

  searchInput?.addEventListener("input", drawProjects);
  searchInput?.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    searchInput.value = "";
    activeFilter = "all";
    filterButtons.forEach((button) => {
      const active = button.dataset.filter === "all";
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    drawProjects();
  });
}

function bindProjectRail(): void {
  const grid = document.querySelector<HTMLElement>(".v3-index-grid");
  if (!grid) return;
  const rail: HTMLElement = grid;

  rail.id = "projectRail";
  rail.tabIndex = 0;
  rail.setAttribute("role", "region");
  rail.setAttribute("aria-label", "Project gallery. Drag horizontally or use the arrow keys.");

  const controls = document.createElement("div");
  controls.className = "journey-project-controls";

  const previous = document.createElement("button");
  previous.type = "button";
  previous.className = "journey-project-arrow";
  previous.textContent = "←";
  previous.setAttribute("aria-label", "Previous projects");

  const next = document.createElement("button");
  next.type = "button";
  next.className = "journey-project-arrow";
  next.textContent = "→";
  next.setAttribute("aria-label", "Next projects");

  const hint = document.createElement("span");
  hint.className = "journey-project-hint";
  hint.textContent = "DRAG TO EXPLORE";

  controls.append(hint, previous, next);
  rail.insertAdjacentElement("afterend", controls);

  function updateControls(): void {
    previous.disabled = rail.scrollLeft <= 2;
    next.disabled = rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 3;
  }

  function scrollByCard(direction: number): void {
    const card = rail.querySelector<HTMLElement>(".v3-index-card:not([hidden])");
    const distance = card ? card.getBoundingClientRect().width + 18 : rail.clientWidth * 0.8;
    rail.scrollBy({
      left: direction * distance,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"
    });
  }

  previous.addEventListener("click", () => scrollByCard(-1));
  next.addEventListener("click", () => scrollByCard(1));
  rail.addEventListener("scroll", updateControls, { passive: true });
  window.addEventListener("resize", updateControls, { passive: true });
  rail.addEventListener("keydown", (event) => {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      scrollByCard(1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      scrollByCard(-1);
    }
  });

  let dragging = false;
  let startX = 0;
  let startScrollLeft = 0;
  let moved = false;
  let suppressClickUntil = 0;

  rail.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest("a, button, input, select, textarea")) return;

    dragging = true;
    moved = false;
    startX = event.clientX;
    startScrollLeft = rail.scrollLeft;
    rail.classList.add("is-dragging");
    try {
      rail.setPointerCapture(event.pointerId);
    } catch {
      // Native horizontal scrolling remains available without capture.
    }
  });

  rail.addEventListener("pointermove", (event) => {
    if (!dragging) return;
    const distance = event.clientX - startX;
    if (Math.abs(distance) > 5) moved = true;
    if (moved) {
      rail.scrollLeft = startScrollLeft - distance;
      event.preventDefault();
    }
  });

  function stopDragging(event: PointerEvent): void {
    if (!dragging) return;
    dragging = false;
    rail.classList.remove("is-dragging");
    if (moved) suppressClickUntil = performance.now() + 420;
    try {
      if (rail.hasPointerCapture(event.pointerId)) rail.releasePointerCapture(event.pointerId);
    } catch {
      // Capture may have been released by the browser already.
    }
    updateControls();
  }

  rail.addEventListener("pointerup", stopDragging);
  rail.addEventListener("pointercancel", stopDragging);
  rail.addEventListener("lostpointercapture", () => {
    dragging = false;
    rail.classList.remove("is-dragging");
  });
  rail.addEventListener("click", (event) => {
    if (performance.now() < suppressClickUntil) {
      event.preventDefault();
      event.stopPropagation();
    }
  }, true);
  rail.addEventListener("wheel", (event) => {
    if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
      rail.scrollLeft += event.deltaY;
      event.preventDefault();
    }
  }, { passive: false });

  const observer = new MutationObserver(updateControls);
  observer.observe(rail, { attributes: true, subtree: true, attributeFilter: ["hidden"] });
  window.addEventListener("pagehide", () => observer.disconnect(), { once: true });
  updateControls();
}
