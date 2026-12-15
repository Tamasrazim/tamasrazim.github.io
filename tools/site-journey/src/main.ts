import { createJourneyWorld, type JourneyWorld } from "./journey-world";

const canvas = document.getElementById("journey-world");
if (canvas instanceof HTMLCanvasElement && canvas.dataset.ready !== "true") {
  canvas.dataset.ready = "true";
  bootJourney(canvas);
}
bindProjectDirectory();

function bootJourney(canvas: HTMLCanvasElement): void {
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
  let scrollProgress = 0;
  let frameHandle = 0;
  let lastFrameTime = 0;
  let disposed = false;
  const frameInterval = (): number => window.innerWidth < 720 ? 1000 / 30 : 1000 / 60;

  const chapterNode = document.getElementById("journeyChapter");
  const progressNode = document.getElementById("journeyProgress");
  const percentNode = document.getElementById("journeyPercent");
  const sections = Array.from(document.querySelectorAll<HTMLElement>("[data-journey]"));
  let activeChapter = "";

  function updateChapter(): void {
    const anchor = window.innerHeight * 0.52;
    let selected: HTMLElement | null = null;
    let closestDistance = Number.POSITIVE_INFINITY;

    for (const section of sections) {
      const rect = section.getBoundingClientRect();
      if (rect.top <= anchor && rect.bottom >= anchor) {
        selected = section;
        break;
      }

      const distance = Math.abs(rect.top - anchor);
      if (distance < closestDistance) {
        closestDistance = distance;
        selected = section;
      }
    }

    const label = selected?.dataset.journey ?? "JOURNEY";
    if (chapterNode && label !== activeChapter) {
      activeChapter = label;
      chapterNode.textContent = label;
    }
  }

  function updateScroll(): void {
    const root = document.documentElement;
    const scrollRange = Math.max(1, root.scrollHeight - window.innerHeight);
    scrollProgress = THREE_CLAMP((window.scrollY || root.scrollTop || 0) / scrollRange);

    if (progressNode) progressNode.style.width = `${(scrollProgress * 100).toFixed(2)}%`;
    if (percentNode) percentNode.textContent = `${String(Math.round(scrollProgress * 100)).padStart(2, "0")}%`;
    updateChapter();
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

    activeWorld.render(now * 0.001, scrollProgress, pointerX, pointerY, reducedMotion);
    if (!reducedMotion) requestRender();
  }

  function onScroll(): void {
    updateScroll();
  }

  function onPointerMove(event: PointerEvent): void {
    if (reducedMotion || event.pointerType === "touch") return;
    pointerTargetX = THREE_CLAMP((event.clientX / Math.max(1, window.innerWidth) - 0.5) * 2, -1, 1);
    pointerTargetY = THREE_CLAMP((event.clientY / Math.max(1, window.innerHeight) - 0.5) * -2, -1, 1);
    requestRender();
  }

  function onResize(): void {
    activeWorld.resize();
    updateScroll();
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
    revealNodes.forEach((node) => {
      if (reducedMotion) node.classList.add("is-journey-visible");
    });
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
    revealObserver?.disconnect();
    activeWorld.dispose();
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("resize", onResize);
    window.removeEventListener("pointermove", onPointerMove);
    document.removeEventListener("visibilitychange", onVisibilityChange);
    canvas.removeEventListener("webglcontextlost", onContextLost);
    canvas.removeEventListener("webglcontextrestored", onContextRestored);
    window.removeEventListener("pagehide", onPageHide);
    reducedMotionQuery.removeEventListener("change", onMotionPreferenceChange);
  }

  const revealNodes = Array.from(document.querySelectorAll<HTMLElement>(
    ".unified-about-archive .about-section, .unified-licences .lic-section, .v3-index-card, .v3-approach-item"
  ));
  let revealObserver: IntersectionObserver | null = null;

  if ("IntersectionObserver" in window && !reducedMotion) {
    revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-journey-visible");
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.06, rootMargin: "0px 0px -6% 0px" });

    revealNodes.forEach((node) => {
      node.classList.add("journey-reveal");
      revealObserver?.observe(node);
    });
  } else {
    revealNodes.forEach((node) => node.classList.add("is-journey-visible"));
  }



  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onResize, { passive: true });
  window.addEventListener("pointermove", onPointerMove, { passive: true });
  document.addEventListener("visibilitychange", onVisibilityChange);
  canvas.addEventListener("webglcontextlost", onContextLost, false);
  canvas.addEventListener("webglcontextrestored", onContextRestored, false);
  window.addEventListener("pagehide", onPageHide, { once: true });
  reducedMotionQuery.addEventListener("change", onMotionPreferenceChange);

  updateScroll();
  activeWorld.resize();
  requestRender();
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
        const searchableText = `${card.dataset.search ?? ""} ${card.textContent ?? ""}`.toLowerCase();
        const matches = (activeFilter === "all" || category === activeFilter)
          && (!term || searchableText.includes(term));
        card.hidden = !matches;
        if (matches) visible += 1;
      });
  
      if (result) result.textContent = `Showing ${visible} of ${projectCards.length} projects.`;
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

function THREE_CLAMP(value: number, minimum = 0, maximum = 1): number {
  return Math.max(minimum, Math.min(maximum, value));
}
