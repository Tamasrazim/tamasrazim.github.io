import { createJourneyWorld, type JourneyWorld } from "./journey-world";

const canvas = document.getElementById("journey-world");
const main = document.querySelector<HTMLElement>(".v3-main");
const scenes = main
  ? Array.from(main.querySelectorAll<HTMLElement>(":scope > [data-journey]"))
  : [];

if (main && scenes.length > 0) {
  bindCinematicNavigation(main, scenes);
}

if (canvas instanceof HTMLCanvasElement && canvas.dataset.ready !== "true") {
  canvas.dataset.ready = "true";
  bootJourney(canvas, scenes);
}

bindProjectDirectory();
bindProjectRail();

function bindCinematicNavigation(mainElement: HTMLElement, sceneElements: HTMLElement[]): void {
  document.body.classList.add("journey-cinematic");
  mainElement.classList.add("journey-camera-stage", "is-initialized");
  prepareTextAnimations();

  const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const revealSelector = ".unified-about-archive .about-section, .unified-licences .lic-section, .v3-index-card, .v3-approach-item";
  const revealNodes = Array.from(mainElement.querySelectorAll<HTMLElement>(revealSelector));
  const chapterNode = document.getElementById("journeyChapter");
  const progressNode = document.getElementById("journeyProgress");
  const percentNode = document.getElementById("journeyPercent");
  const controls = document.createElement("nav");
  controls.className = "journey-controls";
  controls.setAttribute("aria-label", "Chapter navigation");

  const previousButton = document.createElement("button");
  previousButton.type = "button";
  previousButton.className = "journey-control";
  previousButton.id = "journeyPrevious";
  previousButton.textContent = "BACK";
  previousButton.setAttribute("aria-label", "Previous chapter");

  const nextButton = document.createElement("button");
  nextButton.type = "button";
  nextButton.className = "journey-control journey-control-next";
  nextButton.id = "journeyNext";
  nextButton.textContent = "NEXT";
  nextButton.setAttribute("aria-label", "Next chapter");

  controls.append(previousButton, nextButton);
  document.body.append(controls);

  const hint = document.querySelector<HTMLElement>(".v3-hero-bottom span:last-child");
  if (hint) hint.textContent = "WHEEL / SWIPE TO TRAVEL";

  let activeIndex = -1;
  let wheelAccumulator = 0;
  let lastNavigationAt = 0;
  let touchStartY = 0;
  let wheelResetHandle = 0;

  function updateHud(): void {
    const section = sceneElements[activeIndex];
    const label = section?.dataset.journey ?? "ARRIVAL";
    const progress = sceneElements.length > 1 ? activeIndex / (sceneElements.length - 1) : 0;
    const percentage = Math.round(progress * 100);

    if (chapterNode) {
      chapterNode.textContent = String(activeIndex).padStart(2, "0") + " / " + label;
    }
    if (progressNode) progressNode.style.width = (progress * 100).toFixed(2) + "%";
    if (percentNode) percentNode.textContent = String(percentage).padStart(2, "0") + "%";

    previousButton.disabled = activeIndex <= 0;
    nextButton.disabled = activeIndex >= sceneElements.length - 1;
    document.body.dataset.journeyChapter = String(activeIndex);
  }

  function revealScene(scene: HTMLElement): void {
    scene.querySelectorAll<HTMLElement>(revealSelector).forEach((node) => {
      node.classList.add("journey-reveal", "is-journey-visible");
    });
  }

  function setScene(index: number, pushHistory = true, initial = false): void {
    const nextIndex = Math.max(0, Math.min(sceneElements.length - 1, index));
    if (nextIndex === activeIndex) return;

    const previousIndex = activeIndex;
    const previousScene = previousIndex >= 0 ? sceneElements[previousIndex] : null;
    const nextScene = sceneElements[nextIndex];

    if (previousScene) {
      previousScene.classList.remove("is-active", "is-entering");
      previousScene.classList.add("is-leaving");
      previousScene.inert = true;
      previousScene.setAttribute("aria-hidden", "true");
      window.setTimeout(() => previousScene.classList.remove("is-leaving"), 980);
    }

    mainElement.classList.toggle("is-moving-forward", nextIndex > previousIndex);
    mainElement.classList.toggle("is-moving-backward", nextIndex < previousIndex);

    activeIndex = nextIndex;
    nextScene.classList.remove("is-leaving");
    nextScene.classList.add("is-active");
    if (!initial) nextScene.classList.add("is-entering");
    nextScene.inert = false;
    nextScene.setAttribute("aria-hidden", "false");

    if (!initial) {
      window.setTimeout(() => nextScene.classList.remove("is-entering"), 980);
    }

    revealScene(nextScene);
    updateHud();

    if (pushHistory) {
      window.history.pushState({ journey: nextIndex }, "", "#" + nextScene.id);
    }

    if (initial) {
      nextScene.scrollTop = 0;
    }
  }

  function indexForHash(hash: string): number {
    if (!hash || hash === "#") return 0;
    let id = hash.slice(1);
    try {
      id = decodeURIComponent(id);
    } catch {
      // Keep the raw fragment when it contains malformed escape sequences.
    }

    const target = document.getElementById(id);
    const owner = target?.closest<HTMLElement>("[data-journey]");
    return owner ? sceneElements.indexOf(owner) : -1;
  }

  function canScrollScene(scene: HTMLElement, direction: number): boolean {
    const maximum = Math.max(0, scene.scrollHeight - scene.clientHeight);
    if (direction > 0) return scene.scrollTop < maximum - 2;
    return scene.scrollTop > 2;
  }

  function navigate(direction: number): void {
    const nextIndex = activeIndex + direction;
    if (nextIndex < 0 || nextIndex >= sceneElements.length) return;
    setScene(nextIndex, true);
  }

  function onWheel(event: WheelEvent): void {
    const target = event.target instanceof Element ? event.target : null;
    const projectRail = target?.closest<HTMLElement>(".v3-index-grid");

    if (projectRail) {
      if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
        projectRail.scrollLeft += event.deltaY;
        event.preventDefault();
      }
      return;
    }

    if (target?.closest("input, textarea, select, button, [contenteditable='true'], .journey-controls")) {
      return;
    }

    const direction = event.deltaY > 0 ? 1 : -1;
    if (!event.deltaY || canScrollScene(sceneElements[activeIndex], direction)) return;
    if (Math.abs(event.deltaY) < 10) return;

    event.preventDefault();
    wheelAccumulator += event.deltaY;
    window.clearTimeout(wheelResetHandle);
    wheelResetHandle = window.setTimeout(() => {
      wheelAccumulator = 0;
    }, 140);

    const now = performance.now();
    if (Math.abs(wheelAccumulator) >= 58 && now - lastNavigationAt > 760) {
      navigate(wheelAccumulator > 0 ? 1 : -1);
      lastNavigationAt = now;
      wheelAccumulator = 0;
    }
  }

  function onTouchStart(event: TouchEvent): void {
    if (event.touches.length === 1) touchStartY = event.touches[0].clientY;
  }

  function onTouchEnd(event: TouchEvent): void {
    if (!event.changedTouches.length) return;
    const delta = touchStartY - event.changedTouches[0].clientY;
    if (Math.abs(delta) < 58) return;

    const direction = delta > 0 ? 1 : -1;
    if (canScrollScene(sceneElements[activeIndex], direction)) return;
    navigate(direction);
  }

  function onKeyDown(event: KeyboardEvent): void {
    const target = event.target instanceof HTMLElement ? event.target : null;
    if (target?.matches("input, textarea, select, button, a, summary, [contenteditable='true']")) return;

    if (["ArrowDown", "PageDown"].includes(event.key) || (event.key === " " && !event.shiftKey)) {
      event.preventDefault();
      navigate(1);
    } else if (["ArrowUp", "PageUp"].includes(event.key) || (event.key === " " && event.shiftKey)) {
      event.preventDefault();
      navigate(-1);
    } else if (event.key === "Home") {
      event.preventDefault();
      setScene(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setScene(sceneElements.length - 1);
    }
  }

  function onDocumentClick(event: MouseEvent): void {
    const target = event.target instanceof Element ? event.target : null;
    const anchor = target?.closest<HTMLAnchorElement>("a[href]");
    if (!anchor) return;

    const href = anchor.getAttribute("href");
    if (!href?.startsWith("#")) return;

    const nextIndex = indexForHash(href);
    if (nextIndex < 0) return;

    event.preventDefault();
    setScene(nextIndex, true);

    const targetId = href.slice(1);
    const destination = document.getElementById(decodeSafe(targetId));
    if (destination && destination !== sceneElements[nextIndex]) {
      window.setTimeout(() => {
        destination.scrollIntoView({
          block: "start",
          behavior: motionQuery.matches ? "auto" : "smooth"
        });
      }, motionQuery.matches ? 0 : 760);
    }
  }

  function onHistoryChange(): void {
    const nextIndex = indexForHash(window.location.hash);
    if (nextIndex >= 0) setScene(nextIndex, false);
  }

  function decodeSafe(value: string): string {
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  }

  previousButton.addEventListener("click", () => navigate(-1));
  nextButton.addEventListener("click", () => navigate(1));
  window.addEventListener("wheel", onWheel, { passive: false });
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("touchstart", onTouchStart, { passive: true });
  window.addEventListener("touchend", onTouchEnd, { passive: true });
  document.addEventListener("click", onDocumentClick);
  window.addEventListener("popstate", onHistoryChange);
  window.addEventListener("hashchange", onHistoryChange);

  sceneElements.forEach((scene) => {
    scene.inert = true;
    scene.setAttribute("aria-hidden", "true");
  });

  const startingIndex = indexForHash(window.location.hash);
  setScene(startingIndex >= 0 ? startingIndex : 0, false, true);
}

