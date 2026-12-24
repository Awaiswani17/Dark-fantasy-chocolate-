(() => {
  // ezgif-frame-001.jpg is a 4-panel storyboard sheet; the continuous swirl starts at frame 002.
  const FRAME_START = 2;
  const FRAME_END = 20;
  const FRAME_COUNT = FRAME_END - FRAME_START + 1;

  const framePaths = Array.from({ length: FRAME_COUNT }, (_, idx) => {
    const num = String(FRAME_START + idx).padStart(3, "0");
    return `./frames/ezgif-frame-${num}.jpg`;
  });

  const canvas = document.getElementById("swirl-canvas");
  const ctx = canvas.getContext("2d", { alpha: false });
  const stage = document.getElementById("swirl-stage");

  const preloader = document.getElementById("preloader");
  const preloaderBar = document.getElementById("preloader-bar");
  const preloaderPercent = document.getElementById("preloader-percent");

  const hudFrame = document.getElementById("hud-frame");
  const hudPercent = document.getElementById("hud-percent");
  const scrubSlider = document.getElementById("scrub-slider");
  const blendToggle = document.getElementById("blend-toggle");
  const autoplayBtn = document.getElementById("autoplay-btn");
  const replayBtn = document.getElementById("replay-btn");
  const siteHeader = document.getElementById("site-header");
  const mobileMenuBtn = document.getElementById("mobile-menu-btn");
  const mobileNav = document.getElementById("mobile-nav");
  const navLinks = Array.from(document.querySelectorAll(".nav-link"));
  const navSectionIds = ["#swirl-stage", "#ingredients", "#lineup", "#bundle", "#rituals"];
  const navSections = navSectionIds
    .map((id) => document.querySelector(id))
    .filter(Boolean);
  const beats = Array.from(document.querySelectorAll(".story-beat"));

  const images = new Array(FRAME_COUNT);
  let loadedCount = 0;
  let silkBlend = true;

  // Scroll + inertia state
  let targetProgress = 0;
  let currentProgress = 0;
  let lastRenderedSignature = "";
  let isAutoPlaying = false;
  let autoPlayRaf = null;
  let lastFrameTime = performance.now();

  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function clamp01(value) {
    return Math.max(0, Math.min(1, value));
  }

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;

    const targetW = Math.round(width * dpr);
    const targetH = Math.round(height * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
      lastRenderedSignature = "";
    }
  }

  function drawCoverImage(img, alpha = 1) {
    if (!img || !img.complete || !img.naturalWidth) return;

    const cw = canvas.width;
    const ch = canvas.height;
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;

    // Use cover on landscape/desktop, and slightly gentler framing on tall mobile viewports
    const viewportAspect = cw / ch;
    const imgAspect = iw / ih;
    let drawW;
    let drawH;

    if (viewportAspect >= imgAspect) {
      drawW = cw;
      drawH = cw / imgAspect;
    } else if (viewportAspect < 0.85) {
      // On narrow mobile screens, ensure the bottle remains generously visible
      drawH = ch * 0.86;
      drawW = drawH * imgAspect;
    } else {
      drawH = ch;
      drawW = ch * imgAspect;
    }

    const dx = (cw - drawW) * 0.5;
    const dy = (ch - drawH) * 0.5;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.drawImage(img, dx, dy, drawW, drawH);
    ctx.restore();
  }

  function renderFrame(progress) {
    const exactIndex = clamp01(progress) * (FRAME_COUNT - 1);
    const lowerIndex = Math.floor(exactIndex);
    const upperIndex = Math.min(FRAME_COUNT - 1, lowerIndex + 1);
    const fraction = exactIndex - lowerIndex;

    const signature = `${exactIndex.toFixed(3)}_${silkBlend}`;
    if (signature === lastRenderedSignature) return;

    ctx.fillStyle = "#160804";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const baseImg = images[lowerIndex];
    const nextImg = images[upperIndex];
    let isReady = false;

    if (silkBlend && upperIndex !== lowerIndex && fraction > 0.001) {
      drawCoverImage(baseImg, 1);
      // Smoothstep eases the cross-dissolve between adjacent frames
      const smoothFrac = fraction * fraction * (3 - 2 * fraction);
      drawCoverImage(nextImg, smoothFrac);
      isReady = Boolean(baseImg?.complete && baseImg?.naturalWidth && nextImg?.complete && nextImg?.naturalWidth);
    } else {
      const snappedIndex = Math.round(exactIndex);
      const targetImg = images[snappedIndex] || baseImg;
      drawCoverImage(targetImg, 1);
      isReady = Boolean(targetImg?.complete && targetImg?.naturalWidth);
    }

    if (isReady) {
      lastRenderedSignature = signature;
    }

    const displayIndex = Math.min(FRAME_COUNT, Math.round(exactIndex) + 1);
    hudFrame.textContent = `${String(displayIndex).padStart(2, "0")} / ${FRAME_COUNT}`;
    const pct = Math.round(progress * 100);
    hudPercent.textContent = `${pct}%`;
    scrubSlider.value = String(Math.round(progress * 1000));
  }

  function updateStoryBeats(progress) {
    for (const beat of beats) {
      const start = Number(beat.dataset.start || 0);
      const end = Number(beat.dataset.end || 1);
      const span = end - start;
      let opacity = 0;
      let offsetY = 18;

      if (end > 1 && progress >= start) {
        const local = Math.min(1, (progress - start) / 0.14);
        opacity = local;
        offsetY = (1 - opacity) * 16;
      } else if (start === 0 && progress <= end) {
        // Intro beat starts fully visible at scroll=0 and fades out as the swirl begins
        const fadeOutStart = end * 0.45;
        if (progress <= fadeOutStart) {
          opacity = 1;
        } else {
          opacity = clamp01(1 - (progress - fadeOutStart) / (end - fadeOutStart));
        }
        offsetY = (1 - opacity) * -14;
      } else if (progress >= start && progress <= end) {
        const local = (progress - start) / span;
        // Fade in during first 22%, hold, fade out during last 22%
        if (local < 0.22) {
          opacity = local / 0.22;
        } else if (local > 0.78) {
          opacity = (1 - local) / 0.22;
        } else {
          opacity = 1;
        }
        offsetY = (1 - opacity) * 16;
      }

      beat.style.opacity = opacity.toFixed(3);
      if (beat.classList.contains("beat-intro")) {
        beat.style.transform = `translate(-50%, ${offsetY.toFixed(1)}px)`;
      } else if (beat.classList.contains("beat-left") || beat.classList.contains("beat-right")) {
        beat.style.transform = `translateY(calc(-50% + ${offsetY.toFixed(1)}px))`;
      } else {
        beat.style.transform = `translateY(${offsetY.toFixed(1)}px)`;
      }

      if (beat.classList.contains("beat-reveal")) {
        beat.classList.toggle("is-interactive", opacity > 0.4);
      }
    }
  }

  function computeScrollProgress() {
    const rect = stage.getBoundingClientRect();
    const scrollable = stage.offsetHeight - window.innerHeight;
    if (scrollable <= 0) return 0;
    return clamp01(-rect.top / scrollable);
  }

  function scrollToProgress(progress) {
    const scrollable = stage.offsetHeight - window.innerHeight;
    const stageTop = stage.offsetTop;
    window.scrollTo({
      top: stageTop + clamp01(progress) * scrollable,
      behavior: "auto"
    });
  }

  function stopAutoPlay() {
    if (!isAutoPlaying) return;
    isAutoPlaying = false;
    autoplayBtn.classList.remove("is-playing");
    autoplayBtn.innerHTML = `<span class="cta-icon" aria-hidden="true">▶</span><span>Auto-Play Swirl</span>`;
    if (autoPlayRaf) {
      cancelAnimationFrame(autoPlayRaf);
      autoPlayRaf = null;
    }
  }

  function startAutoPlay(fromZero = false) {
    if (isAutoPlaying) {
      stopAutoPlay();
      return;
    }

    if (fromZero || targetProgress >= 0.98) {
      scrollToProgress(0);
      targetProgress = 0;
      currentProgress = 0;
    }

    isAutoPlaying = true;
    autoplayBtn.classList.add("is-playing");
    autoplayBtn.innerHTML = `<span class="cta-icon" aria-hidden="true">❚❚</span><span>Pause Swirl</span>`;

    const durationMs = 5200;
    let prev = performance.now();

    function step(now) {
      if (!isAutoPlaying) return;
      const dt = now - prev;
      prev = now;
      const next = clamp01(targetProgress + dt / durationMs);
      scrollToProgress(next);
      targetProgress = next;
      if (next >= 1) {
        stopAutoPlay();
        return;
      }
      autoPlayRaf = requestAnimationFrame(step);
    }

    autoPlayRaf = requestAnimationFrame(step);
  }

  function tick(now) {
    const dt = Math.min(0.05, (now - lastFrameTime) / 1000);
    lastFrameTime = now;

    if (prefersReducedMotion) {
      currentProgress = targetProgress;
    } else {
      const smoothing = 1 - Math.exp(-12 * dt);
      currentProgress += (targetProgress - currentProgress) * smoothing;
      if (Math.abs(targetProgress - currentProgress) < 0.0003) {
        currentProgress = targetProgress;
      }
    }

    renderFrame(currentProgress);
    updateStoryBeats(currentProgress);
    requestAnimationFrame(tick);
  }

  function handlePreloadProgress() {
    loadedCount += 1;
    const pct = Math.round((loadedCount / FRAME_COUNT) * 100);
    preloaderBar.style.width = `${pct}%`;
    preloaderPercent.textContent = `${pct}%`;

    if (loadedCount === 1) {
      resizeCanvas();
      renderFrame(0);
    }

    if (loadedCount === FRAME_COUNT) {
      lastRenderedSignature = "";
      renderFrame(currentProgress);
      setTimeout(() => {
        preloader.classList.add("is-hidden");
      }, 220);
    }
  }

  function preloadFrames() {
    framePaths.forEach((src, index) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = handlePreloadProgress;
      img.onerror = handlePreloadProgress;
      img.src = src;
      images[index] = img;
    });
  }

  function updateNavbarState() {
    if (!siteHeader) return;
    const stageRect = stage.getBoundingClientRect();
    const headerHeight = siteHeader.offsetHeight || 64;
    const overLight = stageRect.bottom <= headerHeight;
    siteHeader.classList.toggle("is-over-light", overLight);

    let activeId = "#swirl-stage";
    for (const sec of navSections) {
      const rect = sec.getBoundingClientRect();
      if (rect.top <= headerHeight + 80) {
        activeId = `#${sec.id}`;
      }
    }

    navLinks.forEach((link) => {
      const isMatch = link.getAttribute("href") === activeId;
      link.classList.toggle("is-active", isMatch);
    });
  }

  function closeMobileMenu() {
    if (!mobileNav || !mobileMenuBtn) return;
    mobileNav.hidden = true;
    mobileMenuBtn.setAttribute("aria-expanded", "false");
  }

  // Event bindings
  window.addEventListener("resize", () => {
    resizeCanvas();
    renderFrame(currentProgress);
    updateNavbarState();
    if (window.innerWidth > 900) closeMobileMenu();
  });

  window.addEventListener(
    "scroll",
    () => {
      targetProgress = computeScrollProgress();
      updateNavbarState();
    },
    { passive: true }
  );

  navLinks.forEach((link) => {
    link.addEventListener("click", (e) => {
      const href = link.getAttribute("href");
      if (!href || !href.startsWith("#")) return;
      const targetEl = document.querySelector(href);
      if (!targetEl) return;
      e.preventDefault();
      stopAutoPlay();
      closeMobileMenu();
      targetEl.scrollIntoView({ behavior: prefersReducedMotion ? "auto" : "smooth", block: "start" });
    });
  });

  mobileMenuBtn?.addEventListener("click", () => {
    if (!mobileNav) return;
    const willOpen = mobileNav.hidden;
    mobileNav.hidden = !willOpen;
    mobileMenuBtn.setAttribute("aria-expanded", String(willOpen));
  });

  // Stop autoplay only on deliberate user input
  ["wheel", "touchstart", "keydown"].forEach((evt) => {
    window.addEventListener(
      evt,
      () => {
        if (isAutoPlaying) stopAutoPlay();
      },
      { passive: true }
    );
  });

  scrubSlider.addEventListener("input", (e) => {
    stopAutoPlay();
    const val = Number(e.target.value) / 1000;
    scrollToProgress(val);
    targetProgress = val;
  });

  blendToggle.addEventListener("click", () => {
    silkBlend = !silkBlend;
    blendToggle.textContent = `Silk Blend: ${silkBlend ? "ON" : "OFF"}`;
    lastRenderedSignature = "";
    renderFrame(currentProgress);
  });

  autoplayBtn.addEventListener("click", () => startAutoPlay(false));

  replayBtn.addEventListener("click", () => {
    stopAutoPlay();
    startAutoPlay(true);
  });

  // Boot
  resizeCanvas();
  targetProgress = computeScrollProgress();
  currentProgress = targetProgress;
  updateNavbarState();
  preloadFrames();
  requestAnimationFrame(tick);
})();
