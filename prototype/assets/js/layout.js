/* =========================================================
 * 信师通（InfoTeach）· 极简留白全局布局 v2.0
 * 仅 5 个学生主导航：备考首页｜考点微课｜真题刷题｜AI 评教案｜模拟试讲
 * 极薄毛玻璃顶栏：仅保留清爽 Logo、极简搜索胶囊与通知抽屉
 * ========================================================= */
(function (window, document) {
  "use strict";

  var body = document.body;
  var ROOT = body.getAttribute("data-root") || ".";
  var PAGE = body.getAttribute("data-page") || "";
  var IS_WORKSPACE = body.classList.contains("workspace");
  var HAS_SIDEBAR = IS_WORKSPACE && !body.classList.contains("no-sidebar");

  var NAV_ITEMS = [
    { key: "home", label: "备考首页", file: "pages/home.html", icon: "space_dashboard" },
    { key: "courses", label: "考点微课", file: "pages/courses.html", icon: "menu_book" },
    { key: "quiz", label: "真题刷题", file: "pages/quiz.html", icon: "quiz" },
    { key: "lesson-review", label: "AI 评教案", file: "pages/lesson-review.html", icon: "fact_check" },
    { key: "speaking", label: "模拟试讲", file: "pages/speaking.html", icon: "record_voice_over" },
  ];

  var ACTIVE_MAP = {
    "course-learn": "courses",
    "lesson-review-report": "lesson-review",
    "speaking-report": "speaking",
    "profile-edit": "profile",
  };

  var BRAND_SVG =
    '<svg class="h-8 w-8 shrink-0" viewBox="0 0 64 64" fill="none" aria-hidden="true">' +
    '<rect x="2" y="2" width="60" height="60" rx="16" fill="#111827"/>' +
    '<path d="M23 22L14 32L23 42" stroke="#FFFFFF" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<path d="M41 22L50 32L41 42" stroke="#FFFFFF" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<path d="M35.5 18L28.5 46" stroke="#60A5FA" stroke-width="4.4" stroke-linecap="round"/>' +
    "</svg>";

  function url(file) {
    return ROOT + "/" + file;
  }

  function activeKey() {
    return ACTIVE_MAP[PAGE] || PAGE;
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function buildHeader() {
    var current = activeKey();
    var mobileNavHtml = NAV_ITEMS.map(function (item) {
      var active = item.key === current;
      return (
        '<a class="flex items-center justify-between rounded-xl px-4 py-2.5 text-[13.5px] ' +
        (active ? "bg-accent-soft text-accent font-semibold" : "text-on-surface-variant hover:bg-surface-container-low") +
        '"' +
        (active ? ' aria-current="page"' : "") +
        ' href="' + url(item.file) + '">' +
        item.label +
        '<span class="material-symbols-outlined notranslate text-[18px]" translate="no">chevron_right</span></a>'
      );
    }).join("");

    var isMac = /Mac|iPhone|iPad|iPod/i.test(navigator.platform || "");
    var kbdHint = isMac ? "⌘K" : "Ctrl K";

    var header = document.createElement("header");
    header.className = "ws-header fixed inset-x-0 top-0 z-50";
    header.innerHTML =
      '<div class="mx-auto flex h-[60px] w-full items-center justify-between gap-4 px-5 lg:px-7">' +
      '<div class="flex min-w-0 items-center gap-3">' +
      '<a class="flex shrink-0 items-center gap-2.5 transition-opacity hover:opacity-85" href="' + url("pages/home.html") + '" aria-label="信师通首页">' +
      BRAND_SVG +
      '<span class="flex items-baseline gap-2">' +
      '<span class="text-[16px] font-bold tracking-tight text-primary">信师通</span>' +
      '<span class="text-[11.5px] font-medium tracking-wide text-outline">InfoTeach</span>' +
      "</span></a></div>" +
      '<div class="flex shrink-0 items-center gap-2.5">' +
      '<div class="relative hidden items-center md:flex">' +
      '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="pointer-events-none absolute left-3.5 text-outline"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>' +
      '<input id="te-search" type="search" aria-label="搜索考点微课" class="h-9 w-56 rounded-full border border-slate-900/[0.06] bg-white/80 pl-9 pr-14 text-[13px] text-primary placeholder:text-outline/70 transition focus:w-64 focus:border-accent/40 focus:bg-white focus:outline-none focus:ring-4 focus:ring-accent/10" placeholder="搜索考点微课…" />' +
      '<kbd class="pointer-events-none absolute right-2.5 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-outline">' + kbdHint + "</kbd>" +
      "</div>" +
      '<button id="te-notify" type="button" aria-label="消息通知" title="消息通知" class="relative flex h-9 w-9 items-center justify-center rounded-full text-on-surface-variant transition-colors hover:bg-slate-900/[0.05] hover:text-primary">' +
      '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>' +
      '<span id="te-notify-dot" hidden class="absolute right-2 top-2 h-2 w-2 rounded-full bg-accent ring-2 ring-[#F8F9FB]"></span>' +
      "</button>" +
      '<button id="te-menu-btn" type="button" aria-label="打开菜单" aria-expanded="false" aria-controls="te-mobile-nav" class="flex h-9 w-9 items-center justify-center rounded-full text-on-surface-variant transition-colors hover:bg-slate-900/[0.05] xl:hidden">' +
      '<span class="material-symbols-outlined notranslate text-[22px]" translate="no">menu</span>' +
      "</button>" +
      "</div></div>" +
      '<nav id="te-mobile-nav" class="hidden border-t border-slate-900/[0.06] bg-white px-5 py-3 shadow-floating xl:hidden" aria-label="移动端导航">' +
      '<div class="flex flex-col gap-1">' + mobileNavHtml + "</div></nav>";

    body.insertBefore(header, body.firstChild);

    var menuBtn = header.querySelector("#te-menu-btn");
    var mobileNav = header.querySelector("#te-mobile-nav");
    menuBtn.addEventListener("click", function () {
      var open = !mobileNav.classList.contains("hidden");
      mobileNav.classList.toggle("hidden", open);
      menuBtn.setAttribute("aria-expanded", String(!open));
      menuBtn.querySelector(".material-symbols-outlined").textContent = open ? "menu" : "close";
    });

    var search = header.querySelector("#te-search");
    var cmdCtrl = null;
    function openCommand(q) {
      if (!cmdCtrl && window.XX_UI && window.XX_UI.initCommandPalette) {
        cmdCtrl = window.XX_UI.initCommandPalette(ROOT);
      }
      if (cmdCtrl) {
        cmdCtrl.open(q || "");
        return true;
      }
      return false;
    }
    search.addEventListener("focus", function () {
      if (openCommand(search.value)) {
        search.blur();
      }
    });
    search.addEventListener("click", function () {
      openCommand(search.value);
    });
    search.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && search.value.trim()) {
        window.location.href = url("pages/courses.html") + "?q=" + encodeURIComponent(search.value.trim());
      }
    });
    document.addEventListener("keydown", function (e) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (!openCommand("")) {
          search.focus();
          search.select();
        }
      }
    });

    function syncThemeIcons() {
      var dark = window.TE && window.TE.getTheme ? window.TE.getTheme() === "dark" : document.documentElement.classList.contains("lg-dark");
      document.querySelectorAll("[data-theme-icon]").forEach(function (ic) {
        ic.textContent = dark ? "light_mode" : "dark_mode";
      });
      document.querySelectorAll("[data-lg-theme-toggle]").forEach(function (el) {
        el.setAttribute("aria-checked", String(dark));
        el.classList.toggle("is-dark", dark);
      });
    }
    window.addEventListener("infoteach:theme", syncThemeIcons);
    syncThemeIcons();

    /* 悬浮圆角液态玻璃消息通知面板（与左侧液态玻璃侧边栏对称呼应） */
    var notifyBtn = header.querySelector("#te-notify");
    var notifyDot = header.querySelector("#te-notify-dot");
    var notifOverlay = document.createElement("div");
    notifOverlay.id = "te-notif-drawer";
    notifOverlay.className = "fixed inset-0 z-[96] hidden";
    notifOverlay.innerHTML =
      '<div class="lg-notif-scrim" data-notif-close></div>' +
      '<aside role="dialog" aria-modal="true" aria-label="站内消息通知" class="te-drawer-panel lg-notif-drawer">' +
      '<div class="lg-notif-head">' +
      '<div><div class="lg-notif-kicker"><span class="lg-notif-pulse"></span><span>实时通知</span></div><h2 class="mt-1 text-[17px] font-bold text-primary">消息通知</h2><p class="mt-0.5 text-[12px] text-outline">教师批改与复核动态实时送达</p></div>' +
      '<div class="flex items-center gap-2">' +
      '<button type="button" id="te-notif-readall" class="lg-notif-readall">全部已读</button>' +
      '<button type="button" data-notif-close aria-label="关闭通知" class="lg-notif-close"><span class="material-symbols-outlined notranslate text-[18px]" translate="no">close</span></button>' +
      "</div></div>" +
      '<div id="te-notif-list" class="lg-notif-list"></div>' +
      "</aside>";
    body.appendChild(notifOverlay);

    function refreshNotifications(renderList) {
      if (!window.TE_AUTH || !window.TE_AUTH.getToken || !window.TE_AUTH.getToken()) return;
      window.TE_AUTH.request("/api/notifications")
        .then(function (data) {
          var unread = Number((data && data.unreadCount) || 0);
          if (notifyDot) notifyDot.hidden = unread <= 0;
          if (!renderList) return;
          var list = notifOverlay.querySelector("#te-notif-list");
          var items = (data && data.items) || [];
          if (!items.length) {
            list.innerHTML =
              '<div class="lg-notif-empty"><span class="material-symbols-outlined notranslate text-[28px] text-accent/70" translate="no">notifications_none</span><div class="mt-2 font-semibold text-primary">暂无消息通知</div><p class="mt-1 text-[12px] text-outline">指导教师点评你的教案或试讲后会实时出现在这里</p></div>';
            return;
          }
          list.innerHTML = items
            .map(function (n) {
              return (
                '<button type="button" data-nid="' + n.id + '" data-nlink="' + escapeHtml(n.linkUrl || "") + '" class="lg-notif-item ' +
                (n.isRead ? "is-read" : "is-unread") +
                '"><div class="flex items-start justify-between gap-3">' +
                '<span class="font-semibold leading-snug text-primary">' +
                (n.isRead ? "" : '<span class="mr-2 inline-block h-2 w-2 rounded-full bg-accent shadow-[0_0_8px_rgba(37,99,235,0.75)] align-middle"></span>') +
                escapeHtml(n.title) + "</span>" +
                '<span class="tabular shrink-0 text-[11px] text-outline">' + escapeHtml(String(n.createdAt || "").slice(5, 16).replace("T", " ")) + "</span></div>" +
                '<p class="mt-2 text-[12.5px] leading-relaxed text-on-surface-variant">' + escapeHtml(n.body) + "</p></button>"
              );
            })
            .join("");

          list.querySelectorAll("[data-nid]").forEach(function (btn) {
            btn.addEventListener("click", function () {
              var id = btn.getAttribute("data-nid");
              var link = btn.getAttribute("data-nlink");
              window.TE_AUTH.request("/api/notifications/" + id + "/read", { method: "POST" }).catch(function () {});
              notifOverlay.classList.add("hidden");
              if (link) {
                window.location.href = link.indexOf("/") === -1 ? url("pages/" + link) : link;
              } else {
                refreshNotifications(false);
              }
            });
          });
        })
        .catch(function () {});
    }

    notifOverlay.querySelectorAll("[data-notif-close]").forEach(function (el) {
      el.addEventListener("click", function () { notifOverlay.classList.add("hidden"); });
    });
    notifOverlay.querySelector("#te-notif-readall").addEventListener("click", function () {
      if (!window.TE_AUTH) return;
      window.TE_AUTH.request("/api/notifications/read-all", { method: "POST" })
        .then(function () {
          refreshNotifications(true);
          window.TE.toast("已全部标记已读", "", "info");
        })
        .catch(function () {});
    });
    notifyBtn.addEventListener("click", function () {
      notifOverlay.classList.remove("hidden");
      refreshNotifications(true);
    });
    setTimeout(function () { refreshNotifications(false); }, 500);
  }

  function buildSidebar() {
    if (!HAS_SIDEBAR) return;
    var current = activeKey();
    var isDark = document.documentElement.classList.contains("lg-dark");
    var sidebar = document.createElement("aside");
    sidebar.className = "ws-sidebar";
    sidebar.innerHTML =
      '<button id="sidebar-toggle" type="button" class="lg-collapse-orb" aria-label="折叠侧边栏" aria-expanded="true">' +
      '<span class="material-symbols-outlined notranslate text-[17px] transition-transform" translate="no">chevron_left</span></button>' +
      '<div class="sidebar-heading"><span>备考工作台</span></div>' +
      '<nav class="lg-liquid-nav" aria-label="备考导航">' +
      '<span class="lg-nav-drop" aria-hidden="true"></span>' +
      NAV_ITEMS.map(function (item) {
        return (
          '<a title="' + item.label + '" aria-label="' + item.label + '" href="' + url(item.file) + '"' +
          (item.key === current ? ' aria-current="page"' : "") +
          '><span class="material-symbols-outlined notranslate text-[19px]" translate="no" aria-hidden="true">' + item.icon + '</span><span class="sidebar-label">' + item.label + "</span></a>"
        );
      }).join("") +
      '</nav><div class="sidebar-bottom">' +
      '<a class="sidebar-help text-accent hover:bg-accent-soft/70" href="' + url("pages/home.html#pricing-section") + '"><span class="material-symbols-outlined notranslate text-[18px] text-accent" translate="no">diamond</span><span class="sidebar-label font-semibold">备考方案 · 玻璃卡</span></a>' +
      '<a id="te-teacher-entry" class="sidebar-help" href="' + url("pages/teacher.html") + '" hidden><span class="material-symbols-outlined notranslate text-[18px]" translate="no">school</span><span class="sidebar-label">教师工作台</span></a>' +
      '<a id="te-admin-entry" class="sidebar-help" href="' + url("pages/admin.html") + '" hidden><span class="material-symbols-outlined notranslate text-[18px]" translate="no">admin_panel_settings</span><span class="sidebar-label">管理后台</span></a>' +
      '<button type="button" id="lg-sidebar-night" role="switch" aria-checked="' + String(isDark) + '" data-lg-theme-toggle class="lg-theme-row' + (isDark ? " is-dark" : "") + '">' +
      '<span class="flex items-center gap-2"><span class="material-symbols-outlined notranslate text-[17px]" translate="no" data-theme-icon>' + (isDark ? "light_mode" : "dark_mode") + '</span><span class="sidebar-label">暗夜玻璃</span></span>' +
      '<span class="lg-switch" aria-hidden="true"></span></button>' +
      '<div class="sidebar-user">' +
      '<a class="sidebar-user-main" href="' + url("pages/profile.html") + '" title="个人备考档案">' +
      '<span class="sidebar-avatar" aria-hidden="true" data-user-initial>?</span>' +
      '<span class="sidebar-user-text sidebar-label"><b data-user-name>考生</b><small data-user-role>备考考生</small></span>' +
      "</a>" +
      '<button type="button" data-logout class="sidebar-logout" aria-label="退出登录" title="退出登录">' +
      '<span class="material-symbols-outlined notranslate text-[18px]" translate="no">logout</span>' +
      "</button></div></div>";
    body.appendChild(sidebar);

    /* 水滴拉伸液态高亮胶囊交互（复刻视频 Vertix / CODEXR） */
    var navEl = sidebar.querySelector("nav.lg-liquid-nav");
    var dropEl = sidebar.querySelector(".lg-nav-drop");
    var navLinks = Array.prototype.slice.call(navEl.querySelectorAll("a"));
    var activeLink = navEl.querySelector('a[aria-current="page"]') || navLinks[0];
    var lastY = activeLink ? activeLink.offsetTop : 0;
    var stretchTimer = 0;

    function moveDropTo(link, animateStretch) {
      if (!link || !dropEl) return;
      var targetY = link.offsetTop;
      var targetH = link.offsetHeight || 42;
      var dist = Math.abs(targetY - lastY);
      dropEl.style.opacity = "1";
      dropEl.style.height = targetH + "px";
      if (animateStretch && dist > 6) {
        var sy = Math.min(1.36, 1 + dist / 145);
        var sx = Math.max(0.93, 1 - dist / 900);
        dropEl.style.transform =
          "translate3d(0," + targetY + "px,0) scaleY(" + sy.toFixed(3) + ") scaleX(" + sx.toFixed(3) + ")";
        window.clearTimeout(stretchTimer);
        stretchTimer = window.setTimeout(function () {
          dropEl.style.transform = "translate3d(0," + targetY + "px,0) scaleY(1) scaleX(1)";
        }, 145);
      } else {
        dropEl.style.transform = "translate3d(0," + targetY + "px,0) scaleY(1) scaleX(1)";
      }
      lastY = targetY;
    }

    navLinks.forEach(function (a) {
      a.addEventListener("pointerenter", function () {
        moveDropTo(a, true);
      });
    });
    navEl.addEventListener("pointerleave", function () {
      moveDropTo(activeLink, true);
    });
    window.addEventListener("resize", function () {
      if (activeLink && activeLink.offsetHeight > 0) {
        moveDropTo(activeLink, false);
      }
    });
    window.requestAnimationFrame(function () {
      moveDropTo(activeLink, false);
    });

    /* 侧栏暗夜模式拨动开关 */
    var nightBtn = sidebar.querySelector("#lg-sidebar-night");
    if (nightBtn) {
      nightBtn.addEventListener("click", function () {
        var next = window.TE && window.TE.toggleTheme ? window.TE.toggleTheme() : "dark";
        if (window.TE && window.TE.toast) {
          window.TE.toast(
            next === "dark" ? "已开启暗夜极光液态玻璃" : "已切回日间冰透液态玻璃",
            next === "dark" ? "深邃蓝紫流光护眼模式" : "清透云白学习模式",
            "info"
          );
        }
      });
    }

    (function applyCachedUser(tries) {
      if (window.TE_AUTH && window.TE_AUTH.getUser && window.TE_AUTH.applyUser) {
        var cachedUser = window.TE_AUTH.getUser();
        if (cachedUser) {
          window.TE_AUTH.applyUser(cachedUser);
          var adminEntry = sidebar.querySelector("#te-admin-entry");
          if (adminEntry && cachedUser.role === "admin") adminEntry.hidden = false;
          var teacherEntry = sidebar.querySelector("#te-teacher-entry");
          if (teacherEntry && (cachedUser.role === "teacher" || cachedUser.role === "admin")) teacherEntry.hidden = false;
        }
        return;
      }
      if ((tries || 0) < 40) window.setTimeout(function () { applyCachedUser((tries || 0) + 1); }, 50);
    })(0);

    sidebar.querySelector("#sidebar-toggle").addEventListener("click", function () {
      var collapsed = body.classList.toggle("sidebar-collapsed");
      this.setAttribute("aria-expanded", String(!collapsed));
      this.setAttribute("aria-label", collapsed ? "展开侧边栏" : "折叠侧边栏");
      window.setTimeout(function () {
        moveDropTo(activeLink, false);
      }, 250);
    });
  }

  function ensureAmbientBg() {
    if (document.querySelector(".lg-ambient-bg")) return;
    var bg = document.createElement("div");
    bg.className = "lg-ambient-bg";
    bg.setAttribute("aria-hidden", "true");
    body.insertBefore(bg, body.firstChild);
  }

  function buildFooter() {
    var footer = document.createElement("footer");
    footer.className = "w-full border-t border-slate-900/[0.04] py-6 " + (HAS_SIDEBAR ? "xl:pl-[224px]" : "");
    footer.innerHTML =
      '<div class="mx-auto flex w-full max-w-[1040px] flex-wrap items-center justify-between gap-3 px-6 text-[12px] text-slate-400">' +
      "<span>信师通（InfoTeach）· 大学生信息技术教资智能备考平台</span>" +
      "<span>© 2026 InfoTeach</span>" +
      "</div>";
    body.appendChild(footer);
  }

  /* 保留空兼容方法，不再把笨重续播条塞进顶栏 */
  window.TE_LAYOUT = { renderContinueReminder: function () {} };

  function ensureFluidMotion() {
    if (!document.querySelector('script[data-te-fluid="1"]')) {
      var s = document.createElement("script");
      s.src = url("assets/js/fluid-motion.js") + "?v=20261201v4";
      s.setAttribute("data-te-fluid", "1");
      document.body.appendChild(s);
    }
    if (!document.querySelector('script[data-xx-ui="1"]')) {
      var x = document.createElement("script");
      x.src = url("assets/js/xiaxia-ui.js") + "?v=20261201v4";
      x.setAttribute("data-xx-ui", "1");
      x.onload = function () {
        if (window.XX_UI && window.XX_UI.initCommandPalette && body.getAttribute("data-layout") !== "bare") {
          window.XX_UI.initCommandPalette(ROOT);
        }
        if (window.XX_UI && window.XX_UI.scanAll) {
          window.XX_UI.scanAll(document);
        }
      };
      document.body.appendChild(x);
    }
  }

  function init() {
    var main = document.querySelector("main");
    if (main && !main.id) main.id = "main-content";
    ensureAmbientBg();
    if (body.getAttribute("data-layout") !== "bare") {
      buildHeader();
      buildSidebar();
      buildFooter();
    }
    ensureFluidMotion();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})(window, document);