function bootJourney(canvas: HTMLCanvasElement, scenes: HTMLElement[]): void {
  const world: JourneyWorld | null = createJourneyWorld(canvas);
  if (!world) {
    document.body.classList.add("journey-no-webgl");
    return;
  }
  const activeWorld: JourneyWorld = world;

  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  let reducedMotion = reducedMotionQuery.matches;
  let pointerTargetX = 0;
  let pointerTargetY = 0;
  let pointerX = 0;
  let pointerY = 0;
  let sceneProgress = 0;
  let frameHandle = 0;
  let lastFrameTime = 0;
  let disposed = false;
  const frameInterval = (): number => window.innerWidth < 720 ? 1000 / 30 : 1000 / 60;

  function updateProgress(): void {
    const chapter = Number(document.body.dataset.journeyChapter ?? 0);
    sceneProgress = scenes.length > 1 ? THREE_CLAMP(chapter / (scenes.length - 1)) : 0;
    requestRender();
  }

  function requestRender(): void {
    if (disposed || document.hidden || frameHandle !== 0) return;
    frameHandle = window.requestAnimationFrame(renderFrame);
  }

  function renderFrame(now: number): void {
    frameHandle = 0;
    if (disposed || document.hidden) return;

    if (!reducedMotion && now - lastFrameTime < frameInterval() - 1) {
      requestRender();
      return;
    }

    lastFrameTime = now;
    const smoothing = reducedMotion ? 1 : 0.06;
    pointerX += (pointerTargetX - pointerX) * smoothing;
    pointerY += (pointerTargetY - pointerY) * smoothing;

    activeWorld.render(now * 0.001, sceneProgress, pointerX, pointerY, reducedMotion);
    if (!reducedMotion) requestRender();
  }

  function onPointerMove(event: PointerEvent): void {
    if (reducedMotion || event.pointerType === "touch") return;
    pointerTargetX = THREE_CLAMP((event.clientX / Math.max(1, window.innerWidth) - 0.5) * 2, -1, 1);
    pointerTargetY = THREE_CLAMP((event.clientY / Math.max(1, window.innerHeight) - 0.5) * -2, -1, 1);
    requestRender();
  }

  function onResize(): void {
    activeWorld.resize();
    requestRender();
  }

  function onVisibilityChange(): void {
    if (document.hidden) {
      if (frameHandle !== 0) window.cancelAnimationFrame(frameHandle);
      frameHandle = 0;
      return;
    }
    lastFrameTime = 0;
    requestRender();
  }

  function onMotionPreferenceChange(event: MediaQueryListEvent): void {
    reducedMotion = event.matches;
    if (reducedMotion && frameHandle !== 0) {
      window.cancelAnimationFrame(frameHandle);
      frameHandle = 0;
    }
    lastFrameTime = 0;
    requestRender();
    if (reducedMotion) {
      document.querySelectorAll<HTMLElement>(".journey-reveal").forEach((node) => {
        node.classList.add("is-journey-visible");
      });
    }
  }

  function onContextLost(event: Event): void {
    event.preventDefault();
    if (frameHandle !== 0) window.cancelAnimationFrame(frameHandle);
    frameHandle = 0;
    document.body.classList.add("journey-no-webgl");
  }

  function onContextRestored(): void {
    document.body.classList.remove("journey-no-webgl");
    activeWorld.resize();
    lastFrameTime = 0;
    requestRender();
  }

  function onPageHide(event: PageTransitionEvent): void {
    if (event.persisted) return;
    disposed = true;
    if (frameHandle !== 0) window.cancelAnimationFrame(frameHandle);
    frameHandle = 0;
    activeWorld.dispose();
    progressObserver.disconnect();
    window.removeEventListener("resize", onResize);
    window.removeEventListener("pointermove", onPointerMove);
    document.removeEventListener("visibilitychange", onVisibilityChange);
    canvas.removeEventListener("webglcontextlost", onContextLost);
    canvas.removeEventListener("webglcontextrestored", onContextRestored);
    window.removeEventListener("pagehide", onPageHide);
    reducedMotionQuery.removeEventListener("change", onMotionPreferenceChange);
  }

  window.addEventListener("resize", onResize, { passive: true });
  window.addEventListener("pointermove", onPointerMove, { passive: true });
  document.addEventListener("visibilitychange", onVisibilityChange);
  canvas.addEventListener("webglcontextlost", onContextLost, false);
  canvas.addEventListener("webglcontextrestored", onContextRestored, false);
  window.addEventListener("pagehide", onPageHide, { once: true });
  reducedMotionQuery.addEventListener("change", onMotionPreferenceChange);
  window.addEventListener("popstate", updateProgress);
  window.addEventListener("hashchange", updateProgress);

  const progressObserver = new MutationObserver(updateProgress);
  progressObserver.observe(document.body, { attributes: true, attributeFilter: ["data-journey-chapter"] });

  updateProgress();
  activeWorld.resize();
  requestRender();
}

