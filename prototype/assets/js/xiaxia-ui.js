/* =========================================================
 * 信师通（InfoTeach）· XiaXia Motion UI 融合组件引擎 v3.0
 * 灵感与交互机制提取自 xiaxia-motion-library（MIT）：
 *   - 01-rm11-04 磁吸按钮 / 03-rm17-01 悬浮分层 / 16-geo-counter 字轮计数
 *   - 05-rm24-04 长按蓄力打卡 / 05-rm24-01 周历滑选
 *   - 23-card-pricing 钴蓝液态玻璃定价卡（指针折射 + 双槽滚轮变价）
 *   - 23-card-swap 堆叠换卡（C² 弧线绕栈尾）
 *   - 04-rm23-01 & 04-rm23-04 旋转刻度拨盘与悬浮专注模式
 *   - 18-mono-loader 三段加载与完成勾 / 07-rm09-04 前后对比滑杆
 *   - 21-diffuse-pass 全息电子通行证 / 18-mono-chart 七日趋势描线与查数
 *   - 18-mono-search 命令搜索面板 / 08-rm16-01 流体通知岛
 * ========================================================= */
(function (window, document) {
  "use strict";

  var REDUCED =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var FINE_POINTER =
    window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  function clamp(v, a, b) {
    return v < a ? a : v > b ? b : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /* ---------------------------------------------------------
   * 1. 磁吸按钮（01-rm11-04）
   * --------------------------------------------------------- */
  function attachMagnetic(el) {
    if (!el || el.dataset.xxMag === "1" || REDUCED || !FINE_POINTER) return;
    el.dataset.xxMag = "1";
    el.classList.add("xx-magnetic");
    var strength = Number(el.getAttribute("data-magnetic-strength")) || 0.24;

    el.addEventListener("pointermove", function (e) {
      var rect = el.getBoundingClientRect();
      var dx = e.clientX - (rect.left + rect.width / 2);
      var dy = e.clientY - (rect.top + rect.height / 2);
      var tx = clamp(dx * strength, -10, 10);
      var ty = clamp(dy * strength, -8, 8);
      el.style.transform = "translate3d(" + tx.toFixed(1) + "px," + ty.toFixed(1) + "px,0)";
    });

    el.addEventListener("pointerleave", function () {
      el.style.transform = "translate3d(0,0,0)";
    });
  }

  function scanMagnetic(root) {
    var scope = root || document;
    scope.querySelectorAll("[data-magnetic]").forEach(attachMagnetic);
  }

  /* ---------------------------------------------------------
   * 2. 悬浮分层卡片（03-rm17-01）+ 玻璃高光折射
   * --------------------------------------------------------- */
  function attachFloatLayer(card) {
    if (!card || card.dataset.xxFloat === "1" || REDUCED || !FINE_POINTER) return;
    card.dataset.xxFloat = "1";
    card.classList.add("xx-float-card");

    var glare = card.querySelector(".xx-float-glare");
    if (!glare) {
      glare = document.createElement("span");
      glare.className = "xx-float-glare";
      glare.setAttribute("aria-hidden", "true");
      card.appendChild(glare);
    }

    var layers = card.querySelectorAll("[data-layer-depth]");
    card.addEventListener("pointermove", function (e) {
      var rect = card.getBoundingClientRect();
      var nx = clamp((e.clientX - rect.left) / rect.width, 0, 1);
      var ny = clamp((e.clientY - rect.top) / rect.height, 0, 1);
      var rx = (0.5 - ny) * 6.5;
      var ry = (nx - 0.5) * 7.5;
      card.style.setProperty("--xx-gx", (nx * 100).toFixed(1) + "%");
      card.style.setProperty("--xx-gy", (ny * 100).toFixed(1) + "%");
      card.style.transform =
        "perspective(960px) translate3d(0,-4px,0) rotateX(" +
        rx.toFixed(2) +
        "deg) rotateY(" +
        ry.toFixed(2) +
        "deg)";
      glare.style.opacity = "1";

      layers.forEach(function (layer) {
        var depth = Number(layer.getAttribute("data-layer-depth")) || 1;
        var lx = (nx - 0.5) * 8 * depth;
        var ly = (ny - 0.5) * 6 * depth;
        layer.style.transform =
          "translate3d(" + lx.toFixed(1) + "px," + ly.toFixed(1) + "px," + depth * 10 + "px)";
      });
    });

    card.addEventListener("pointerleave", function () {
      card.style.transform = "";
      glare.style.opacity = "0";
      layers.forEach(function (layer) {
        layer.style.transform = "";
      });
    });
  }

  function scanFloatLayers(root) {
    var scope = root || document;
    scope.querySelectorAll("[data-float-layer]").forEach(attachFloatLayer);
  }

  /* ---------------------------------------------------------
   * 3. 物理滑块分段切换器（17-ice-tabs / 18-mono-tabs）
   * --------------------------------------------------------- */
  function syncSegSlider(seg, animateStretch) {
    if (!seg) return;
    var thumb = seg.querySelector(".xx-seg-thumb");
    var active = seg.querySelector(".it-seg-btn.is-active, .xx-seg-btn.is-active");
    if (!thumb || !active) return;
    var segRect = seg.getBoundingClientRect();
    var actRect = active.getBoundingClientRect();
    if (!actRect.width) return;
    var nextX = (actRect.left - segRect.left - 4).toFixed(1);
    thumb.style.width = actRect.width.toFixed(1) + "px";
    thumb.style.opacity = "1";
    if (animateStretch && !REDUCED) {
      thumb.style.transform = "translate3d(" + nextX + "px,0,0) scaleX(1.13) scaleY(0.9)";
      window.clearTimeout(thumb._xxStretchT);
      thumb._xxStretchT = window.setTimeout(function () {
        thumb.style.transform = "translate3d(" + nextX + "px,0,0) scaleX(1) scaleY(1)";
      }, 150);
    } else {
      thumb.style.transform = "translate3d(" + nextX + "px,0,0) scaleX(1) scaleY(1)";
    }
  }

  function enhanceSegments(root) {
    var scope = root || document;
    scope.querySelectorAll(".it-seg").forEach(function (seg) {
      if (seg.dataset.xxSeg !== "1") {
        seg.dataset.xxSeg = "1";
        seg.classList.add("xx-seg");
        var thumb = document.createElement("span");
        thumb.className = "xx-seg-thumb is-stretching";
        thumb.setAttribute("aria-hidden", "true");
        seg.insertBefore(thumb, seg.firstChild);
        seg.addEventListener("click", function () {
          window.requestAnimationFrame(function () {
            syncSegSlider(seg, true);
          });
        });
      }
      window.requestAnimationFrame(function () {
        syncSegSlider(seg, false);
      });
    });
  }

  /* ---------------------------------------------------------
   * 4. 上下滚动字轮计数器（16-geo-counter）
   * --------------------------------------------------------- */
  function rollNumber(el, targetValue, suffix) {
    if (!el) return;
    var num = Math.max(0, Math.round(Number(targetValue) || 0));
    var str = String(num);
    var tail = suffix || "";
    if (REDUCED) {
      el.textContent = str + tail;
      return;
    }

    el.innerHTML = "";
    el.classList.add("xx-odometer");

    for (var i = 0; i < str.length; i += 1) {
      var digit = Number(str.charAt(i));
      var slot = document.createElement("span");
      slot.className = "xx-odo-slot";
      var strip = document.createElement("span");
      strip.className = "xx-odo-strip";
      var html = "";
      for (var d = 0; d <= 9; d += 1) {
        html += '<span class="xx-odo-digit">' + d + "</span>";
      }
      strip.innerHTML = html;
      strip.style.transform = "translateY(0%)";
      strip.style.transitionDelay = i * 55 + "ms";
      slot.appendChild(strip);
      el.appendChild(slot);

      (function (s, dg) {
        window.requestAnimationFrame(function () {
          window.requestAnimationFrame(function () {
            s.style.transform = "translateY(-" + dg * 10 + "%)";
          });
        });
      })(strip, digit);
    }

    if (tail) {
      var sNode = document.createElement("span");
      sNode.className = "xx-odo-suffix";
      sNode.textContent = tail;
      el.appendChild(sNode);
    }
  }

  /* ---------------------------------------------------------
   * 5. 长按蓄力打卡胶囊（05-rm24-04 + 21-diffuse-charge）
   * --------------------------------------------------------- */
  function mountHoldCheckin(btn, options) {
    if (!btn) return null;
    var opts = Object.assign(
      {
        duration: 850,
        onComplete: function () {},
        onShortTap: function () {},
      },
      options || {}
    );

    btn.classList.add("xx-hold-btn");
    btn.innerHTML =
      '<span class="xx-hold-fill" aria-hidden="true"></span>' +
      '<span class="xx-hold-content">' +
      '<span class="xx-hold-ring" aria-hidden="true">' +
      '<svg viewBox="0 0 24 24"><circle class="xx-hold-track" cx="12" cy="12" r="9.5"/><circle class="xx-hold-arc" cx="12" cy="12" r="9.5"/></svg>' +
      "</span>" +
      '<span class="xx-hold-label">长按完成今日打卡</span>' +
      '<span class="xx-hold-pct tabular"></span>' +
      "</span>";

    var fillEl = btn.querySelector(".xx-hold-fill");
    var arcEl = btn.querySelector(".xx-hold-arc");
    var labelEl = btn.querySelector(".xx-hold-label");
    var pctEl = btn.querySelector(".xx-hold-pct");
    var circumference = 2 * Math.PI * 9.5;
    arcEl.style.strokeDasharray = circumference.toFixed(2);
    arcEl.style.strokeDashoffset = circumference.toFixed(2);

    var state = {
      checkedIn: false,
      eligible: false,
      holding: false,
      completed: false,
      raf: 0,
      startTs: 0,
      progress: 0,
      baseLabel: "长按完成今日打卡",
    };

    function paintProgress(p) {
      state.progress = clamp(p, 0, 1);
      fillEl.style.transform = "scaleX(" + state.progress.toFixed(4) + ")";
      arcEl.style.strokeDashoffset = (circumference * (1 - state.progress)).toFixed(2);
      if (state.holding && state.progress > 0.02 && state.progress < 1) {
        pctEl.textContent = Math.round(state.progress * 100) + "%";
        labelEl.textContent = "持续按住蓄力…";
      } else if (!state.holding && !state.checkedIn) {
        pctEl.textContent = "";
        labelEl.textContent = state.baseLabel;
      }
    }

    function cancelHold(wasShort) {
      if (!state.holding) return;
      state.holding = false;
      btn.classList.remove("is-holding");
      if (state.raf) {
        window.cancelAnimationFrame(state.raf);
        state.raf = 0;
      }
      if (!state.completed) {
        var shortTap = wasShort && state.progress < 0.25;
        paintProgress(0);
        if (shortTap && typeof opts.onShortTap === "function") {
          opts.onShortTap(state);
        }
      }
    }

    function tick(ts) {
      if (!state.holding) return;
      var elapsed = ts - state.startTs;
      var p = clamp(elapsed / opts.duration, 0, 1);
      paintProgress(p);
      if (p >= 1) {
        state.completed = true;
        state.holding = false;
        btn.classList.remove("is-holding");
        btn.classList.add("is-charged");
        pctEl.textContent = "100%";
        labelEl.textContent = "蓄力完成！";
        window.setTimeout(function () {
          btn.classList.remove("is-charged");
          opts.onComplete(state);
        }, 140);
        return;
      }
      state.raf = window.requestAnimationFrame(tick);
    }

    function startHold(e) {
      if (btn.disabled || state.checkedIn) return;
      if (e.type === "pointerdown" && e.button !== 0) return;
      state.holding = true;
      state.completed = false;
      state.startTs = performance.now();
      btn.classList.add("is-holding");
      if (btn.setPointerCapture && e.pointerId != null) {
        try {
          btn.setPointerCapture(e.pointerId);
        } catch (err) {}
      }
      state.raf = window.requestAnimationFrame(tick);
    }

    btn.addEventListener("pointerdown", startHold);
    btn.addEventListener("pointerup", function () {
      cancelHold(true);
    });
    btn.addEventListener("pointercancel", function () {
      cancelHold(false);
    });
    btn.addEventListener("keydown", function (e) {
      if ((e.key === " " || e.key === "Enter") && !e.repeat) {
        e.preventDefault();
        startHold(e);
      }
    });
    btn.addEventListener("keyup", function (e) {
      if (e.key === " " || e.key === "Enter") {
        cancelHold(true);
      }
    });

    return {
      setStatus: function (checkedIn, eligible) {
        state.checkedIn = !!checkedIn;
        state.eligible = !!eligible;
        btn.classList.toggle("is-done", state.checkedIn);
        btn.classList.toggle("is-ready", !state.checkedIn && state.eligible);
        btn.disabled = state.checkedIn;
        if (state.checkedIn) {
          state.baseLabel = "✓ 今日已打卡";
          labelEl.textContent = state.baseLabel;
          pctEl.textContent = "";
          fillEl.style.transform = "scaleX(1)";
          arcEl.style.strokeDashoffset = "0";
        } else if (state.eligible) {
          state.baseLabel = "长按完成今日打卡";
          paintProgress(0);
        } else {
          state.baseLabel = "长按打卡（先完成四选一）";
          paintProgress(0);
        }
      },
    };
  }

  /* ---------------------------------------------------------
   * 6. 周历滑选交互（05-rm24-01 + 18-mono-calendar）
   * --------------------------------------------------------- */
  function mountWeekStrip(host, days, detailEl) {
    if (!host) return;
    var list = Array.isArray(days) ? days : [];
    var weekNames = ["日", "一", "二", "三", "四", "五", "六"];
    host.className = "xx-week-strip";

    var selectedIdx = list.length ? list.length - 1 : 0;

    host.innerHTML =
      '<span class="xx-week-pill" aria-hidden="true"></span>' +
      list
        .map(function (d, idx) {
          var dateStr = String(d.date || "");
          var dayNum = dateStr.slice(8, 10) || "--";
          var dt = dateStr ? new Date(dateStr + "T00:00:00") : null;
          var dow = dt && !isNaN(dt.getTime()) ? weekNames[dt.getDay()] : "";
          return (
            '<button type="button" data-widx="' +
            idx +
            '" class="xx-week-day' +
            (d.checked ? " is-checked" : "") +
            (idx === selectedIdx ? " is-selected" : "") +
            '">' +
            '<span class="xx-week-dow">' +
            esc(dow) +
            "</span>" +
            '<span class="xx-week-num tabular">' +
            esc(dayNum) +
            "</span>" +
            '<span class="xx-week-dot">' +
            (d.checked ? "✓" : "·") +
            "</span></button>"
          );
        })
        .join("");

    var pill = host.querySelector(".xx-week-pill");
    var btns = Array.prototype.slice.call(host.querySelectorAll(".xx-week-day"));

    function select(idx) {
      if (!btns.length) return;
      selectedIdx = clamp(idx, 0, btns.length - 1);
      btns.forEach(function (b, i) {
        b.classList.toggle("is-selected", i === selectedIdx);
      });
      var active = btns[selectedIdx];
      if (pill && active) {
        pill.style.width = active.offsetWidth + "px";
        pill.style.transform = "translate3d(" + active.offsetLeft + "px,0,0)";
      }
      if (detailEl && list[selectedIdx]) {
        var item = list[selectedIdx];
        var isToday = selectedIdx === list.length - 1;
        detailEl.innerHTML =
          '<span class="tabular font-semibold text-primary">' +
          esc(item.date) +
          (isToday ? "（今天）" : "") +
          "</span>" +
          '<span class="ml-2 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ' +
          (item.checked
            ? "bg-tertiary-soft text-tertiary"
            : "bg-slate-100 text-slate-500") +
          '">' +
          (item.checked ? "已完成备考打卡 ✓" : "当日未打卡") +
          "</span>";
      }
    }

    btns.forEach(function (b, i) {
      b.addEventListener("click", function () {
        select(i);
      });
      b.addEventListener("pointerenter", function (e) {
        if (e.buttons === 1) select(i);
      });
    });

    window.requestAnimationFrame(function () {
      select(selectedIdx);
    });
    window.addEventListener("resize", function () {
      select(selectedIdx);
    });
  }

  /* ---------------------------------------------------------
   * 7. 钴蓝液态玻璃定价卡（23-card-pricing 完整交互还原）
   * --------------------------------------------------------- */
  function mountLiquidPricing(host, options) {
    if (!host) return;
    var opts = Object.assign(
      {
        tiers: [
          {
            id: "free",
            name: "免费自习版",
            en: "Starter",
            monthly: 0,
            yearly: 0,
            desc: "适合初次了解信息技术教资考纲，日常碎片刷题与基础微课学习。",
            cta: "当前免费使用",
            featured: false,
            features: [
              "科三全量单选 / 简答 / 案例真题",
              "自动错题本归集与模块掌握度统计",
              "每日备考打卡与考期倒计时",
              "高频考点微课断点续播",
            ],
          },
          {
            id: "pro",
            name: "冲刺上岸版",
            en: "Pro Studio",
            badge: "最受欢迎",
            monthly: 29,
            yearly: 23,
            desc: "专为当季一次通关笔试科三与面试试讲的备考大学生打造。",
            cta: "开启 7 天免费体验",
            featured: true,
            features: [
              "不限次 AI 教案六维核心素养精批",
              "10 分钟无生试讲五维诊断与红线检测",
              "教案多版本前后滑杆对比与 PDF 导出",
              "薄弱考点靶向推题 + 闪卡速刷模式",
            ],
          },
          {
            id: "mentor",
            name: "名师 1v1 护航版",
            en: "Mentor Scale",
            monthly: 79,
            yearly: 63,
            desc: "冲刺高分与面试一次稳过，配备指导教师人工精修与录像点评。",
            cta: "预约指导教师方案",
            featured: false,
            features: [
              "包含冲刺上岸版全部智能备考权益",
              "指导教师人工复核教案与逐字稿点评",
              "试讲视频逐帧回放诊断与教态指导",
              "站内优先加急批改回执与专属考前冲刺表",
            ],
          },
        ],
        onSelect: null,
      },
      options || {}
    );

    var yearly = false;
    var activeTierId = "free";
    try {
      activeTierId = localStorage.getItem("infoteach_plan_tier") || "free";
    } catch (e) {}

    host.classList.add("xx-pricing-stage");
    host.innerHTML =
      '<div class="xx-pricing-orb xx-pricing-orb-a" aria-hidden="true"></div>' +
      '<div class="xx-pricing-orb xx-pricing-orb-b" aria-hidden="true"></div>' +
      '<div class="xx-pricing-inner">' +
      '<div class="xx-pricing-head">' +
      '<div>' +
      '<div class="xx-pricing-kicker"><span class="xx-pricing-dot"></span><span>Liquid Glass · 备考权益方案</span></div>' +
      '<h2 class="xx-pricing-title">按你的备考节奏，升级专属智能教资护航</h2>' +
      '<p class="xx-pricing-sub">移动鼠标体验液态玻璃折射高光，点击切换按月 / 考期冲刺省 20%。</p>' +
      "</div>" +
      '<div class="xx-billing-toggle" role="switch" aria-checked="false" tabindex="0" aria-label="切换按月或考期冲刺计费">' +
      '<span class="xx-billing-thumb" aria-hidden="true"></span>' +
      '<span class="xx-billing-opt is-active" data-bill="monthly">按月备考</span>' +
      '<span class="xx-billing-opt" data-bill="yearly">考期冲刺 <em class="xx-billing-save">-20%</em></span>' +
      "</div></div>" +
      '<div class="xx-pricing-grid">' +
      opts.tiers
        .map(function (t, idx) {
          var isPicked = t.id === activeTierId;
          return (
            '<article class="xx-glass-card' +
            (t.featured ? " is-featured lg-border-beam" : "") +
            (isPicked ? " is-current" : "") +
            '" data-tier-idx="' +
            idx +
            '" data-tier-id="' +
            esc(t.id) +
            '">' +
            '<div class="xx-glass-glow" aria-hidden="true"></div>' +
            '<div class="xx-glass-specular" aria-hidden="true"></div>' +
            '<div class="xx-glass-body">' +
            '<div class="xx-glass-top">' +
            '<div><span class="xx-glass-en">' +
            esc(t.en) +
            '</span><h3 class="xx-glass-name">' +
            esc(t.name) +
            "</h3></div>" +
            (t.badge
              ? '<span class="xx-glass-badge">' + esc(t.badge) + "</span>"
              : isPicked
                ? '<span class="xx-glass-badge is-soft">当前方案</span>'
                : "") +
            "</div>" +
            '<p class="xx-glass-desc">' +
            esc(t.desc) +
            "</p>" +
            '<div class="xx-price-row">' +
            '<span class="xx-price-currency">¥</span>' +
            '<div class="xx-price-reel" aria-live="polite">' +
            '<span class="xx-price-slot xx-price-m tabular">' +
            t.monthly +
            "</span>" +
            '<span class="xx-price-slot xx-price-y tabular">' +
            t.yearly +
            "</span>" +
            "</div>" +
            '<span class="xx-price-unit">/ 月<small class="xx-price-note"></small></span>' +
            "</div>" +
            '<ul class="xx-glass-feats">' +
            t.features
              .map(function (f) {
                return (
                  '<li><svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M5 10.5l3.2 3.2L15 7" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg><span>' +
                  esc(f) +
                  "</span></li>"
                );
              })
              .join("") +
            "</ul>" +
            '<button type="button" class="xx-glass-cta" data-pick-tier="' +
            idx +
            '">' +
            esc(isPicked && t.id === "free" ? "当前免费使用" : t.cta) +
            "</button>" +
            "</div></article>"
          );
        })
        .join("") +
      "</div></div>";

    var toggle = host.querySelector(".xx-billing-toggle");
    var thumb = toggle.querySelector(".xx-billing-thumb");
    var optM = toggle.querySelector('[data-bill="monthly"]');
    var optY = toggle.querySelector('[data-bill="yearly"]');
    var cards = Array.prototype.slice.call(host.querySelectorAll(".xx-glass-card"));

    function updateBilling(nextYearly) {
      yearly = !!nextYearly;
      toggle.setAttribute("aria-checked", String(yearly));
      host.classList.toggle("is-yearly", yearly);
      optM.classList.toggle("is-active", !yearly);
      optY.classList.toggle("is-active", yearly);

      var activeOpt = yearly ? optY : optM;
      thumb.style.width = activeOpt.offsetWidth + "px";
      thumb.style.transform = "translate3d(" + (activeOpt.offsetLeft - 5) + "px,0,0)";

      cards.forEach(function (card, i) {
        var note = card.querySelector(".xx-price-note");
        if (note) {
          note.textContent = opts.tiers[i].monthly === 0 ? "永久免费" : yearly ? " · 考期季付折后" : " · 随时可取消";
        }
      });
    }

    toggle.addEventListener("click", function () {
      updateBilling(!yearly);
    });
    toggle.addEventListener("keydown", function (e) {
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        updateBilling(!yearly);
      }
    });

    // 实时指针液态玻璃高光折射 + 邻近抬升（还原 23-card-pricing.js 精髓）
    if (!REDUCED && FINE_POINTER) {
      var pointerActive = false;
      var px = 0;
      var py = 0;
      var raf = 0;

      function paintGlass() {
        raf = 0;
        cards.forEach(function (card, idx) {
          var rect = card.getBoundingClientRect();
          var cx = rect.left + rect.width / 2;
          var cy = rect.top + rect.height / 2;
          var dx = px - cx;
          var dy = py - cy;
          var prox = pointerActive
            ? clamp(1 - Math.hypot(dx / (rect.width * 0.92), dy / (rect.height * 0.92)), 0, 1)
            : 0;
          var gx = clamp(((px - rect.left) / rect.width) * 100, 5, 95);
          var gy = clamp(((py - rect.top) / rect.height) * 100, 5, 95);
          var featured = opts.tiers[idx].featured;
          var liftY = (featured ? -8 : 0) - prox * 12;
          var scale = (featured ? 1.02 : 1.0) + prox * 0.016;
          var glow = card.querySelector(".xx-glass-glow");

          card.style.transform =
            "translate3d(0," + liftY.toFixed(1) + "px,0) scale(" + scale.toFixed(4) + ")";
          card.style.borderColor =
            "rgba(255,255,255," + ((featured ? 0.58 : 0.3) + prox * 0.3).toFixed(3) + ")";
          if (glow) {
            glow.style.background =
              prox > 0.01
                ? "radial-gradient(circle 250px at " +
                  gx.toFixed(1) +
                  "% " +
                  gy.toFixed(1) +
                  "%, rgba(255,255,255," +
                  (0.36 * prox).toFixed(3) +
                  ") 0%, rgba(186,220,255," +
                  (0.16 * prox).toFixed(3) +
                  ") 44%, transparent 74%)"
                : "none";
          }
        });
      }

      host.addEventListener("pointermove", function (e) {
        pointerActive = true;
        px = e.clientX;
        py = e.clientY;
        if (!raf) raf = window.requestAnimationFrame(paintGlass);
      });

      host.addEventListener("pointerleave", function () {
        pointerActive = false;
        if (!raf) raf = window.requestAnimationFrame(paintGlass);
      });
    }

    host.querySelectorAll("[data-pick-tier]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var idx = Number(btn.getAttribute("data-pick-tier"));
        var tier = opts.tiers[idx];
        var price = yearly ? tier.yearly : tier.monthly;
        try {
          localStorage.setItem("infoteach_plan_tier", tier.id);
        } catch (e) {}
        cards.forEach(function (c, i) {
          c.classList.toggle("is-current", i === idx);
          var cta = c.querySelector(".xx-glass-cta");
          if (cta) {
            cta.textContent = i === idx ? "✓ 已选「" + opts.tiers[i].name + "」" : opts.tiers[i].cta;
          }
        });
        if (typeof opts.onSelect === "function") {
          opts.onSelect(tier, yearly, price);
        } else if (window.TE && window.TE.toast) {
          window.TE.toast(
            "已切换至「" + tier.name + "」",
            price === 0
              ? "当前为免费自习版，可直接刷题与打卡学习。"
              : "演示环境已为你预览权益（¥" + price + "/月 · " + (yearly ? "考期冲刺 8 折" : "按月计费") + "）。",
            "success"
          );
        }
      });
    });

    window.requestAnimationFrame(function () {
      updateBilling(false);
    });
    window.addEventListener("resize", function () {
      updateBilling(yearly);
    });
  }

  /* ---------------------------------------------------------
   * 8. 堆叠换卡（23-card-swap C² 弧线绕栈尾）
   * --------------------------------------------------------- */
  function mountCardSwap(host, items, options) {
    if (!host) return null;
    var opts = Object.assign(
      {
        renderCard: function (item) {
          return '<div class="font-bold text-primary">' + esc(item.title || item.topic || "") + "</div>";
        },
        onChange: function () {},
      },
      options || {}
    );

    var list = (items || []).slice();
    var currentIdx = 0;
    var animating = false;

    host.classList.add("xx-swap-stage");

    function renderStack() {
      if (!list.length) {
        host.innerHTML = '<div class="xx-swap-empty">暂无可抽取的卡片</div>';
        return;
      }
      var visibleCount = Math.min(4, list.length);
      var html = "";
      for (var d = visibleCount - 1; d >= 0; d -= 1) {
        var idx = (currentIdx + d) % list.length;
        var item = list[idx];
        var tx = d * 12;
        var ty = -d * 8;
        var sc = (1 - d * 0.045).toFixed(3);
        var op = (1 - d * 0.14).toFixed(2);
        html +=
          '<div class="xx-swap-card" data-depth="' +
          d +
          '" data-idx="' +
          idx +
          '" style="z-index:' +
          (20 - d) +
          ";transform:translate3d(" +
          tx +
          "px," +
          ty +
          "px,0) scale(" +
          sc +
          ");opacity:" +
          op +
          ';">' +
          opts.renderCard(item, idx, list.length) +
          "</div>";
      }
      host.innerHTML = html;
    }

    function swapNext(targetIndex) {
      if (animating || list.length <= 1) {
        if (list.length === 1) opts.onChange(list[0], 0);
        return list[currentIdx];
      }
      var front = host.querySelector('.xx-swap-card[data-depth="0"]');
      var nextIdx =
        typeof targetIndex === "number"
          ? ((targetIndex % list.length) + list.length) % list.length
          : (currentIdx + 1) % list.length;

      if (!front || REDUCED) {
        currentIdx = nextIdx;
        renderStack();
        opts.onChange(list[currentIdx], currentIdx);
        return list[currentIdx];
      }

      animating = true;
      front.classList.add("is-swapping-out");
      window.setTimeout(function () {
        currentIdx = nextIdx;
        renderStack();
        animating = false;
        opts.onChange(list[currentIdx], currentIdx);
      }, 310);

      return list[nextIdx];
    }

    renderStack();

    return {
      setItems: function (nextItems) {
        list = (nextItems || []).slice();
        currentIdx = 0;
        renderStack();
      },
      next: function () {
        return swapNext();
      },
      random: function () {
        if (list.length <= 1) return swapNext(0);
        var pick = currentIdx;
        while (pick === currentIdx) {
          pick = Math.floor(Math.random() * list.length);
        }
        return swapNext(pick);
      },
      getCurrent: function () {
        return list[currentIdx];
      },
    };
  }

  /* ---------------------------------------------------------
   * 9. 旋转刻度拨盘 + 悬浮专注模式（04-rm23-01 & 04-rm23-04）
   * --------------------------------------------------------- */
  function mountFocusDial(host, options) {
    if (!host) return null;
    var opts = Object.assign(
      {
        totalSeconds: 600,
        goldenMin: 420,
        goldenMax: 600,
        onTickChange: function () {},
        onSelectTotal: function () {},
      },
      options || {}
    );

    var radius = 56;
    var circ = 2 * Math.PI * radius;

    host.classList.add("xx-dial-card");
    host.innerHTML =
      '<div class="xx-dial-wrap">' +
      '<svg class="xx-dial-svg" viewBox="0 0 140 140" aria-hidden="true">' +
      '<g class="xx-dial-ticks"></g>' +
      '<circle class="xx-dial-track" cx="70" cy="70" r="' +
      radius +
      '"/>' +
      '<circle class="xx-dial-arc" cx="70" cy="70" r="' +
      radius +
      '" stroke-dasharray="' +
      circ.toFixed(2) +
      '" stroke-dashoffset="0"/>' +
      "</svg>" +
      '<div class="xx-dial-center">' +
      '<span class="xx-dial-state">准备就绪</span>' +
      '<span class="xx-dial-time tabular">10:00</span>' +
      '<span class="xx-dial-sub">7–10 分黄金区</span>' +
      "</div></div>";

    var ticksGroup = host.querySelector(".xx-dial-ticks");
    var tickHtml = "";
    for (var i = 0; i < 40; i += 1) {
      var ang = (i / 40) * 360;
      var major = i % 5 === 0;
      tickHtml +=
        '<line x1="70" y1="' +
        (major ? 6 : 9) +
        '" x2="70" y2="13" stroke="currentColor" stroke-width="' +
        (major ? 1.7 : 1) +
        '" opacity="' +
        (major ? "0.42" : "0.2") +
        '" transform="rotate(' +
        ang +
        ' 70 70)"/>';
    }
    ticksGroup.innerHTML = tickHtml;

    var arcEl = host.querySelector(".xx-dial-arc");
    var timeEl = host.querySelector(".xx-dial-time");
    var stateEl = host.querySelector(".xx-dial-state");
    var subEl = host.querySelector(".xx-dial-sub");

    var focusOverlay = null;

    function formatMMSS(sec) {
      var s = Math.max(0, Math.round(sec));
      return String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
    }

    function update(remainingSec, totalSec, running) {
      var total = Math.max(1, totalSec || opts.totalSeconds);
      var rem = clamp(remainingSec, 0, total);
      var elapsed = total - rem;
      var ratio = rem / total;

      arcEl.style.strokeDashoffset = (circ * (1 - ratio)).toFixed(2);
      timeEl.textContent = formatMMSS(rem);

      var tone = "normal";
      if (rem === 0) {
        tone = "danger";
        stateEl.textContent = "考场超时红线";
        subEl.textContent = "已满 " + Math.round(total / 60) + " 分钟，请收尾";
      } else if (total >= 500 && elapsed >= 420 && elapsed <= 600) {
        tone = "golden";
        stateEl.textContent = running ? "黄金收尾区" : "已暂停";
        subEl.textContent = "已讲 " + (elapsed / 60).toFixed(1) + " 分钟 · 完美节奏";
      } else {
        stateEl.textContent = running ? "模拟计时中" : elapsed > 0 ? "已暂停" : "准备就绪";
        subEl.textContent =
          total >= 500 ? "7–10 分黄金区" : "结构化限时 " + Math.round(total / 60) + " 分钟";
      }

      host.setAttribute("data-tone", tone);
      host.classList.toggle("is-running", !!running);

      if (focusOverlay && !focusOverlay.hidden) {
        var ft = focusOverlay.querySelector("[data-focus-time]");
        var fs = focusOverlay.querySelector("[data-focus-state]");
        var fa = focusOverlay.querySelector("[data-focus-arc]");
        if (ft) ft.textContent = formatMMSS(rem);
        if (fs) fs.textContent = stateEl.textContent + " · " + subEl.textContent;
        if (fa) fa.style.strokeDashoffset = (circ * (1 - ratio)).toFixed(2);
        focusOverlay.setAttribute("data-tone", tone);
      }
    }

    function openFocusMode(topicText, onToggle, onReset) {
      if (!focusOverlay) {
        focusOverlay = document.createElement("div");
        focusOverlay.className = "xx-focus-overlay";
        focusOverlay.hidden = true;
        focusOverlay.innerHTML =
          '<div class="xx-focus-box">' +
          '<button type="button" class="xx-focus-close" aria-label="退出悬浮专注">退出专注 Esc</button>' +
          '<div class="xx-focus-kicker">考场悬浮专注模式</div>' +
          '<h3 class="xx-focus-topic" data-focus-topic></h3>' +
          '<div class="xx-focus-dial">' +
          '<svg viewBox="0 0 140 140"><circle class="xx-dial-track" cx="70" cy="70" r="' +
          radius +
          '"/><circle class="xx-dial-arc" data-focus-arc cx="70" cy="70" r="' +
          radius +
          '" stroke-dasharray="' +
          circ.toFixed(2) +
          '" stroke-dashoffset="0"/></svg>' +
          '<div class="xx-focus-readout"><span class="tabular" data-focus-time>10:00</span><small data-focus-state>准备就绪</small></div>' +
          "</div>" +
          '<div class="xx-focus-actions">' +
          '<button type="button" data-focus-toggle class="it-btn-accent px-7 py-2.5 text-[14px]">开始 / 暂停</button>' +
          '<button type="button" data-focus-reset class="xx-focus-ghost">重置计时</button>' +
          "</div></div>";
        document.body.appendChild(focusOverlay);

        focusOverlay.querySelector(".xx-focus-close").addEventListener("click", function () {
          focusOverlay.hidden = true;
        });
        focusOverlay.addEventListener("click", function (e) {
          if (e.target === focusOverlay) focusOverlay.hidden = true;
        });
        document.addEventListener("keydown", function (e) {
          if (e.key === "Escape" && focusOverlay && !focusOverlay.hidden) {
            focusOverlay.hidden = true;
          }
        });
      }
      focusOverlay.querySelector("[data-focus-topic]").textContent = topicText || "信息技术无生试讲";
      focusOverlay.querySelector("[data-focus-toggle]").onclick = onToggle;
      focusOverlay.querySelector("[data-focus-reset]").onclick = onReset;
      focusOverlay.hidden = false;
    }

    return {
      update: update,
      openFocusMode: openFocusMode,
    };
  }

  /* ---------------------------------------------------------
   * 10. 三段加载与完成勾（18-mono-loader / 17-ice-loader）
   * --------------------------------------------------------- */
  function createStageLoader(host, steps) {
    if (!host) return null;
    var labels = steps || ["解析教案文本与教学环节", "执行信息技术四大核心素养六维诊断", "生成原文依据与修订建议"];

    host.className = "xx-stage-loader";
    host.hidden = true;
    host.innerHTML =
      '<div class="xx-loader-head">' +
      '<span class="xx-loader-ring" aria-hidden="true"></span>' +
      '<div><div class="xx-loader-title">正在进行 AI 六维深度诊断</div><div class="xx-loader-sub">依据信息技术新课标与科三 35 分评分细则</div></div>' +
      "</div>" +
      '<div class="xx-loader-bars">' +
      labels
        .map(function (_, i) {
          return '<div class="xx-loader-seg" data-lseg="' + i + '"><span></span></div>';
        })
        .join("") +
      "</div>" +
      '<ul class="xx-loader-steps">' +
      labels
        .map(function (lb, i) {
          return (
            '<li data-lstep="' +
            i +
            '"><span class="xx-lstep-icon">' +
            (i + 1) +
            '</span><span>' +
            esc(lb) +
            "</span></li>"
          );
        })
        .join("") +
      "</ul>";

    function setStep(idx) {
      host.hidden = false;
      host.querySelectorAll("[data-lseg]").forEach(function (seg, i) {
        seg.classList.toggle("is-done", i < idx);
        seg.classList.toggle("is-active", i === idx);
      });
      host.querySelectorAll("[data-lstep]").forEach(function (li, i) {
        li.classList.toggle("is-done", i < idx);
        li.classList.toggle("is-active", i === idx);
        var ic = li.querySelector(".xx-lstep-icon");
        if (ic) ic.textContent = i < idx ? "✓" : String(i + 1);
      });
    }

    function finish() {
      setStep(labels.length);
      host.classList.add("is-complete");
      var title = host.querySelector(".xx-loader-title");
      if (title) title.textContent = "六维诊断报告已生成 ✓";
    }

    function reset() {
      host.hidden = true;
      host.classList.remove("is-complete");
      var title = host.querySelector(".xx-loader-title");
      if (title) title.textContent = "正在进行 AI 六维深度诊断";
    }

    return { setStep: setStep, finish: finish, reset: reset };
  }

  /* ---------------------------------------------------------
   * 11. 前后对比滑杆（07-rm09-04）
   * --------------------------------------------------------- */
  function mountCompareSlider(host, beforeData, afterData) {
    if (!host) return;
    host.classList.add("xx-compare-wrap");

    function renderSide(data, isAfter) {
      return (
        '<div class="xx-compare-panel ' +
        (isAfter ? "is-after" : "is-before") +
        '">' +
        '<div class="xx-compare-badge">' +
        esc(data.badge) +
        "</div>" +
        '<div class="xx-compare-score tabular">' +
        esc(data.score) +
        "<span>" +
        esc(data.scoreUnit || "") +
        "</span></div>" +
        '<p class="xx-compare-note">' +
        esc(data.summary) +
        "</p>" +
        '<div class="xx-compare-dims">' +
        (data.dims || [])
          .map(function (d) {
            return (
              '<div class="xx-compare-dim">' +
              '<div class="flex justify-between text-[12px]"><span>' +
              esc(d.label) +
              '</span><b class="tabular">' +
              esc(d.val) +
              "</b></div>" +
              '<div class="xx-compare-bar"><span style="width:' +
              clamp(Number(d.pct) || 0, 0, 100) +
              '%"></span></div></div>'
            );
          })
          .join("") +
        "</div></div>"
      );
    }

    host.innerHTML =
      '<div class="xx-compare-stage" data-pos="52">' +
      '<div class="xx-compare-layer xx-compare-under">' +
      renderSide(afterData, true) +
      "</div>" +
      '<div class="xx-compare-layer xx-compare-over">' +
      renderSide(beforeData, false) +
      "</div>" +
      '<div class="xx-compare-handle" role="slider" tabindex="0" aria-label="左右拖动对比教案修订前后效果" aria-valuemin="12" aria-valuemax="88" aria-valuenow="52">' +
      '<span class="xx-compare-line"></span>' +
      '<span class="xx-compare-knob">↔</span>' +
      "</div></div>";

    var stage = host.querySelector(".xx-compare-stage");
    var over = host.querySelector(".xx-compare-over");
    var handle = host.querySelector(".xx-compare-handle");
    var pct = 52;

    function setPos(nextPct) {
      pct = clamp(nextPct, 10, 90);
      over.style.clipPath = "inset(0 " + (100 - pct).toFixed(2) + "% 0 0)";
      handle.style.left = pct.toFixed(2) + "%";
      handle.setAttribute("aria-valuenow", String(Math.round(pct)));
    }

    var dragging = false;
    function updateFromClientX(clientX) {
      var rect = stage.getBoundingClientRect();
      setPos(((clientX - rect.left) / rect.width) * 100);
    }

    stage.addEventListener("pointerdown", function (e) {
      dragging = true;
      updateFromClientX(e.clientX);
      if (stage.setPointerCapture) {
        try {
          stage.setPointerCapture(e.pointerId);
        } catch (err) {}
      }
    });
    stage.addEventListener("pointermove", function (e) {
      if (!dragging) return;
      updateFromClientX(e.clientX);
    });
    stage.addEventListener("pointerup", function () {
      dragging = false;
    });
    stage.addEventListener("pointercancel", function () {
      dragging = false;
    });
    handle.addEventListener("keydown", function (e) {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        setPos(pct - 5);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        setPos(pct + 5);
      }
    });

    setPos(52);
  }

  /* ---------------------------------------------------------
   * 12. 全息电子备考通行证（21-diffuse-pass + 23-card-tech）
   * --------------------------------------------------------- */
  function attachHoloPass(card) {
    if (!card || card.dataset.xxHolo === "1") return;
    card.dataset.xxHolo = "1";
    card.classList.add("xx-holo-pass");

    if (!card.querySelector(".xx-holo-foil")) {
      var foil = document.createElement("span");
      foil.className = "xx-holo-foil";
      foil.setAttribute("aria-hidden", "true");
      card.appendChild(foil);
    }

    if (REDUCED || !FINE_POINTER) return;

    card.addEventListener("pointermove", function (e) {
      var rect = card.getBoundingClientRect();
      var nx = clamp((e.clientX - rect.left) / rect.width, 0, 1);
      var ny = clamp((e.clientY - rect.top) / rect.height, 0, 1);
      var rx = (0.5 - ny) * 8;
      var ry = (nx - 0.5) * 10;
      card.style.setProperty("--holo-x", (nx * 100).toFixed(1) + "%");
      card.style.setProperty("--holo-y", (ny * 100).toFixed(1) + "%");
      card.style.setProperty("--holo-angle", (105 + (nx - 0.5) * 65).toFixed(1) + "deg");
      card.style.transform =
        "perspective(1000px) rotateX(" + rx.toFixed(2) + "deg) rotateY(" + ry.toFixed(2) + "deg)";
      card.classList.add("is-active");
    });

    card.addEventListener("pointerleave", function () {
      card.style.transform = "";
      card.classList.remove("is-active");
    });
  }

  /* ---------------------------------------------------------
   * 13. 七日成长趋势描线与磁吸查数图（18-mono-chart + 17-ice-chart）
   * --------------------------------------------------------- */
  function mountTrendChart(host, points, options) {
    if (!host) return;
    var opts = Object.assign({ unit: "分", max: 100 }, options || {});
    var data = Array.isArray(points) && points.length ? points : [];
    if (!data.length) return;

    var W = 520;
    var H = 188;
    var padL = 24;
    var padR = 24;
    var padT = 26;
    var padB = 34;
    var plotW = W - padL - padR;
    var plotH = H - padT - padB;
    var maxVal = Math.max(opts.max || 100, 10);

    var coords = data.map(function (pt, idx) {
      var x = padL + (data.length === 1 ? plotW / 2 : (idx / (data.length - 1)) * plotW);
      var y = padT + plotH * (1 - clamp((Number(pt.value) || 0) / maxVal, 0, 1));
      return { x: x, y: y, label: pt.label, value: Number(pt.value) || 0, sub: pt.sub || "" };
    });

    // 平滑三次贝塞尔曲线路径
    function buildSmoothPath(pts) {
      if (pts.length === 1) return "M" + pts[0].x + "," + pts[0].y;
      var d = "M" + pts[0].x.toFixed(1) + "," + pts[0].y.toFixed(1);
      for (var i = 0; i < pts.length - 1; i += 1) {
        var p0 = pts[i];
        var p1 = pts[i + 1];
        var cx = ((p0.x + p1.x) / 2).toFixed(1);
        d += " C" + cx + "," + p0.y.toFixed(1) + " " + cx + "," + p1.y.toFixed(1) + " " + p1.x.toFixed(1) + "," + p1.y.toFixed(1);
      }
      return d;
    }

    var linePath = buildSmoothPath(coords);
    var areaPath =
      linePath +
      " L" +
      coords[coords.length - 1].x.toFixed(1) +
      "," +
      (H - padB) +
      " L" +
      coords[0].x.toFixed(1) +
      "," +
      (H - padB) +
      " Z";

    var gradId = "xx-trend-grad-" + Math.floor(Math.random() * 1e6);

    host.classList.add("xx-chart-wrap");
    host.innerHTML =
      '<div class="xx-chart-readout">' +
      '<span class="xx-chart-date">' +
      esc(coords[coords.length - 1].label) +
      "</span>" +
      '<span class="xx-chart-val tabular">' +
      coords[coords.length - 1].value +
      " " +
      esc(opts.unit) +
      "</span>" +
      '<span class="xx-chart-sub">' +
      esc(coords[coords.length - 1].sub) +
      "</span>" +
      "</div>" +
      '<svg class="xx-chart-svg" viewBox="0 0 ' +
      W +
      " " +
      H +
      '" preserveAspectRatio="none">' +
      '<defs><linearGradient id="' +
      gradId +
      '" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#2563EB" stop-opacity="0.24"/>' +
      '<stop offset="100%" stop-color="#2563EB" stop-opacity="0.01"/>' +
      "</linearGradient></defs>" +
      [0.25, 0.5, 0.75, 1]
        .map(function (r) {
          var gy = (padT + plotH * (1 - r)).toFixed(1);
          return '<line x1="' + padL + '" y1="' + gy + '" x2="' + (W - padR) + '" y2="' + gy + '" class="xx-chart-grid"/>';
        })
        .join("") +
      '<path d="' +
      areaPath +
      '" fill="url(#' +
      gradId +
      ')" class="xx-chart-area"/>' +
      '<path d="' +
      linePath +
      '" class="xx-chart-line"/>' +
      '<line class="xx-chart-guide" x1="0" y1="' +
      padT +
      '" x2="0" y2="' +
      (H - padB) +
      '"/>' +
      coords
        .map(function (c, i) {
          return (
            '<g class="xx-chart-pt" data-cidx="' +
            i +
            '">' +
            '<circle cx="' +
            c.x.toFixed(1) +
            '" cy="' +
            c.y.toFixed(1) +
            '" r="4.2" class="xx-chart-dot"/>' +
            '<text x="' +
            c.x.toFixed(1) +
            '" y="' +
            (H - 10) +
            '" text-anchor="middle" class="xx-chart-xlabel">' +
            esc(c.label) +
            "</text></g>"
          );
        })
        .join("") +
      "</svg>";

    var svg = host.querySelector(".xx-chart-svg");
    var line = host.querySelector(".xx-chart-line");
    var guide = host.querySelector(".xx-chart-guide");
    var dateEl = host.querySelector(".xx-chart-date");
    var valEl = host.querySelector(".xx-chart-val");
    var subEl = host.querySelector(".xx-chart-sub");
    var dots = Array.prototype.slice.call(host.querySelectorAll(".xx-chart-dot"));

    // SVG 描线入场动画
    if (!REDUCED && line && line.getTotalLength) {
      var len = line.getTotalLength();
      line.style.strokeDasharray = len.toFixed(1);
      line.style.strokeDashoffset = len.toFixed(1);
      window.requestAnimationFrame(function () {
        line.style.transition = "stroke-dashoffset 880ms cubic-bezier(0.22, 1, 0.36, 1)";
        line.style.strokeDashoffset = "0";
      });
    }

    function focusIdx(idx) {
      var i = clamp(idx, 0, coords.length - 1);
      var c = coords[i];
      guide.setAttribute("x1", c.x.toFixed(1));
      guide.setAttribute("x2", c.x.toFixed(1));
      guide.style.opacity = "1";
      dateEl.textContent = c.label;
      valEl.textContent = c.value + " " + opts.unit;
      subEl.textContent = c.sub;
      dots.forEach(function (d, di) {
        d.setAttribute("r", di === i ? "6" : "3.8");
        d.classList.toggle("is-active", di === i);
      });
    }

    svg.addEventListener("pointermove", function (e) {
      var rect = svg.getBoundingClientRect();
      var relX = ((e.clientX - rect.left) / rect.width) * W;
      var best = 0;
      var bestDist = Infinity;
      coords.forEach(function (c, i) {
        var d = Math.abs(c.x - relX);
        if (d < bestDist) {
          bestDist = d;
          best = i;
        }
      });
      focusIdx(best);
    });

    focusIdx(coords.length - 1);
  }

  /* ---------------------------------------------------------
   * 14. 命令搜索面板（18-mono-search + 18-mono-results）
   * --------------------------------------------------------- */
  function initCommandPalette(rootPath) {
    if (document.getElementById("xx-cmd-palette")) return;
    var root = rootPath || "..";

    var QUICK_ITEMS = [
      { title: "备考首页 · 考期倒计时与打卡", sub: "查看今日薄弱推荐与 7 天打卡轨迹", icon: "space_dashboard", href: root + "/pages/home.html", group: "页面直达" },
      { title: "液态玻璃备考方案 · 权益对比", sub: "切换按月 / 考期冲刺 −20% 方案卡", icon: "auto_awesome", href: root + "/pages/home.html#pricing-section", group: "快捷入口" },
      { title: "全科真题刷题 · 科一 / 科二 / 科三", sub: "单选、辨析、简答、案例与写作立意一站刷题", icon: "quiz", href: root + "/pages/quiz.html", group: "页面直达" },
      { title: "AI 评教案 · 高中 35 分教学设计诊断", sub: "粘贴正文或上传 Word / PDF 秒出六维报告", icon: "fact_check", href: root + "/pages/lesson-review.html", group: "页面直达" },
      { title: "AI 模拟试讲 · 高中 10 分钟专注拨盘", sub: "随机抽题堆叠卡组 + 考场红线计时", icon: "record_voice_over", href: root + "/pages/speaking.html", group: "页面直达" },
      { title: "考点微课 · 科一 / 科二 / 科三 / 面试", sub: "高中教资全流程高频微课与断点续播", icon: "menu_book", href: root + "/pages/courses.html", group: "页面直达" },
      { title: "个人备考档案 · 全息通行证与成长曲线", sub: "查看打卡月历、成长描线与导出 PDF", icon: "badge", href: root + "/pages/profile.html", group: "页面直达" },
      { title: "专项：科一《综合素质（中学）》", sub: "职业理念、法律法规、师德与材料分析", icon: "menu_book", href: root + "/pages/quiz.html?subject=" + encodeURIComponent("科一"), group: "高频考点" },
      { title: "专项：科二《教育知识与能力（中学）》", sub: "教育基础、学习心理、辨析与简答速刷", icon: "psychology", href: root + "/pages/quiz.html?subject=" + encodeURIComponent("科二"), group: "高频考点" },
      { title: "专项：科三《高中信息技术》", sub: "Python 算法、网络数据库与 35 分教学设计", icon: "code", href: root + "/pages/quiz.html?subject=" + encodeURIComponent("科三"), group: "高频考点" },
    ];

    var modal = document.createElement("div");
    modal.id = "xx-cmd-palette";
    modal.className = "xx-cmd-backdrop";
    modal.hidden = true;
    modal.innerHTML =
      '<div class="xx-cmd-dialog" role="dialog" aria-modal="true" aria-label="快捷命令搜索">' +
      '<div class="xx-cmd-bar">' +
      '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>' +
      '<input id="xx-cmd-input" type="search" autocomplete="off" placeholder="输入模块、考点关键词或直接搜微课…" />' +
      '<span id="xx-cmd-count" class="xx-cmd-count tabular">0 项</span>' +
      '<kbd class="xx-cmd-esc">ESC</kbd>' +
      "</div>" +
      '<div id="xx-cmd-list" class="xx-cmd-list" role="listbox"></div>' +
      '<div class="xx-cmd-foot"><span>↑↓ 选择</span><span>Enter 进入</span><span>Esc 关闭</span></div>' +
      "</div>";
    document.body.appendChild(modal);

    var input = modal.querySelector("#xx-cmd-input");
    var listEl = modal.querySelector("#xx-cmd-list");
    var countEl = modal.querySelector("#xx-cmd-count");
    var filtered = QUICK_ITEMS.slice();
    var activeIndex = 0;

    function render() {
      var q = input.value.trim().toLowerCase();
      filtered = QUICK_ITEMS.filter(function (it) {
        if (!q) return true;
        return (it.title + " " + it.sub + " " + it.group).toLowerCase().indexOf(q) !== -1;
      });
      if (q) {
        filtered.push({
          title: "在「考点微课」中搜索：" + input.value.trim(),
          sub: "按关键词检索全部微课视频与章节",
          icon: "search",
          href: root + "/pages/courses.html?q=" + encodeURIComponent(input.value.trim()),
          group: "微课检索",
        });
      }
      activeIndex = clamp(activeIndex, 0, Math.max(0, filtered.length - 1));
      countEl.textContent = filtered.length + " 项";
      listEl.innerHTML = filtered
        .map(function (it, i) {
          return (
            '<a href="' +
            esc(it.href) +
            '" data-cmd-idx="' +
            i +
            '" class="xx-cmd-row' +
            (i === activeIndex ? " is-active" : "") +
            '">' +
            '<span class="xx-cmd-icon"><span class="material-symbols-outlined notranslate text-[18px]" translate="no">' +
            it.icon +
            "</span></span>" +
            '<span class="xx-cmd-text"><b>' +
            esc(it.title) +
            "</b><small>" +
            esc(it.sub) +
            "</small></span>" +
            '<span class="xx-cmd-group">' +
            esc(it.group) +
            "</span></a>"
          );
        })
        .join("");

      listEl.querySelectorAll(".xx-cmd-row").forEach(function (row) {
        row.addEventListener("pointerenter", function () {
          activeIndex = Number(row.getAttribute("data-cmd-idx"));
          listEl.querySelectorAll(".xx-cmd-row").forEach(function (r, idx) {
            r.classList.toggle("is-active", idx === activeIndex);
          });
        });
      });
    }

    function open(initialQuery) {
      modal.hidden = false;
      if (typeof initialQuery === "string") input.value = initialQuery;
      activeIndex = 0;
      render();
      window.setTimeout(function () {
        input.focus();
        input.select();
      }, 20);
    }

    function close() {
      modal.hidden = true;
    }

    input.addEventListener("input", function () {
      activeIndex = 0;
      render();
    });
    input.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        activeIndex = (activeIndex + 1) % Math.max(1, filtered.length);
        render();
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        activeIndex = (activeIndex - 1 + Math.max(1, filtered.length)) % Math.max(1, filtered.length);
        render();
      } else if (e.key === "Enter" && filtered[activeIndex]) {
        e.preventDefault();
        window.location.href = filtered[activeIndex].href;
      } else if (e.key === "Escape") {
        close();
      }
    });

    modal.addEventListener("click", function (e) {
      if (e.target === modal) close();
    });

    document.addEventListener("keydown", function (e) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (modal.hidden) open("");
        else close();
      } else if (e.key === "Escape" && !modal.hidden) {
        close();
      }
    });

    return { open: open, close: close };
  }

  /* ---------------------------------------------------------
   * 15. 极简教资考期倒计时液态玻璃卡片（Count Down 下浮 / 调远考期 Count Up 上浮）
   * --------------------------------------------------------- */
  function mountCountdownCard(host, options) {
    if (!host) return null;
    var opts = Object.assign(
      {
        examDate: "",
        onEditClick: null,
      },
      options || {}
    );

    var timerId = null;
    var lastStrings = { d: null, h: null, m: null, s: null };
    var sessionStartMs = Date.now();
    var targetDateStr = opts.examDate || "";

    host.classList.add("xx-cd-card", "it-card", "lg-border-beam");
    host.innerHTML =
      '<div class="xx-cd-head">' +
      '<div class="min-w-0">' +
      '<div class="xx-cd-kicker"><span class="xx-cd-pulse"></span><span>距目标考期</span></div>' +
      '<div class="xx-cd-date-row"><span id="countdownText" class="xx-cd-date tabular">点击右侧设置考期</span></div>' +
      "</div>" +
      '<button id="editExamTargetBtn" type="button" class="xx-cd-edit-btn" title="修改目标考期" aria-label="修改目标考期">' +
      '<span class="material-symbols-outlined notranslate text-[15px]" translate="no">edit_calendar</span>' +
      "</button></div>" +
      '<div class="xx-cd-grid" aria-live="off">' +
      [
        { key: "d", unit: "天" },
        { key: "h", unit: "时" },
        { key: "m", unit: "分" },
        { key: "s", unit: "秒" },
      ]
        .map(function (u) {
          return (
            '<div class="xx-cd-cell">' +
            '<div class="xx-cd-digits tabular" data-cd-digits="' + u.key + '"></div>' +
            '<div class="xx-cd-unit">' + u.unit + "</div>" +
            "</div>"
          );
        })
        .join("") +
      "</div>";

    var dateEl = host.querySelector("#countdownText");
    var editBtn = host.querySelector("#editExamTargetBtn");

    function renderDigits(key, nextStr, direction) {
      var box = host.querySelector('[data-cd-digits="' + key + '"]');
      if (!box) return;
      var prevStr = lastStrings[key];
      if (prevStr === nextStr) return;

      if (!prevStr || prevStr.length !== nextStr.length || REDUCED) {
        box.innerHTML = "";
        for (var i = 0; i < nextStr.length; i += 1) {
          var slot = document.createElement("span");
          slot.className = "xx-cd-slot";
          slot.innerHTML =
            '<span class="xx-cd-cur' +
            (REDUCED ? "" : direction === "up" ? " xx-cd-enter-up" : " xx-cd-enter-down") +
            '">' +
            nextStr.charAt(i) +
            "</span>";
          box.appendChild(slot);
        }
        lastStrings[key] = nextStr;
        return;
      }

      var slots = box.querySelectorAll(".xx-cd-slot");
      for (var j = 0; j < nextStr.length; j += 1) {
        var oldCh = prevStr.charAt(j);
        var newCh = nextStr.charAt(j);
        if (oldCh === newCh) continue;

        var sEl = slots[j];
        if (!sEl) continue;
        sEl.innerHTML =
          '<span class="xx-cd-old ' +
          (direction === "up" ? "xx-cd-leave-up" : "xx-cd-leave-down") +
          '" aria-hidden="true">' +
          oldCh +
          "</span>" +
          '<span class="xx-cd-cur ' +
          (direction === "up" ? "xx-cd-enter-up" : "xx-cd-enter-down") +
          '">' +
          newCh +
          "</span>";
      }
      lastStrings[key] = nextStr;
    }

    function computeValues() {
      var now = Date.now();
      var targetMs = null;
      if (targetDateStr) {
        var parsed = new Date(targetDateStr + "T09:00:00");
        if (!isNaN(parsed.getTime())) targetMs = parsed.getTime();
      }
      if (!targetMs) {
        targetMs = sessionStartMs + 90 * 86400000;
      }
      var diffSec = Math.max(0, Math.floor((targetMs - now) / 1000));
      var days = Math.floor(diffSec / 86400);
      var hours = Math.floor((diffSec % 86400) / 3600);
      var mins = Math.floor((diffSec % 3600) / 60);
      var secs = diffSec % 60;
      return {
        d: String(days).padStart(2, "0"),
        h: String(hours).padStart(2, "0"),
        m: String(mins).padStart(2, "0"),
        s: String(secs).padStart(2, "0"),
      };
    }

    function paint() {
      var v = computeValues();
      var dDir = "down";
      if (lastStrings.d != null) {
        var oldD = Number(lastStrings.d);
        var newD = Number(v.d);
        if (newD > oldD) dDir = "up";
        else if (newD < oldD) dDir = "down";
      }
      renderDigits("d", v.d, dDir);
      renderDigits("h", v.h, "down");
      renderDigits("m", v.m, "down");
      renderDigits("s", v.s, "down");
    }

    function syncHeader() {
      dateEl.textContent = targetDateStr ? targetDateStr : "点击右侧设置考期";
    }

    if (editBtn && typeof opts.onEditClick === "function") {
      editBtn.addEventListener("click", opts.onEditClick);
    }

    syncHeader();
    paint();
    timerId = window.setInterval(paint, 1000);

    return {
      update: function (nextOpts) {
        if (!nextOpts) return;
        if (nextOpts.examDate !== undefined) targetDateStr = nextOpts.examDate || "";
        syncHeader();
        paint();
      },
    };
  }

  /* ---------------------------------------------------------
   * 自动扫描与全局导出
   * --------------------------------------------------------- */
  function scanAll(root) {
    scanMagnetic(root);
    scanFloatLayers(root);
    enhanceSegments(root);
  }

  window.XX_UI = {
    scanAll: scanAll,
    scanMagnetic: scanMagnetic,
    scanFloatLayers: scanFloatLayers,
    enhanceSegments: enhanceSegments,
    syncSegSlider: syncSegSlider,
    rollNumber: rollNumber,
    mountHoldCheckin: mountHoldCheckin,
    mountWeekStrip: mountWeekStrip,
    mountLiquidPricing: mountLiquidPricing,
    mountCardSwap: mountCardSwap,
    mountFocusDial: mountFocusDial,
    createStageLoader: createStageLoader,
    mountCompareSlider: mountCompareSlider,
    attachHoloPass: attachHoloPass,
    mountTrendChart: mountTrendChart,
    initCommandPalette: initCommandPalette,
    mountCountdownCard: mountCountdownCard,
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      scanAll(document);
    });
  } else {
    scanAll(document);
  }
})(window, document);
