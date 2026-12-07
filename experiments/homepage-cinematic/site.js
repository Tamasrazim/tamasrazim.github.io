(function () {
  "use strict";

  const doc = document;
  const win = window;
  const root = doc.documentElement;
  const menuButton = doc.getElementById("menuToggle");
  const nav = doc.getElementById("siteNav");
  const video = doc.getElementById("heroVideo");
  const motionToggle = doc.getElementById("motionToggle");
  const motionToggleLabel = doc.getElementById("motionToggleLabel");
  const copyButton = doc.getElementById("copyEmail");
  const copyStatus = doc.getElementById("copyStatus");
  const reducedMotion = win.matchMedia ? win.matchMedia("(prefers-reduced-motion: reduce)") : null;
  const finePointer = win.matchMedia ? win.matchMedia("(pointer: fine)") : null;
  const connection = win.navigator.connection || win.navigator.mozConnection || win.navigator.webkitConnection;

  root.classList.remove("no-js");
  root.classList.add("js");

  const siteHeader = doc.querySelector(".site-header");
  if (siteHeader) {
    let headerFrame = 0;
    const sectionLinks = Array.from(doc.querySelectorAll('.site-nav a[href^="#"], .header-contact[href^="#"]'))
      .map(function (link) {
        return { link, section: doc.getElementById(link.getAttribute("href").slice(1)) };
      })
      .filter(function (item) { return Boolean(item.section); });

    function syncHeader() {
      if (headerFrame) return;
      headerFrame = win.requestAnimationFrame(function () {
        headerFrame = 0;
        siteHeader.classList.toggle("is-scrolled", win.scrollY > 48);

        const maxScroll = Math.max(0, doc.documentElement.scrollHeight - win.innerHeight);
        const progress = maxScroll > 0 ? (win.scrollY / maxScroll) * 100 : 0;
        siteHeader.style.setProperty("--scroll-progress", progress.toFixed(2) + "%");

        const activationLine = win.scrollY + siteHeader.offsetHeight + 80;
        let activeLink = null;
        sectionLinks.forEach(function (item) {
          const sectionTop = item.section.getBoundingClientRect().top + win.scrollY;
          if (sectionTop <= activationLine) activeLink = item.link;
        });

        /* At the document end, the last section may not reach the activation line. */
        const atPageEnd = win.scrollY + win.innerHeight >= doc.documentElement.scrollHeight - 2;
        if (atPageEnd && sectionLinks.length) {
          activeLink = sectionLinks[sectionLinks.length - 1].link;
        }

        sectionLinks.forEach(function (item) {
          if (item.link === activeLink) {
            item.link.setAttribute("aria-current", "location");
          } else {
            item.link.removeAttribute("aria-current");
          }
        });
      });
    }
    win.addEventListener("scroll", syncHeader, { passive: true });
    win.addEventListener("resize", syncHeader, { passive: true });
    syncHeader();
  }

  function closeMenu() {
    if (!menuButton || !nav) return;
    menuButton.setAttribute("aria-expanded", "false");
    menuButton.setAttribute("aria-label", "Open navigation");
    nav.classList.remove("is-open");
  }

  if (menuButton && nav) {
    menuButton.addEventListener("click", function () {
      const open = menuButton.getAttribute("aria-expanded") !== "true";
      menuButton.setAttribute("aria-expanded", String(open));
      menuButton.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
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
      if (nav.contains(event.target) || menuButton.contains(event.target)) return;
      closeMenu();
    });
  }

  /* Reveal motion is progressive; the page is visible by default. */
  if (!reducedMotion?.matches && "IntersectionObserver" in win) {
    const observer = new IntersectionObserver(function (entries, currentObserver) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        currentObserver.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -32px 0px" });

    doc.querySelectorAll(".reveal").forEach(function (element) {
      observer.observe(element);
    });
  } else {
    doc.querySelectorAll(".reveal").forEach(function (element) {
      element.classList.add("is-visible");
    });
  }

  /* Choose media by viewport and codec support; the poster is always the fallback. */
  if (video) {
    const mobileLayout = win.matchMedia ? win.matchMedia("(max-width: 720px)") : null;
    let inView = !("IntersectionObserver" in win);
    let pageVisible = doc.visibilityState !== "hidden";
    const initialHashTarget = win.location.hash
      ? doc.getElementById(decodeURIComponent(win.location.hash.slice(1)))
      : null;
    let documentLoaded = false;
    let pendingSource = "";
    let loadRequested = false;
    let userPaused = false;

    function mediaVariant() {
      return mobileLayout && mobileLayout.matches ? "hero-mobile" : "hero-desktop";
    }

    function mp4Supported() {
      /* Match the actual H.264 High-profile level used by each encoded variant. */
      const codec = mobileLayout && mobileLayout.matches ? "avc1.64002A" : "avc1.640034";
      return Boolean(video.canPlayType('video/mp4; codecs="' + codec + '"'));
    }

    function webmSupported() {
      return Boolean(video.canPlayType('video/webm; codecs="vp9"'));
    }

    function syncLayout() {
      const variant = mediaVariant();
      const poster = "./assets/media/home-hero/hero-poster" + (variant === "hero-mobile" ? "-mobile" : "") + ".svg";
      video.poster = poster;

      const supportsWebm = webmSupported();
      const supportsMp4 = mp4Supported();
      if (!supportsWebm && !supportsMp4) {
        pendingSource = "";
        video.pause();
        video.removeAttribute("src");
        video.load();
        video.classList.remove("is-ready");
        video.dataset.mediaUnsupported = "true";
        loadRequested = false;
        return;
      }
      delete video.dataset.mediaUnsupported;
      const extension = supportsWebm ? "webm" : "mp4";
      pendingSource = "./assets/media/home-hero/" + variant + "." + extension;
      if (video.getAttribute("src") && video.getAttribute("src") !== pendingSource) {
        video.pause();
        video.removeAttribute("src");
        video.load();
        video.classList.remove("is-ready");
        loadRequested = false;
      }
    }

    function syncMotionControl() {
      if (!motionToggle) return;
      const videoUnsupported = video.dataset.mediaUnsupported === "true";
      const motionUnavailable = Boolean(reducedMotion?.matches || connection?.saveData || videoUnsupported);
      motionToggle.disabled = motionUnavailable;
      motionToggle.setAttribute("aria-pressed", String(userPaused || motionUnavailable));
      if (motionToggleLabel) {
        motionToggleLabel.textContent = motionUnavailable
          ? (reducedMotion?.matches ? "Reduced motion" : connection?.saveData ? "Data saver" : "Video unavailable")
          : (userPaused ? "Play motion" : "Pause motion");
      }
    }

    function syncPlayback() {
      const motionAllowed = !reducedMotion?.matches && !connection?.saveData;
      if (!motionAllowed) {
        video.pause();
        video.classList.remove("is-ready");
        return;
      }
      if (!pendingSource) return;
      if (userPaused) {
        video.pause();
        return;
      }
      const videoRect = video.getBoundingClientRect();
      const intersectsViewport = videoRect.bottom > 0 && videoRect.top < win.innerHeight;
      if (!documentLoaded || !inView || !intersectsViewport || !pageVisible || !video.isConnected) {
        video.pause();
        return;
      }

      if (video.getAttribute("src") !== pendingSource) {
        video.pause();
        video.setAttribute("src", pendingSource);
        loadRequested = false;
      }
      if (!loadRequested) {
        loadRequested = true;
        video.load();
      }
      if (video.error) {
        video.pause();
        video.classList.remove("is-ready");
        return;
      }

      const playResult = video.play();
      if (playResult && typeof playResult.catch === "function") {
        playResult.catch(function () {
          video.classList.remove("is-ready");
        });
      }
    }

    video.addEventListener("playing", function () {
      video.classList.add("is-ready");
    });
    video.addEventListener("error", function () {
      const source = video.getAttribute("src") || "";
      if (source.endsWith(".webm") && mp4Supported()) {
        video.pause();
        video.classList.remove("is-ready");
        pendingSource = source.replace(/\.webm$/, ".mp4");
        loadRequested = false;
        syncPlayback();
        return;
      }
      video.classList.remove("is-ready");
      video.pause();
    });

    if ("IntersectionObserver" in win) {
      const videoObserver = new IntersectionObserver(function (entries) {
        inView = entries.some(function (entry) {
          return entry.isIntersecting;
        });
        syncPlayback();
      }, { threshold: 0.08 });
      videoObserver.observe(video);
    }

    function finalizeInitialLayout() {
      if (initialHashTarget) {
        const targetRect = initialHashTarget.getBoundingClientRect();
        const targetVisible = targetRect.bottom > 0 && targetRect.top < win.innerHeight;
        if (!targetVisible) {
          win.setTimeout(finalizeInitialLayout, 50);
          return;
        }
      }
      documentLoaded = true;
      syncPlayback();
    }

    if (doc.readyState === "loading" || doc.readyState === "interactive") {
      doc.addEventListener("DOMContentLoaded", finalizeInitialLayout, { once: true });
    } else {
      win.setTimeout(finalizeInitialLayout, 0);
    }

    doc.addEventListener("visibilitychange", function () {
      pageVisible = doc.visibilityState !== "hidden";
      syncPlayback();
    });

    if (reducedMotion && typeof reducedMotion.addEventListener === "function") {
      reducedMotion.addEventListener("change", function () {
        syncMotionControl();
        syncPlayback();
      });
    }
    if (connection && typeof connection.addEventListener === "function") {
      connection.addEventListener("change", function () {
        syncMotionControl();
        syncPlayback();
      });
    }

    syncLayout();
    syncMotionControl();
    if (motionToggle) {
      motionToggle.addEventListener("click", function () {
        if (reducedMotion?.matches || connection?.saveData) return;
        userPaused = !userPaused;
        syncMotionControl();
        syncPlayback();
      });
    }
    if (mobileLayout && typeof mobileLayout.addEventListener === "function") {
      mobileLayout.addEventListener("change", function () {
        syncLayout();
        syncPlayback();
      });
    }
    syncPlayback();
  }

  /* A restrained pointer light adds depth without starting a client-side 3D scene. */
  const hero = doc.getElementById("top");
  if (hero && finePointer?.matches && !reducedMotion?.matches) {
    let pointerFrame = 0;
    hero.addEventListener("pointermove", function (event) {
      if (pointerFrame) return;
      pointerFrame = win.requestAnimationFrame(function () {
        pointerFrame = 0;
        const rect = hero.getBoundingClientRect();
        const x = Math.max(0, Math.min(100, ((event.clientX - rect.left) / Math.max(1, rect.width)) * 100));
        const y = Math.max(0, Math.min(100, ((event.clientY - rect.top) / Math.max(1, rect.height)) * 100));
        hero.style.setProperty("--pointer-x", x.toFixed(2) + "%");
        hero.style.setProperty("--pointer-y", y.toFixed(2) + "%");
      });
    }, { passive: true });

    hero.addEventListener("pointerleave", function () {
      hero.style.setProperty("--pointer-x", "75%");
      hero.style.setProperty("--pointer-y", "45%");
    }, { passive: true });
  }

  /* A very small tilt is a desktop-only detail; touch cards remain stable. */
  if (finePointer?.matches && !reducedMotion?.matches) {
    doc.querySelectorAll("[data-card-tilt]").forEach(function (card) {
      card.addEventListener("pointermove", function (event) {
        if (event.pointerType !== "mouse") return;
        const rect = card.getBoundingClientRect();
        const x = (event.clientX - rect.left) / Math.max(1, rect.width);
        const y = (event.clientY - rect.top) / Math.max(1, rect.height);
        card.style.setProperty("--rx", ((0.5 - y) * 1.15).toFixed(2) + "deg");
        card.style.setProperty("--ry", ((x - 0.5) * 1.5).toFixed(2) + "deg");
      }, { passive: true });
      card.addEventListener("pointerleave", function () {
        card.style.setProperty("--rx", "0deg");
        card.style.setProperty("--ry", "0deg");
      }, { passive: true });
    });
  }

  /* Contact copy with a selection fallback for browsers without Clipboard API. */
  if (copyButton && copyStatus) {
    copyButton.addEventListener("click", async function () {
      const address = "admin@tamasrazim.anonaddy.com";
      try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
          await navigator.clipboard.writeText(address);
        } else {
          const field = doc.createElement("textarea");
          field.value = address;
          field.setAttribute("readonly", "");
          field.style.position = "fixed";
          field.style.opacity = "0";
          doc.body.appendChild(field);
          field.select();
          const copied = doc.execCommand("copy");
          field.remove();
          if (!copied) throw new Error("Copy was unavailable.");
        }
        copyStatus.textContent = "Email address copied.";
      } catch (error) {
        copyStatus.textContent = "Copy was blocked. Select the address above.";
      }
    });
  }
})();
