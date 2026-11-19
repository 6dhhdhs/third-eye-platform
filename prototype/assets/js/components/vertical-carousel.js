/* Fixed-height, transform-only vertical carousel. No page scroll mutation. */
(function () {
  const root = document.querySelector(".case-carousel");
  if (!root) return;
  const stage = root.querySelector(".carousel-stage");
  const slideList = () => [...root.querySelectorAll(".case-slide")];
  const bar = root.querySelector(".carousel-progress span");
  const pause = root.querySelector('[data-carousel="pause"]');
  const prevBtn = root.querySelector('[data-carousel="prev"]');
  const nextBtn = root.querySelector('[data-carousel="next"]');
  const position = root.querySelector("#case-position");
  const preference = matchMedia("(prefers-reduced-motion: reduce)");
  let index = 0,
    elapsed = 0,
    last = 0,
    manualPause = false,
    hover = false,
    focused = false,
    busy = false;
  let raf = 0,
    startY = null;
  const stopped = () =>
    manualPause || hover || focused || document.hidden || preference.matches;
  function updatePosition() {
    const slides = slideList();
    if (!position) return;
    position.textContent =
      slides.length === 0
        ? "— / —"
        : `0${Math.min(index + 1, slides.length)} / 0${slides.length}`;
  }
  function move(direction) {
    const slides = slideList();
    if (busy || slides.length < 2) return;
    if (index >= slides.length) index = 0;
    busy = true;
    const previous = slides[index];
    index = (index + direction + slides.length) % slides.length;
    const next = slides[index];
    const duration = preference.matches ? 0 : 700;
    previous.classList.remove("is-active");
    previous.setAttribute("aria-hidden", "true");
    previous.inert = true;
    next.classList.add("is-active");
    next.setAttribute("aria-hidden", "false");
    next.inert = false;
    if (duration) {
      previous.animate(
        [
          { transform: "translateY(0)", opacity: 1 },
          {
            transform: `translateY(${direction > 0 ? "-" : ""}100%)`,
            opacity: 0,
          },
        ],
        { duration, easing: "cubic-bezier(.22,.61,.36,1)" },
      );
      next.animate(
        [
          {
            transform: `translateY(${direction > 0 ? "" : "-"}100%)`,
            opacity: 0,
          },
          { transform: "translateY(0)", opacity: 1 },
        ],
        { duration, easing: "cubic-bezier(.22,.61,.36,1)" },
      );
    }
    elapsed = 0;
    last = 0;
    bar.style.transform = "scaleX(0)";
    updatePosition();
    setTimeout(() => {
      busy = false;
    }, duration);
  }
  function tick(now) {
    raf = 0;
    if (stopped() || slideList().length < 2) {
      last = 0;
      return;
    }
    if (last && !busy) elapsed += Math.min(now - last, 100);
    last = now;
    bar.style.transform = `scaleX(${Math.min(elapsed / 4500, 1)})`;
    if (elapsed >= 4500) move(1);
    raf = requestAnimationFrame(tick);
  }
  function sync() {
    if (stopped()) {
      cancelAnimationFrame(raf);
      raf = 0;
      last = 0;
    } else if (!raf) raf = requestAnimationFrame(tick);
    const single = slideList().length < 2;
    updatePosition();
    if (prevBtn) prevBtn.disabled = single;
    if (nextBtn) nextBtn.disabled = single;
    pause.disabled = preference.matches || single;
    pause.textContent = preference.matches
      ? "静态模式"
      : manualPause
        ? "播放"
        : "暂停";
    pause.setAttribute(
      "aria-pressed",
      String(manualPause || preference.matches),
    );
    pause.setAttribute(
      "aria-label",
      manualPause ? "开始自动播放" : "暂停自动播放",
    );
  }
  if (prevBtn) prevBtn.onclick = () => move(-1);
  if (nextBtn) nextBtn.onclick = () => move(1);
  pause.onclick = () => {
    manualPause = !manualPause;
    sync();
  };
  root.addEventListener("mouseenter", () => {
    hover = true;
    sync();
  });
  root.addEventListener("mouseleave", () => {
    hover = false;
    sync();
  });
  root.addEventListener("focusin", () => {
    focused = true;
    sync();
  });
  root.addEventListener("focusout", () => {
    setTimeout(() => {
      focused = root.contains(document.activeElement);
      sync();
    }, 0);
  });
  root.addEventListener("keydown", (e) => {
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      move(e.key === "ArrowUp" ? -1 : 1);
    }
  });
  root.addEventListener(
    "touchstart",
    (e) => {
      startY = e.touches[0].clientY;
    },
    { passive: true },
  );
  root.addEventListener(
    "touchend",
    (e) => {
      if (
        startY !== null &&
        Math.abs(startY - e.changedTouches[0].clientY) > 45
      )
        move(startY > e.changedTouches[0].clientY ? 1 : -1);
      startY = null;
    },
    { passive: true },
  );
  document.addEventListener("visibilitychange", sync);
  preference.addEventListener("change", sync);
  // 课例由首页脚本从服务器渲染，替换后重新计算位置与按钮可用状态
  if (stage) {
    new MutationObserver(() => {
      index = 0;
      elapsed = 0;
      sync();
    }).observe(stage, { childList: true });
  }
  sync();
})();
