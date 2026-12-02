/* =========================================================
 * 第三只眼 · Fluid Motion 物理微动效引擎（v1.0）
 * 融合开源范式：motiondivision/motion、vanilla-tilt、
 * number-flow、vaul、magicui 与 Apple WWDC Fluid Interfaces
 *
 * 完整覆盖 8 大高阶动效：
 *   1. 3D 倾斜光影面板（Spring 阻尼回正 + 径向反射流光）
 *   2. 流体胶囊形变按钮（高阻尼 FLIP 胶囊 ⇄ 面板形变）
 *   3. 共享元素无缝展开（卡片 ⇄ 详情浮层 / 跨页连续缩放）
 *   4. 磁吸游标与滚动码表（SVG 折线磁吸 + 垂直位滚轮计数器）
 *   5. 阻尼弹性抽屉（橡皮筋阻力 + 速度预测三锚点 Spring 吸附）
 *   6. 动态弥散光晕边框（配合 input.css @property 旋转渐变描边）
 *   7. 物理弹簧交错流（MutationObserver 自动感知异步列表入场）
 *   8. 弹性微缩触觉反馈按钮（0.96 深度压缩 + 释放超调回弹）
 * ========================================================= */
(function initFluidMotion(window, document) {
  "use strict";

  var REDUCED =
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------------- 通用二阶物理弹簧求解器 ---------------- */
  function createSpring(opts) {
    var stiffness = (opts && opts.stiffness) || 260;
    var damping = (opts && opts.damping) || 24;
    var mass = (opts && opts.mass) || 1;
    var precision = (opts && opts.precision) || 0.001;
    var value = (opts && opts.initial) || 0;
    var target = value;
    var velocity = 0;
    var raf = null;
    var lastTime = 0;
    var onUpdate = (opts && opts.onUpdate) || function () {};
    var onRest = (opts && opts.onRest) || null;

    function tick(now) {
      var dt = lastTime ? Math.min(0.032, (now - lastTime) / 1000) : 0.016;
      lastTime = now;
      // 两步半隐式欧拉保证高刚度数值稳定
      var steps = 2;
      var subDt = dt / steps;
      for (var i = 0; i < steps; i += 1) {
        var force = -stiffness * (value - target) - damping * velocity;
        var acc = force / mass;
        velocity += acc * subDt;
        value += velocity * subDt;
      }
      onUpdate(value, velocity);

      if (Math.abs(value - target) < precision && Math.abs(velocity) < precision) {
        value = target;
        velocity = 0;
        raf = null;
        lastTime = 0;
        onUpdate(value, 0);
        if (onRest) onRest(value);
        return;
      }
      raf = window.requestAnimationFrame(tick);
    }

    return {
      setTarget: function (next, initialVelocity) {
        target = next;
        if (typeof initialVelocity === "number") velocity = initialVelocity;
        if (REDUCED) {
          value = target;
          velocity = 0;
          onUpdate(value, 0);
          if (onRest) onRest(value);
          return;
        }
        if (!raf) {
          lastTime = 0;
          raf = window.requestAnimationFrame(tick);
        }
      },
      jump: function (next) {
        if (raf) {
          window.cancelAnimationFrame(raf);
          raf = null;
        }
        lastTime = 0;
        value = next;
        target = next;
        velocity = 0;
        onUpdate(value, 0);
      },
      getValue: function () {
        return value;
      },
      stop: function () {
        if (raf) {
          window.cancelAnimationFrame(raf);
          raf = null;
        }
        lastTime = 0;
      },
    };
  }

  /* Apple WWDC 橡皮筋阻尼与指数动量预测公式 */
  function rubberband(overshoot, dimension, constant) {
    var c = constant == null ? 0.55 : constant;
    return (overshoot * dimension * c) / (dimension + c * Math.abs(overshoot));
  }

  function projectMomentum(velocityPxPerSec, decelerationRate) {
    var d = decelerationRate == null ? 0.996 : decelerationRate;
    return (velocityPxPerSec / 1000) * (d / (1 - d));
  }

  /* =========================================================
   * 1. 3D 倾斜光影面板（Spring 阻尼回正 + 径向流光）
   * ========================================================= */
  function attachTiltCard(el) {
    if (!el || el.dataset.teTiltBound === "1" || REDUCED) return;
    el.dataset.teTiltBound = "1";
    el.classList.add("te-tilt-card");

    var glare = el.querySelector(".te-tilt-glare");
    if (!glare) {
      glare = document.createElement("span");
      glare.className = "te-tilt-glare";
      glare.setAttribute("aria-hidden", "true");
      el.appendChild(glare);
    }

    var maxTilt = Number(el.getAttribute("data-tilt-max")) || 6.5;
    var state = { rx: 0, ry: 0, scale: 1 };

    function applyTransform() {
      el.style.transform =
        "perspective(950px) rotateX(" +
        state.rx.toFixed(3) +
        "deg) rotateY(" +
        state.ry.toFixed(3) +
        "deg) scale3d(" +
        state.scale.toFixed(4) +
        "," +
        state.scale.toFixed(4) +
        ",1)";
    }

    var spX = createSpring({ stiffness: 220, damping: 20, precision: 0.01, onUpdate: function (v) { state.rx = v; applyTransform(); } });
    var spY = createSpring({ stiffness: 220, damping: 20, precision: 0.01, onUpdate: function (v) { state.ry = v; applyTransform(); } });
    var spS = createSpring({ stiffness: 260, damping: 22, initial: 1, precision: 0.0005, onUpdate: function (v) { state.scale = v; applyTransform(); } });

    el.addEventListener("pointermove", function (e) {
      var rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      var px = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      var py = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
      var nx = (px - 0.5) * 2;
      var ny = (py - 0.5) * 2;
      spX.setTarget(-ny * maxTilt);
      spY.setTarget(nx * maxTilt);
      spS.setTarget(1.015);
      el.style.setProperty("--glare-x", (px * 100).toFixed(1) + "%");
      el.style.setProperty("--glare-y", (py * 100).toFixed(1) + "%");
      glare.style.opacity = "1";
    });

    function resetTilt() {
      spX.setTarget(0);
      spY.setTarget(0);
      spS.setTarget(1);
      glare.style.opacity = "0";
    }

    el.addEventListener("pointerleave", resetTilt);
    el.addEventListener("pointercancel", resetTilt);
  }

  function scanTiltCards(root) {
    (root || document).querySelectorAll("[data-tilt-card]").forEach(attachTiltCard);
  }

  /* =========================================================
   * 8. 明显弹性微缩触觉反馈按钮（0.93 深度压缩 + 释放超调回弹）
   * ========================================================= */
  var SPRING_BTN_SELECTOR = [
    "button:not([data-no-spring])",
    ".te-spring-btn",
    ".it-btn-primary",
    ".it-btn-accent",
    ".it-btn-ghost",
    ".it-seg-btn",
    ".btn-primary",
    ".btn-secondary",
    ".btn-ghost",
    "#continueBtn",
    "#checkinBtn",
    "#completeLesson",
    "#submitQuizBtn",
    "#submitBtn",
  ].join(",");

  function attachSpringButton(btn) {
    if (!btn || btn.dataset.teSpringBtn === "1" || REDUCED) return;
    btn.dataset.teSpringBtn = "1";
    btn.classList.add("te-tactile-btn");

    var sp = createSpring({
      stiffness: 460,
      damping: 14,
      initial: 1,
      precision: 0.0005,
      onUpdate: function (v) {
        if (Math.abs(v - 1) < 0.0008 && !btn.classList.contains("is-pressing")) {
          btn.style.transform = "";
        } else {
          btn.style.transform = "scale(" + v.toFixed(4) + ")";
        }
      },
    });

    btn.addEventListener("pointerdown", function () {
      if (btn.disabled) return;
      btn.classList.add("is-pressing");
      sp.setTarget(0.93);
    });

    function release(overshoot) {
      if (!btn.classList.contains("is-pressing")) return;
      btn.classList.remove("is-pressing");
      // 明显清脆超调回弹（0.93 -> ~1.045 -> 1.0）
      sp.setTarget(1, overshoot ? 2.8 : 0);
    }

    btn.addEventListener("pointerup", function () { release(true); });
    btn.addEventListener("pointerleave", function () { release(false); });
    btn.addEventListener("pointercancel", function () { release(false); });
  }

  /* 全站点击水波涟漪扩散（全局事件委托，任何按钮/菜单/筛选芯片点哪从哪扩散） */
  var RIPPLE_TARGET_SELECTOR = [
    "button:not(:disabled)",
    ".it-btn-primary",
    ".it-btn-accent",
    ".it-btn-ghost",
    ".it-seg-btn",
    ".btn-primary",
    ".btn-secondary",
    ".btn-ghost",
    ".te-spring-btn",
    ".filter-chip",
    ".ws-sidebar nav a",
    ".admin-nav-btn",
    ".t-nav-btn",
    ".te-seg-tabs > button",
  ].join(",");

  function isLightBackground(el) {
    try {
      var bg = window.getComputedStyle(el).backgroundColor || "";
      var m = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?/);
      if (!m) return true;
      var a = m[4] === undefined ? 1 : parseFloat(m[4]);
      if (a < 0.15) return true;
      var lum = 0.299 * Number(m[1]) + 0.587 * Number(m[2]) + 0.114 * Number(m[3]);
      return lum > 145;
    } catch (e) {
      return false;
    }
  }

  function initGlobalRipples() {
    if (REDUCED || document.documentElement.dataset.teRippleInit === "1") return;
    document.documentElement.dataset.teRippleInit = "1";

    document.addEventListener("pointerdown", function (e) {
      if (e.button !== 0) return;
      var target = e.target && e.target.closest ? e.target.closest(RIPPLE_TARGET_SELECTOR) : null;
      if (!target || target.disabled) return;
      var rect = target.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      target.classList.add("te-ripple-host");
      var size = Math.max(rect.width, rect.height) * 0.95;
      var wave = document.createElement("span");
      wave.className = "te-ripple-wave" + (isLightBackground(target) ? " is-dark" : "");
      wave.style.width = size + "px";
      wave.style.height = size + "px";
      wave.style.left = (e.clientX - rect.left) + "px";
      wave.style.top = (e.clientY - rect.top) + "px";
      target.appendChild(wave);
      window.setTimeout(function () {
        wave.remove();
      }, 620);
    });
  }

  /* 通用明显数字跳动计数器（逐帧向上滚动 + 落定弹性弹跳） */
  function animateCountTo(el, target, opts) {
    if (!el) return;
    var end = Number(target);
    var suffixHtml = (opts && opts.suffixHtml) || "";
    if (!isFinite(end)) {
      el.innerHTML = String(target) + suffixHtml;
      return;
    }
    if (REDUCED || end === 0) {
      el.innerHTML = String(Math.round(end)) + suffixHtml;
      return;
    }
    var duration = (opts && opts.duration) || 680;
    var start = 0;
    function frame(now) {
      if (!start) start = now;
      var t = Math.min(1, (now - start) / duration);
      var eased = 1 - Math.pow(1 - t, 3);
      var val = Math.round(end * eased);
      el.innerHTML = String(val) + suffixHtml;
      if (t < 1) {
        window.requestAnimationFrame(frame);
      } else {
        el.innerHTML = String(Math.round(end)) + suffixHtml;
        el.classList.remove("te-num-pop");
        void el.offsetWidth;
        el.classList.add("te-num-pop");
      }
    }
    window.requestAnimationFrame(frame);
  }

  /* 动态一笔描边成功打勾 SVG HTML 生成器 */
  function checkmarkSvgHtml() {
    return (
      '<span class="te-check-wrap" aria-hidden="true">' +
      '<svg class="te-check-svg" viewBox="0 0 24 24">' +
      '<circle class="te-check-circle" cx="12" cy="12" r="11" />' +
      '<path class="te-check-path" d="M7 12.5l3.2 3.3L17.2 8.8" />' +
      "</svg></span>"
    );
  }

  /* 强力左右抖动报错（Animate.css shakeX + 红框高亮） */
  function shakeError(el) {
    if (!el) return;
    el.classList.add("te-field-invalid");
    playAnimate(el, "shakeX");
    window.setTimeout(function () {
      el.classList.remove("te-field-invalid");
    }, 1800);
  }

  function scanSpringButtons(root) {
    (root || document).querySelectorAll(SPRING_BTN_SELECTOR).forEach(attachSpringButton);
  }

  /* =========================================================
   * 7. 物理弹簧交错流（自动感知异步加载列表项）
   * ========================================================= */
  function animateStaggerChildren(container) {
    if (!container) return;
    var items = Array.prototype.slice.call(container.children).filter(function (el) {
      return el.nodeType === 1 && !el.hidden && el.dataset.teStaggered !== "1";
    });
    if (!items.length) return;

    items.forEach(function (el, idx) {
      el.dataset.teStaggered = "1";
      if (REDUCED) return;
      el.classList.add("te-stagger-item");
      el.style.animationDelay = Math.min(idx, 10) * 48 + "ms";
    });
  }

  function scanStaggerLists(root) {
    (root || document).querySelectorAll("[data-stagger-list]").forEach(function (list) {
      animateStaggerChildren(list);
      if (list.dataset.teStaggerObs === "1") return;
      list.dataset.teStaggerObs = "1";
      if ("MutationObserver" in window) {
        var obs = new MutationObserver(function () {
          animateStaggerChildren(list);
          scanTiltCards(list);
          scanSpringButtons(list);
          scanSharedCards(list);
        });
        obs.observe(list, { childList: true });
      }
    });
  }

  /* =========================================================
   * 3. 共享元素无缝展开（FLIP 连续缩放 + 背景景深）
   * ========================================================= */
  var sharedOverlay = null;
  var sharedActiveSource = null;

  function ensureSharedOverlay() {
    if (sharedOverlay) return sharedOverlay;
    sharedOverlay = document.createElement("div");
    sharedOverlay.id = "te-shared-overlay";
    sharedOverlay.className = "te-shared-overlay";
    sharedOverlay.hidden = true;
    sharedOverlay.innerHTML =
      '<div class="te-shared-backdrop" data-shared-close></div>' +
      '<div class="te-shared-stage" role="dialog" aria-modal="true" aria-label="课例快速展开">' +
      '<div class="te-shared-media-wrap"><img id="teSharedImg" alt="" /><span id="teSharedBadge" class="te-shared-badge"></span></div>' +
      '<div class="te-shared-body">' +
      '<div class="flex items-start justify-between gap-3">' +
      '<div><p id="teSharedMeta" class="text-[12px] font-medium text-accent"></p><h2 id="teSharedTitle" class="mt-1 text-[20px] font-bold text-primary"></h2></div>' +
      '<button type="button" data-shared-close aria-label="收起详情" class="rounded-lg p-1.5 text-outline hover:bg-surface-container-low hover:text-primary"><span class="material-symbols-outlined notranslate text-[20px]" translate="no">close</span></button>' +
      "</div>" +
      '<p id="teSharedDesc" class="mt-3 text-[13.5px] leading-relaxed text-on-surface-variant"></p>' +
      '<div class="mt-5 flex flex-wrap items-center justify-end gap-2.5 border-t border-surface-container pt-4">' +
      '<button type="button" data-shared-close class="te-spring-btn rounded-xl border border-outline-variant px-4 py-2 text-[13px] text-on-surface-variant hover:bg-surface-container-low">返回列表</button>' +
      '<a id="teSharedEnterLink" href="#" class="te-spring-btn inline-flex items-center gap-1.5 rounded-xl bg-primary px-5 py-2 text-[13px] font-semibold text-white shadow-card hover:bg-primary/90">立即进入学习 <span class="material-symbols-outlined notranslate text-[16px]" translate="no">arrow_forward</span></a>' +
      "</div></div></div>";
    document.body.appendChild(sharedOverlay);
    sharedOverlay.querySelectorAll("[data-shared-close]").forEach(function (el) {
      el.addEventListener("click", closeSharedExpand);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && sharedOverlay && !sharedOverlay.hidden) {
        closeSharedExpand();
      }
    });
    scanSpringButtons(sharedOverlay);
    return sharedOverlay;
  }

  function closeSharedExpand() {
    if (!sharedOverlay || sharedOverlay.hidden) return;
    var stage = sharedOverlay.querySelector(".te-shared-stage");
    var main = document.getElementById("main-content");
    if (main) main.classList.remove("te-bg-receded");

    if (!REDUCED && sharedActiveSource && document.body.contains(sharedActiveSource)) {
      var srcRect = sharedActiveSource.getBoundingClientRect();
      var curRect = stage.getBoundingClientRect();
      var dx = srcRect.left + srcRect.width / 2 - (curRect.left + curRect.width / 2);
      var dy = srcRect.top + srcRect.height / 2 - (curRect.top + curRect.height / 2);
      var sx = Math.max(0.25, srcRect.width / curRect.width);
      var sy = Math.max(0.25, srcRect.height / curRect.height);
      sharedOverlay.classList.remove("is-open");
      stage.style.transition = "transform 280ms cubic-bezier(0.32, 0.72, 0, 1), opacity 220ms ease";
      stage.style.transform =
        "translate(" + dx.toFixed(1) + "px," + dy.toFixed(1) + "px) scale(" + sx.toFixed(3) + "," + sy.toFixed(3) + ")";
      stage.style.opacity = "0";
      window.setTimeout(function () {
        sharedOverlay.hidden = true;
        stage.style.transition = "";
        stage.style.transform = "";
        stage.style.opacity = "";
        sharedActiveSource = null;
      }, 270);
      return;
    }

    sharedOverlay.classList.remove("is-open");
    sharedOverlay.hidden = true;
    sharedActiveSource = null;
  }

  function openSharedExpand(cardEl, meta) {
    var ov = ensureSharedOverlay();
    var stage = ov.querySelector(".te-shared-stage");
    sharedActiveSource = cardEl;

    var img = ov.querySelector("#teSharedImg");
    var imgSrc = meta.poster || (cardEl.querySelector("img") && cardEl.querySelector("img").src) || "";
    img.src = imgSrc;
    ov.querySelector("#teSharedBadge").textContent = meta.badge || "真实课例";
    ov.querySelector("#teSharedMeta").textContent = meta.meta || "体系课程 · 真实教学视频";
    ov.querySelector("#teSharedTitle").textContent = meta.title || "";
    ov.querySelector("#teSharedDesc").textContent = meta.desc || "点击下方按钮进入沉浸式学习工作台，自动同步学习进度与打卡时长。";
    ov.querySelector("#teSharedEnterLink").href = meta.href || cardEl.getAttribute("href") || "course-learn.html";

    var main = document.getElementById("main-content");
    if (main) main.classList.add("te-bg-receded");

    var firstRect = cardEl.getBoundingClientRect();
    ov.hidden = false;
    stage.style.transition = "none";
    stage.style.transform = "";
    stage.style.opacity = "1";
    var lastRect = stage.getBoundingClientRect();

    if (!REDUCED && firstRect.width > 0 && lastRect.width > 0) {
      var dx = firstRect.left + firstRect.width / 2 - (lastRect.left + lastRect.width / 2);
      var dy = firstRect.top + firstRect.height / 2 - (lastRect.top + lastRect.height / 2);
      var sx = firstRect.width / lastRect.width;
      var sy = firstRect.height / lastRect.height;
      stage.style.transform =
        "translate(" + dx.toFixed(1) + "px," + dy.toFixed(1) + "px) scale(" + sx.toFixed(3) + "," + sy.toFixed(3) + ")";
      stage.style.borderRadius = "16px";
      void stage.offsetWidth;
      ov.classList.add("is-open");
      stage.style.transition =
        "transform 340ms cubic-bezier(0.22, 1, 0.36, 1), border-radius 340ms cubic-bezier(0.22, 1, 0.36, 1)";
      stage.style.transform = "translate(0, 0) scale(1, 1)";
      stage.style.borderRadius = "22px";
    } else {
      ov.classList.add("is-open");
    }
  }

  function scanSharedCards(root) {
    (root || document).querySelectorAll("[data-shared-card]").forEach(function (card) {
      if (card.dataset.teSharedBound === "1") return;
      card.dataset.teSharedBound = "1";

      // 卡片上注入「快速展开预览」共享元素按钮
      var quickBtn = card.querySelector("[data-shared-trigger]");
      if (quickBtn) {
        quickBtn.addEventListener("click", function (e) {
          e.preventDefault();
          e.stopPropagation();
          openSharedExpand(card, {
            title: card.getAttribute("data-shared-title") || "",
            desc: card.getAttribute("data-shared-desc") || "",
            meta: card.getAttribute("data-shared-meta") || "",
            badge: card.getAttribute("data-shared-badge") || "",
            href: card.getAttribute("href") || "",
          });
        });
      }

      // 点击卡片直跳详情页时也触发短暂的共享元素连续展开动画
      card.addEventListener("click", function (e) {
        if (REDUCED || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        var href = card.getAttribute("href");
        if (!href || href.charAt(0) === "#") return;
        e.preventDefault();
        var rect = card.getBoundingClientRect();
        var clone = card.cloneNode(true);
        clone.className = "te-shared-fly-clone";
        clone.style.left = rect.left + "px";
        clone.style.top = rect.top + "px";
        clone.style.width = rect.width + "px";
        clone.style.height = rect.height + "px";
        document.body.appendChild(clone);
        var main = document.getElementById("main-content");
        if (main) main.classList.add("te-bg-receded");
        void clone.offsetWidth;
        var targetW = Math.min(window.innerWidth * 0.86, 980);
        var targetH = Math.min(window.innerHeight * 0.78, 620);
        var tx = (window.innerWidth - targetW) / 2 - rect.left;
        var ty = (window.innerHeight - targetH) / 2 - rect.top;
        clone.style.transform =
          "translate(" + tx.toFixed(1) + "px," + ty.toFixed(1) + "px) scale(" +
          (targetW / rect.width).toFixed(3) + "," + (targetH / rect.height).toFixed(3) + ")";
        clone.style.opacity = "0.18";
        window.setTimeout(function () {
          window.location.href = href;
        }, 230);
      });
    });
  }

  /* =========================================================
   * 4. 滚动码表（Rolling Odometer）+ 磁吸游标折线图
   * ========================================================= */
  function createOdometer(el, initialValue, opts) {
    if (!el) return null;
    var suffix = (opts && opts.suffix) || "";
    var currentStr = "";

    function renderValue(num) {
      var str = String(Math.round(Number(num) || 0));
      if (str === currentStr) return;
      currentStr = str;

      if (REDUCED) {
        el.textContent = str + suffix;
        return;
      }

      var digits = str.split("");
      var existingCols = el.querySelectorAll(".te-odo-col");
      if (existingCols.length !== digits.length) {
        el.innerHTML =
          '<span class="te-odo-wrap">' +
          digits
            .map(function () {
              return (
                '<span class="te-odo-col"><span class="te-odo-track">' +
                "0123456789".split("").map(function (d) { return "<span>" + d + "</span>"; }).join("") +
                "</span></span>"
              );
            })
            .join("") +
          (suffix ? '<span class="te-odo-suffix">' + suffix + "</span>" : "") +
          "</span>";
      }

      var tracks = el.querySelectorAll(".te-odo-track");
      digits.forEach(function (ch, i) {
        var d = parseInt(ch, 10);
        if (!isNaN(d) && tracks[i]) {
          tracks[i].style.transform = "translateY(" + (-d * 10) + "%)";
        }
      });
    }

    renderValue(initialValue);
    return { set: renderValue };
  }

  function mountMagneticChart(container, points) {
    if (!container || !Array.isArray(points) || points.length < 2) return;
    var W = 640;
    var H = 200;
    var padX = 28;
    var padY = 24;
    var minV = Math.min.apply(null, points.map(function (p) { return p.value; }).concat([40]));
    var maxV = Math.max.apply(null, points.map(function (p) { return p.value; }).concat([100]));
    var spanV = Math.max(10, maxV - minV);

    var coords = points.map(function (p, i) {
      var x = padX + (i / (points.length - 1)) * (W - padX * 2);
      var y = H - padY - ((p.value - minV) / spanV) * (H - padY * 2);
      return { x: x, y: y, data: p, index: i };
    });

    // 生成平滑 Catmull-Rom 样式二次贝塞尔曲线路径
    var lineD = "M " + coords[0].x.toFixed(1) + " " + coords[0].y.toFixed(1);
    for (var i = 0; i < coords.length - 1; i += 1) {
      var c0 = coords[i];
      var c1 = coords[i + 1];
      var mx = ((c0.x + c1.x) / 2).toFixed(1);
      lineD += " Q " + c0.x.toFixed(1) + " " + c0.y.toFixed(1) + ", " + mx + " " + ((c0.y + c1.y) / 2).toFixed(1);
      if (i === coords.length - 2) {
        lineD += " T " + c1.x.toFixed(1) + " " + c1.y.toFixed(1);
      }
    }
    var areaD =
      lineD +
      " L " + coords[coords.length - 1].x.toFixed(1) + " " + (H - padY) +
      " L " + coords[0].x.toFixed(1) + " " + (H - padY) + " Z";

    var lastPt = coords[coords.length - 1];
    container.innerHTML =
      '<div class="flex flex-wrap items-end justify-between gap-3 pb-3">' +
      '<div>' +
      '<div class="flex items-baseline gap-2">' +
      '<div class="te-mag-score text-[34px] font-bold leading-none text-primary"></div>' +
      '<span class="te-mag-delta rounded-full bg-tertiary-fixed/80 px-2 py-0.5 text-[11px] font-semibold text-tertiary"></span>' +
      "</div>" +
      '<p class="te-mag-meta mt-1.5 text-[12px] text-on-surface-variant"></p>' +
      "</div>" +
      '<span class="rounded-full bg-surface-container-low px-2.5 py-1 text-[11px] text-outline">左右滑动或悬停磁吸浏览各次训练</span>' +
      "</div>" +
      '<div class="te-mag-svg-wrap relative select-none touch-none">' +
      '<svg viewBox="0 0 ' + W + " " + H + '" class="h-[185px] w-full overflow-visible" role="img" aria-label="近期教学能力成长折线图">' +
      "<defs>" +
      '<linearGradient id="teMagAreaGrad" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#1F3D4F" stop-opacity="0.22" />' +
      '<stop offset="100%" stop-color="#1F3D4F" stop-opacity="0.01" />' +
      "</linearGradient></defs>" +
      '<line x1="' + padX + '" y1="' + (H - padY) + '" x2="' + (W - padX) + '" y2="' + (H - padY) + '" stroke="#E2E8ED" stroke-width="1" />' +
      '<line x1="' + padX + '" y1="' + (H / 2) + '" x2="' + (W - padX) + '" y2="' + (H / 2) + '" stroke="#EDF1F4" stroke-dasharray="4 4" stroke-width="1" />' +
      '<path d="' + areaD + '" fill="url(#teMagAreaGrad)" />' +
      '<path d="' + lineD + '" fill="none" stroke="#1F3D4F" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />' +
      '<line class="te-mag-cursor" x1="' + lastPt.x + '" y1="' + padY + '" x2="' + lastPt.x + '" y2="' + (H - padY) + '" stroke="#B26B3F" stroke-width="1.5" stroke-dasharray="3 3" />' +
      coords
        .map(function (c) {
          return (
            '<circle class="te-mag-node" data-idx="' + c.index + '" cx="' + c.x.toFixed(1) + '" cy="' + c.y.toFixed(1) + '" r="4" fill="#FFFFFF" stroke="#1F3D4F" stroke-width="2" />' +
            '<text x="' + c.x.toFixed(1) + '" y="' + (H - 4) + '" text-anchor="middle" fill="#6F8290" font-size="10.5">' + c.data.label + "</text>"
          );
        })
        .join("") +
      '<circle class="te-mag-halo" cx="' + lastPt.x + '" cy="' + lastPt.y + '" r="11" fill="#B26B3F" fill-opacity="0.18" />' +
      '<circle class="te-mag-dot" cx="' + lastPt.x + '" cy="' + lastPt.y + '" r="5.5" fill="#B26B3F" stroke="#FFFFFF" stroke-width="2.2" />' +
      "</svg></div>";

    var scoreEl = container.querySelector(".te-mag-score");
    var deltaEl = container.querySelector(".te-mag-delta");
    var metaEl = container.querySelector(".te-mag-meta");
    var cursorLine = container.querySelector(".te-mag-cursor");
    var dot = container.querySelector(".te-mag-dot");
    var halo = container.querySelector(".te-mag-halo");
    var svgWrap = container.querySelector(".te-mag-svg-wrap");

    var odo = createOdometer(scoreEl, lastPt.data.value, { suffix: " 分" });
    var activeIdx = lastPt.index;
    var curX = lastPt.x;
    var curY = lastPt.y;

    var spCursorX = createSpring({
      stiffness: 340,
      damping: 26,
      initial: lastPt.x,
      precision: 0.05,
      onUpdate: function (v) {
        curX = v;
        cursorLine.setAttribute("x1", v.toFixed(1));
        cursorLine.setAttribute("x2", v.toFixed(1));
        dot.setAttribute("cx", v.toFixed(1));
        halo.setAttribute("cx", v.toFixed(1));
      },
    });

    var spCursorY = createSpring({
      stiffness: 340,
      damping: 26,
      initial: lastPt.y,
      precision: 0.05,
      onUpdate: function (v) {
        curY = v;
        dot.setAttribute("cy", v.toFixed(1));
        halo.setAttribute("cy", v.toFixed(1));
      },
    });

    function selectPoint(idx) {
      var pt = coords[idx];
      if (!pt) return;
      activeIdx = idx;
      spCursorX.setTarget(pt.x);
      spCursorY.setTarget(pt.y);
      if (odo) odo.set(pt.data.value);
      var prev = coords[Math.max(0, idx - 1)];
      var diff = pt.data.value - prev.data.value;
      deltaEl.textContent = idx === 0 ? "基准起点" : (diff >= 0 ? "+" + diff : String(diff)) + " 分较上次";
      deltaEl.className =
        "te-mag-delta rounded-full px-2 py-0.5 text-[11px] font-semibold " +
        (diff >= 0 ? "bg-tertiary-fixed/80 text-tertiary" : "bg-accent/15 text-accent");
      metaEl.textContent = pt.data.date + " · " + pt.data.note;
    }

    selectPoint(activeIdx);

    function handlePointer(clientX) {
      var rect = svgWrap.getBoundingClientRect();
      if (!rect.width) return;
      var svgX = ((clientX - rect.left) / rect.width) * W;
      var best = 0;
      var bestDist = Infinity;
      for (var j = 0; j < coords.length; j += 1) {
        var dist = Math.abs(coords[j].x - svgX);
        if (dist < bestDist) {
          bestDist = dist;
          best = j;
        }
      }
      if (best !== activeIdx) selectPoint(best);
    }

    svgWrap.addEventListener("pointermove", function (e) { handlePointer(e.clientX); });
    svgWrap.addEventListener("pointerdown", function (e) {
      svgWrap.setPointerCapture && svgWrap.setPointerCapture(e.pointerId);
      handlePointer(e.clientX);
    });
  }

  /* =========================================================
   * 5. 阻尼弹性底部抽屉（Apple 橡皮筋 + 速度预测三锚点吸附）
   * ========================================================= */
  var sheetRoot = null;
  var sheetController = null;

  function initBottomSheet() {
    if (sheetRoot || !document.body.classList.contains("workspace")) return null;
    sheetRoot = document.createElement("div");
    sheetRoot.id = "te-bottom-sheet";
    sheetRoot.className = "te-sheet-root";
    sheetRoot.hidden = true;
    sheetRoot.innerHTML =
      '<div class="te-sheet-scrim" data-sheet-close></div>' +
      '<section class="te-sheet-panel" role="dialog" aria-modal="true" aria-label="今日实训速览抽屉">' +
      '<div class="te-sheet-handle-zone" id="teSheetHandle" title="上下拖动可切换半屏、全屏或关闭">' +
      '<span class="te-sheet-grabber"></span>' +
      '<div class="mt-2 flex w-full items-center justify-between px-6">' +
      '<div><h3 class="text-[16px] font-bold text-primary">今日实训全景速览</h3><p class="text-[11px] text-outline">按住顶部把手上下拖动，松手自动按速度弹性吸附</p></div>' +
      '<div class="flex items-center gap-1.5">' +
      '<button type="button" data-sheet-snap="half" class="rounded-lg border border-outline-variant px-2.5 py-1 text-[11px] text-on-surface-variant hover:bg-surface-container-low">半屏</button>' +
      '<button type="button" data-sheet-snap="full" class="rounded-lg border border-outline-variant px-2.5 py-1 text-[11px] text-on-surface-variant hover:bg-surface-container-low">全展</button>' +
      '<button type="button" data-sheet-close aria-label="关闭抽屉" class="rounded-lg p-1 text-outline hover:bg-surface-container-low hover:text-primary"><span class="material-symbols-outlined notranslate text-[19px]" translate="no">close</span></button>' +
      "</div></div></div>" +
      '<div id="teSheetBody" class="te-sheet-body px-6 pb-8 pt-3"></div>' +
      "</section>";
    document.body.appendChild(sheetRoot);

    var panel = sheetRoot.querySelector(".te-sheet-panel");
    var scrim = sheetRoot.querySelector(".te-sheet-scrim");
    var handle = sheetRoot.querySelector("#teSheetHandle");
    var main = document.getElementById("main-content");
    var bodyHost = sheetRoot.querySelector("#teSheetBody");

    function getSnaps() {
      var vh = window.innerHeight || 820;
      return {
        full: Math.round(vh * 0.12),
        half: Math.round(vh * 0.46),
        closed: vh + 24,
      };
    }

    var currentY = (window.innerHeight || 820) + 24;
    var dragging = false;
    var startPointerY = 0;
    var startSheetY = 0;
    var history = [];

    function renderY(y) {
      currentY = y;
      var snaps = getSnaps();
      panel.style.transform = "translate3d(0," + y.toFixed(1) + "px,0)";
      var progress = Math.max(0, Math.min(1, 1 - (y - snaps.full) / (snaps.closed - snaps.full)));
      scrim.style.opacity = (progress * 0.45).toFixed(3);
      if (main && !REDUCED) {
        var bgScale = 1 - progress * 0.032;
        main.style.transform = progress > 0.01 ? "scale(" + bgScale.toFixed(4) + ")" : "";
        main.style.borderRadius = progress > 0.01 ? (progress * 14).toFixed(1) + "px" : "";
      }
    }

    var spY = createSpring({
      stiffness: 290,
      damping: 26,
      initial: currentY,
      precision: 0.4,
      onUpdate: renderY,
      onRest: function (val) {
        var snaps = getSnaps();
        if (val >= snaps.closed - 10) {
          sheetRoot.hidden = true;
          if (main) {
            main.style.transform = "";
            main.style.borderRadius = "";
          }
        }
      },
    });

    function snapTo(key, velocity) {
      var snaps = getSnaps();
      var target = snaps[key] != null ? snaps[key] : snaps.half;
      spY.setTarget(target, velocity || 0);
    }

    function loadSheetContent() {
      bodyHost.innerHTML = '<div class="py-8 text-center text-[13px] text-outline">正在同步你的最新实训状态…</div>';
      if (!window.TE_API || !window.TE_AUTH || !window.TE_AUTH.getToken()) {
        bodyHost.innerHTML = '<div class="py-8 text-center text-[13px] text-outline">登录后可在此快速查看全部学习进度与快捷入口。</div>';
        return;
      }
      window.TE_API.get("/api/home")
        .then(function (data) {
          var ck = (data && data.checkin) || {};
          var cont = data && data.continueLearning;
          bodyHost.innerHTML =
            '<div class="grid grid-cols-1 gap-4 md:grid-cols-3">' +
            '<div class="rounded-2xl bg-[#F8F9FB] p-5">' +
            '<div class="text-[12px] text-outline">今日打卡状态</div>' +
            '<div class="mt-1.5 text-[20px] font-bold text-primary">' + (ck.checkedIn ? "已完成打卡 ✓" : ck.eligible ? "已满足打卡资格" : "今日备考中") + "</div>" +
            '<p class="mt-1 text-[12px] text-on-surface-variant">当前连续打卡 <b class="text-accent">' + (ck.streak || 0) + " 天</b></p></div>" +
            '<div class="rounded-2xl bg-[#F8F9FB] p-5 md:col-span-2">' +
            '<div class="text-[12px] text-outline">上次学习微课</div>' +
            '<div class="mt-1.5 text-[16px] font-bold text-primary">' + (cont ? cont.courseTitle + " · " + cont.title : "开始你的第一节信息技术考点微课") + "</div>" +
            '<div class="mt-3.5 flex flex-wrap gap-2">' +
            '<a href="' + (cont ? "course-learn.html?course=" + cont.courseId + "&lesson=" + cont.lessonId : "courses.html") + '" class="it-btn-primary px-4 py-1.5 text-[12px]">继续看课 →</a>' +
            '<a href="quiz.html" class="it-btn-ghost px-4 py-1.5 text-[12px]">科三真题刷题</a>' +
            '<a href="lesson-review.html" class="it-btn-ghost px-4 py-1.5 text-[12px]">AI 评教案</a>' +
            '<a href="speaking.html" class="it-btn-ghost px-4 py-1.5 text-[12px]">模拟试讲</a>' +
            "</div></div></div>";
          scanSpringButtons(bodyHost);
        })
        .catch(function () {
          bodyHost.innerHTML = '<div class="py-6 text-center text-[13px] text-outline">请从左侧菜单选择实训模块继续学习。</div>';
        });
    }

    handle.addEventListener("pointerdown", function (e) {
      if (e.target.closest("button")) return;
      dragging = true;
      spY.stop();
      startPointerY = e.clientY;
      startSheetY = currentY;
      history = [{ y: e.clientY, t: performance.now() }];
      handle.setPointerCapture && handle.setPointerCapture(e.pointerId);
    });

    handle.addEventListener("pointermove", function (e) {
      if (!dragging) return;
      var snaps = getSnaps();
      var rawY = startSheetY + (e.clientY - startPointerY);
      var displayY = rawY;
      // 向上超出全展锚点时施加 Apple 橡皮筋阻尼阻力
      if (rawY < snaps.full) {
        displayY = snaps.full - rubberband(snaps.full - rawY, 260, 0.52);
      }
      renderY(displayY);
      var now = performance.now();
      history.push({ y: e.clientY, t: now });
      while (history.length > 6 && now - history[0].t > 100) history.shift();
    });

    function finishDrag() {
      if (!dragging) return;
      dragging = false;
      var velocity = 0;
      if (history.length >= 2) {
        var first = history[0];
        var last = history[history.length - 1];
        var dt = Math.max(16, last.t - first.t) / 1000;
        velocity = (last.y - first.y) / dt;
      }
      var snaps = getSnaps();
      var projected = currentY + projectMomentum(velocity, 0.995);
      var candidates = [
        { k: "full", y: snaps.full },
        { k: "half", y: snaps.half },
        { k: "closed", y: snaps.closed },
      ];
      candidates.sort(function (a, b) {
        return Math.abs(a.y - projected) - Math.abs(b.y - projected);
      });
      snapTo(candidates[0].k, velocity);
    }

    handle.addEventListener("pointerup", finishDrag);
    handle.addEventListener("pointercancel", finishDrag);

    sheetRoot.querySelectorAll("[data-sheet-close]").forEach(function (el) {
      el.addEventListener("click", function () { snapTo("closed"); });
    });
    sheetRoot.querySelectorAll("[data-sheet-snap]").forEach(function (el) {
      el.addEventListener("click", function () { snapTo(el.getAttribute("data-sheet-snap")); });
    });

    sheetController = {
      open: function (anchor) {
        var snaps = getSnaps();
        sheetRoot.hidden = false;
        spY.jump(snaps.closed);
        loadSheetContent();
        window.requestAnimationFrame(function () {
          snapTo(anchor || "half");
        });
      },
      close: function () { snapTo("closed"); },
    };
    return sheetController;
  }

  /* =========================================================
   * 2. 流体胶囊形变按钮（右下角「实训快轨」胶囊 ⇄ 面板形变）
   * ========================================================= */
  function initMorphPill() {
    if (!document.body.classList.contains("workspace")) return;
    if (document.body.getAttribute("data-page") === "login") return;
    if (document.getElementById("teMorphDock")) return;

    var dock = document.createElement("div");
    dock.id = "teMorphDock";
    dock.className = "te-morph-dock";
    dock.innerHTML =
      '<div id="teMorphShell" class="te-morph-shell" data-expanded="false">' +
      '<button type="button" id="teMorphTrigger" class="te-morph-trigger" aria-expanded="false" aria-label="展开备考快捷面板">' +
      '<span class="te-morph-pulse"></span>' +
      '<span class="text-[12.5px] font-semibold tracking-wide">备考快轨</span>' +
      '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="18 15 12 9 6 15"/></svg>' +
      "</button>" +
      '<div id="teMorphPanel" class="te-morph-panel" hidden>' +
      '<div class="flex items-center justify-between border-b border-white/12 pb-3">' +
      '<div><div class="text-[13.5px] font-bold text-white">信师通 · 备考快轨</div><div class="text-[11px] text-white/60">一键跳转核心模块或拉起速览抽屉</div></div>' +
      '<button type="button" id="teMorphClose" aria-label="收起胶囊" class="rounded-lg p-1 text-white/70 hover:bg-white/10 hover:text-white"><span class="material-symbols-outlined notranslate text-[18px]" translate="no">close</span></button>' +
      "</div>" +
      '<div class="mt-3 grid grid-cols-2 gap-2 text-[12px]">' +
      '<a href="courses.html" class="te-morph-tile">考点微课</a>' +
      '<a href="quiz.html" class="te-morph-tile">真题刷题</a>' +
      '<a href="lesson-review.html" class="te-morph-tile">AI 评教案</a>' +
      '<a href="speaking.html" class="te-morph-tile">模拟试讲</a>' +
      "</div>" +
      '<button type="button" id="teMorphOpenSheet" class="te-spring-btn mt-3 flex w-full items-center justify-center gap-1.5 rounded-full bg-[#2563EB] py-2 text-[12.5px] font-semibold text-white hover:bg-[#1D4ED8]">拉起底部弹性速览抽屉</button>' +
      "</div></div>";
    document.body.appendChild(dock);

    var shell = dock.querySelector("#teMorphShell");
    var trigger = dock.querySelector("#teMorphTrigger");
    var panel = dock.querySelector("#teMorphPanel");
    var closeBtn = dock.querySelector("#teMorphClose");
    var openSheetBtn = dock.querySelector("#teMorphOpenSheet");

    function setExpanded(next) {
      var prev = shell.getAttribute("data-expanded") === "true";
      if (prev === next) return;

      var first = shell.getBoundingClientRect();
      shell.setAttribute("data-expanded", String(next));
      trigger.setAttribute("aria-expanded", String(next));
      trigger.hidden = next;
      panel.hidden = !next;

      if (!REDUCED) {
        var last = shell.getBoundingClientRect();
        var sx = first.width / Math.max(1, last.width);
        var sy = first.height / Math.max(1, last.height);
        shell.style.transition = "none";
        shell.style.transformOrigin = "bottom right";
        shell.style.transform = "scale(" + sx.toFixed(4) + "," + sy.toFixed(4) + ")";
        void shell.offsetWidth;
        shell.style.transition =
          "transform 340ms cubic-bezier(0.32, 0.72, 0, 1), border-radius 340ms cubic-bezier(0.32, 0.72, 0, 1), box-shadow 300ms ease";
        shell.style.transform = "scale(1, 1)";
      }
    }

    trigger.addEventListener("click", function () { setExpanded(true); });
    closeBtn.addEventListener("click", function () { setExpanded(false); });
    openSheetBtn.addEventListener("click", function () {
      setExpanded(false);
      var ctrl = sheetController || initBottomSheet();
      if (ctrl) ctrl.open("half");
    });

    document.addEventListener("click", function (e) {
      if (shell.getAttribute("data-expanded") === "true" && !dock.contains(e.target)) {
        setExpanded(false);
      }
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && shell.getAttribute("data-expanded") === "true") {
        setExpanded(false);
      }
    });
    scanSpringButtons(dock);
  }

  /* ---------------- Animate.css 通用调用与全站跨页平滑切换 ---------------- */
  function playAnimate(el, animName) {
    if (!el || REDUCED) return;
    var cls = "animate__" + animName;
    el.classList.remove("animate__animated", cls);
    void el.offsetWidth;
    el.classList.add("animate__animated", cls);
    el.addEventListener(
      "animationend",
      function handler() {
        el.classList.remove("animate__animated", cls);
        el.removeEventListener("animationend", handler);
      },
      { once: true },
    );
  }

  function initPageTransitions() {
    if (REDUCED) return;
    window.addEventListener("pagereveal", function (e) {
      if (e && e.viewTransition) {
        if (e.viewTransition.ready) e.viewTransition.ready.catch(function () {});
        if (e.viewTransition.finished) e.viewTransition.finished.catch(function () {});
      }
    });
    var main = document.getElementById("main-content");
    if (main) {
      playAnimate(main, "fadeIn");
      var heroTitle = main.querySelector("h1");
      if (heroTitle) {
        playAnimate(heroTitle, "fadeInUp");
      }
    }

    document.addEventListener("click", function (e) {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      var a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
      if (!a || a.hasAttribute("data-shared-card") || a.hasAttribute("download")) return;
      if (a.target && a.target !== "_self") return;
      var href = a.getAttribute("href") || "";
      if (!href || href.charAt(0) === "#" || /^javascript:|^mailto:|^tel:/i.test(href)) return;
      // 仅拦截站内页面跳转，执行柔和离场后再导航
      try {
        var nextUrl = new URL(a.href, window.location.href);
        if (nextUrl.origin !== window.location.origin) return;
        if (nextUrl.pathname === window.location.pathname && nextUrl.search === window.location.search) return;
      } catch (err) {
        return;
      }
      e.preventDefault();
      var m = document.getElementById("main-content");
      if (m) m.classList.add("te-page-leaving");
      window.setTimeout(function () {
        window.location.href = a.href;
      }, 120);
    });
  }

  function watchDynamicControls() {
    if (REDUCED || !("MutationObserver" in window)) return;
    var host = document.getElementById("main-content") || document.body;
    if (!host || host.dataset.teDynWatch === "1") return;
    host.dataset.teDynWatch = "1";
    var timer = null;
    var obs = new MutationObserver(function () {
      if (timer) return;
      timer = window.setTimeout(function () {
        timer = null;
        scanSpringButtons(host);
        scanTiltCards(host);
      }, 60);
    });
    obs.observe(host, { childList: true, subtree: true });
  }

  /* ---------------- 自动启动与全局 API 暴露 ---------------- */
  function bootAll() {
    initPageTransitions();
    initGlobalRipples();
    scanTiltCards(document);
    scanSpringButtons(document);
    scanStaggerLists(document);
    scanSharedCards(document);
    watchDynamicControls();
    initBottomSheet();
    initMorphPill();
  }

  window.TE_FLUID = {
    createSpring: createSpring,
    createOdometer: createOdometer,
    mountMagneticChart: mountMagneticChart,
    playAnimate: playAnimate,
    animateCountTo: animateCountTo,
    checkmarkSvgHtml: checkmarkSvgHtml,
    shakeError: shakeError,
    attachTiltCard: attachTiltCard,
    scanTiltCards: scanTiltCards,
    scanSpringButtons: scanSpringButtons,
    scanStaggerLists: scanStaggerLists,
    scanSharedCards: scanSharedCards,
    openSharedExpand: openSharedExpand,
    openBottomSheet: function (anchor) {
      var ctrl = sheetController || initBottomSheet();
      if (ctrl) ctrl.open(anchor || "half");
    },
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootAll);
  } else {
    bootAll();
  }
})(window, document);
