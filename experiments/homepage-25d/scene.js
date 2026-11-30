/* Homepage 2.5D concept interactions. The artwork stays in flat, independently moving layers. */
(function () {
  "use strict";

  const doc = document;
  const win = window;
  const root = doc.documentElement;
  const stage = doc.getElementById("depthStage");
  const planes = stage ? Array.from(stage.querySelectorAll("[data-depth]")) : [];
  const mark = stage ? stage.querySelector(".depth-mark") : null;
  const menuToggle = doc.getElementById("menuToggle");
  const nav = doc.getElementById("siteNav");
  const copyButton = doc.getElementById("copyEmail");
  const copyStatus = doc.getElementById("copyStatus");
  const year = doc.getElementById("year");

  root.classList.remove("no-js");
  root.classList.add("js");

  if (year) year.textContent = String(new Date().getFullYear());

  const reducedQuery = win.matchMedia
    ? win.matchMedia("(prefers-reduced-motion: reduce)")
    : null;
  const fineQuery = win.matchMedia
    ? win.matchMedia("(pointer: fine)")
    : null;

  let reducedMotion = Boolean(reducedQuery && reducedQuery.matches);
  let finePointer = Boolean(fineQuery && fineQuery.matches);

  function closeMenu() {
    if (!menuToggle || !nav) return;
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.setAttribute("aria-label", "Open navigation");
    nav.classList.remove("is-open");
  }

  if (menuToggle && nav) {
    menuToggle.addEventListener("click", function () {
      const open = menuToggle.getAttribute("aria-expanded") !== "true";
      menuToggle.setAttribute("aria-expanded", String(open));
      menuToggle.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
      nav.classList.toggle("is-open", open);
    });

    nav.addEventListener("click", function (event) {
      if (event.target.closest("a")) closeMenu();
    });

    doc.addEventListener("keydown", function (event) {
      if (event.key === "Escape") closeMenu();
    });

    doc.addEventListener("click", function (event) {
      if (!nav.classList.contains("is-open")) return;
      if (nav.contains(event.target) || menuToggle.contains(event.target)) return;
      closeMenu();
    });
  }

  /* Reveal content progressively; without IntersectionObserver the page remains visible. */
  if (!reducedMotion && "IntersectionObserver" in win) {
    const revealObserver = new IntersectionObserver(function (entries, observer) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -35px 0px" });

    root.classList.add("has-motion");
    doc.querySelectorAll(".reveal").forEach(function (element) {
      revealObserver.observe(element);
    });
  }

  /* Small pointer tilt on project cards. Touch devices keep the cards flat. */
  if (finePointer && !reducedMotion) {
    doc.querySelectorAll("[data-card-tilt]").forEach(function (card) {
      card.addEventListener("pointermove", function (event) {
        const rect = card.getBoundingClientRect();
        const x = (event.clientX - rect.left) / Math.max(1, rect.width);
        const y = (event.clientY - rect.top) / Math.max(1, rect.height);
        card.style.setProperty("--card-rx", ((0.5 - y) * 1.8).toFixed(2) + "deg");
        card.style.setProperty("--card-ry", ((x - 0.5) * 2.4).toFixed(2) + "deg");
      }, { passive: true });

      card.addEventListener("pointerleave", function () {
        card.style.setProperty("--card-rx", "0deg");
        card.style.setProperty("--card-ry", "0deg");
      }, { passive: true });
    });
  }

  /* Shallow parallax across flat planes; work is paused when hidden or offscreen. */
  if (stage && planes.length && finePointer && !reducedMotion) {
    const state = {
      targetX: 0,
      targetY: 0,
      currentX: 0,
      currentY: 0,
      scroll: 0,
      frame: 0,
      inView: true,
      visible: doc.visibilityState !== "hidden"
    };

    function clamp(value, min, max) {
      return Math.max(min, Math.min(max, value));
    }

    function updateScrollTarget() {
      const rect = stage.getBoundingClientRect();
      const progress = clamp((win.innerHeight - rect.top) / (win.innerHeight + rect.height), 0, 1);
      state.scroll = (progress - 0.5) * 2;
      requestFrame();
    }

    function requestFrame() {
      if (state.frame || !state.visible || !state.inView) return;
      state.frame = win.requestAnimationFrame(draw);
    }

    function draw() {
      state.frame = 0;
      const ease = 0.085;
      state.currentX += (state.targetX - state.currentX) * ease;
      state.currentY += (state.targetY - state.currentY) * ease;

      stage.style.setProperty("--scene-tilt-x", (state.currentX * 2.2).toFixed(3) + "deg");
      stage.style.setProperty("--scene-tilt-y", (state.currentY * -1.6).toFixed(3) + "deg");

      planes.forEach(function (plane) {
        const depth = Number(plane.getAttribute("data-depth")) || 1;
        const x = state.currentX * depth * 13;
        const y = state.currentY * depth * 10 - state.scroll * depth * 8;
        plane.style.setProperty("--move-x", x.toFixed(2) + "px");
        plane.style.setProperty("--move-y", y.toFixed(2) + "px");
      });

      if (mark) {
        mark.style.setProperty("--mark-tilt-x", (state.currentX * 1.8).toFixed(3) + "deg");
        mark.style.setProperty("--mark-tilt-y", (state.currentY * -1.4).toFixed(3) + "deg");
      }

      const unsettled =
        Math.abs(state.targetX - state.currentX) > 0.001 ||
        Math.abs(state.targetY - state.currentY) > 0.001;

      if (unsettled) requestFrame();
    }

    stage.addEventListener("pointermove", function (event) {
      const rect = stage.getBoundingClientRect();
      state.targetX = clamp((event.clientX - rect.left - rect.width / 2) / Math.max(1, rect.width / 2), -1, 1);
      state.targetY = clamp((event.clientY - rect.top - rect.height / 2) / Math.max(1, rect.height / 2), -1, 1);
      requestFrame();
    }, { passive: true });

    stage.addEventListener("pointerleave", function () {
      state.targetX = 0;
      state.targetY = 0;
      requestFrame();
    }, { passive: true });

    let scrollFrame = 0;
    win.addEventListener("scroll", function () {
      if (scrollFrame) return;
      scrollFrame = win.requestAnimationFrame(function () {
        scrollFrame = 0;
        updateScrollTarget();
      });
    }, { passive: true });

    win.addEventListener("resize", updateScrollTarget, { passive: true });
    doc.addEventListener("visibilitychange", function () {
      state.visible = doc.visibilityState !== "hidden";
      if (state.visible) {
        updateScrollTarget();
      } else if (state.frame) {
        win.cancelAnimationFrame(state.frame);
        state.frame = 0;
      }
    });

    if ("IntersectionObserver" in win) {
      const stageObserver = new IntersectionObserver(function (entries) {
        state.inView = entries.some(function (entry) {
          return entry.isIntersecting;
        });
        if (state.inView) {
          updateScrollTarget();
        } else if (state.frame) {
          win.cancelAnimationFrame(state.frame);
          state.frame = 0;
        }
      }, { threshold: 0.01 });
      stageObserver.observe(stage);
    }

    updateScrollTarget();
  }

  /* Recheck motion preferences when the user changes the operating-system setting. */
  function syncMotionPreference() {
    const nextReduced = Boolean(reducedQuery && reducedQuery.matches);
    if (nextReduced === reducedMotion) return;
    reducedMotion = nextReduced;
    if (reducedMotion) {
      root.classList.remove("has-motion");
      doc.querySelectorAll(".reveal").forEach(function (element) {
        element.classList.add("is-visible");
      });
      if (stage) {
        stage.style.removeProperty("--scene-tilt-x");
        stage.style.removeProperty("--scene-tilt-y");
        planes.forEach(function (plane) {
          plane.style.removeProperty("--move-x");
          plane.style.removeProperty("--move-y");
        });
      }
    }
  }

  if (reducedQuery && typeof reducedQuery.addEventListener === "function") {
    reducedQuery.addEventListener("change", syncMotionPreference);
  }

  /* Copy the address, with a text-selection fallback for older browser contexts. */
  if (copyButton && copyStatus) {
    copyButton.addEventListener("click", async function () {
      const email = "admin@tamasrazim.anonaddy.com";
      try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
          await navigator.clipboard.writeText(email);
        } else {
          const field = doc.createElement("textarea");
          field.value = email;
          field.setAttribute("readonly", "");
          field.style.position = "fixed";
          field.style.opacity = "0";
          doc.body.appendChild(field);
          field.select();
          const copied = doc.execCommand("copy");
          field.remove();
          if (!copied) throw new Error("Copy command was not available.");
        }
        copyStatus.textContent = "Email address copied.";
      } catch (error) {
        copyStatus.textContent = "Copy was blocked. Select the email address above.";
      }
    });
  }
})();