function prepareTextAnimations(): void {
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
  const projectRail: HTMLElement = grid;

  projectRail.id = "projectRail";
  projectRail.tabIndex = 0;
  projectRail.setAttribute("role", "region");
  projectRail.setAttribute("aria-label", "Scrollable project cards. Drag horizontally or use the arrow keys.");

  const controls = document.createElement("div");
  controls.className = "journey-project-controls";

  const previous = document.createElement("button");
  previous.type = "button";
  previous.className = "journey-project-arrow";
  previous.textContent = "←";
  previous.setAttribute("aria-label", "Scroll to previous projects");

  const next = document.createElement("button");
  next.type = "button";
  next.className = "journey-project-arrow";
  next.textContent = "→";
  next.setAttribute("aria-label", "Scroll to next projects");

  const hint = document.createElement("span");
  hint.className = "journey-project-hint";
  hint.textContent = "DRAG TO EXPLORE";

  controls.append(hint, previous, next);
  projectRail.insertAdjacentElement("afterend", controls);

  function updateControls(): void {
    previous.disabled = projectRail.scrollLeft <= 2;
    next.disabled = projectRail.scrollLeft + projectRail.clientWidth >= projectRail.scrollWidth - 3;
  }

  function scrollByCard(direction: number): void {
    const card = projectRail.querySelector<HTMLElement>(".v3-index-card:not([hidden])");
    const distance = card ? card.getBoundingClientRect().width + 18 : projectRail.clientWidth * 0.8;
    projectRail.scrollBy({ left: direction * distance, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }

  previous.addEventListener("click", () => scrollByCard(-1));
  next.addEventListener("click", () => scrollByCard(1));
  projectRail.addEventListener("scroll", updateControls, { passive: true });
  window.addEventListener("resize", updateControls, { passive: true });
  projectRail.addEventListener("keydown", (event) => {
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

  projectRail.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest("a, button, input, select, textarea")) return;

    dragging = true;
    moved = false;
    startX = event.clientX;
    startScrollLeft = projectRail.scrollLeft;
    projectRail.classList.add("is-dragging");
    try {
      projectRail.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture is optional; native horizontal scrolling still works.
    }
  });

  projectRail.addEventListener("pointermove", (event) => {
    if (!dragging) return;
    const distance = event.clientX - startX;
    if (Math.abs(distance) > 5) moved = true;
    if (moved) {
      projectRail.scrollLeft = startScrollLeft - distance;
      event.preventDefault();
    }
  });

  function stopDragging(event: PointerEvent): void {
    if (!dragging) return;
    dragging = false;
    projectRail.classList.remove("is-dragging");
    if (moved) suppressClickUntil = performance.now() + 420;
    try {
      if (projectRail.hasPointerCapture(event.pointerId)) projectRail.releasePointerCapture(event.pointerId);
    } catch {
      // The browser may already have released capture.
    }
    updateControls();
  }

  projectRail.addEventListener("pointerup", stopDragging);
  projectRail.addEventListener("pointercancel", stopDragging);
  projectRail.addEventListener("lostpointercapture", () => {
    dragging = false;
    projectRail.classList.remove("is-dragging");
  });
  projectRail.addEventListener("click", (event) => {
    if (performance.now() < suppressClickUntil) {
      event.preventDefault();
      event.stopPropagation();
    }
  }, true);

  projectRail.addEventListener("wheel", (event) => {
    if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
      projectRail.scrollLeft += event.deltaY;
      event.preventDefault();
    }
  }, { passive: false });

  updateControls();
}

function THREE_CLAMP(value: number, minimum = 0, maximum = 1): number {
  return Math.max(minimum, Math.min(maximum, value));
}
