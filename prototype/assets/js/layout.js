/* =========================================================
 * 第三只眼 · 全局布局
 * 职责：
 *   1. 注入统一的顶栏、左侧导航（与首页同款）与页脚，保证所有页面
 *      的排版骨架完全一致。
 *   2. 根据 <body data-page="..."> 高亮当前一级导航（PRD 7.3）。
 *   3. 提供“原型地图”浮层，方便评审 / 答辩时直达任意页面。
 *
 * 页面约定：
 *   <body class="workspace" data-root=".." data-page="home">
 *   data-root：相对项目根目录的层级，index.html 为 "."，pages/*.html 为 ".."
 *   data-page：home | courses | observe | lesson-review | profile | index
 *   body 加 no-sidebar 类时不渲染左侧导航（登录页等外壳页）
 * ========================================================= */
(function (window, document) {
  "use strict";

  var body = document.body;
  var ROOT = body.getAttribute("data-root") || ".";
  var PAGE = body.getAttribute("data-page") || "";
  var IS_WORKSPACE = body.classList.contains("workspace");
  var HAS_SIDEBAR = IS_WORKSPACE && !body.classList.contains("no-sidebar");

  var NAV_ITEMS = [
    { key: "home", label: "首页", file: "pages/home.html" },
    { key: "courses", label: "课程学习", file: "pages/courses.html" },
    { key: "observe", label: "课堂观察", file: "pages/observe.html" },
    {
      key: "lesson-review",
      label: "AI 评教案",
      file: "pages/lesson-review.html",
    },
    {
      key: "speaking",
      label: "AI 说课",
      file: "pages/speaking.html",
    },
    { key: "profile", label: "个人档案", file: "pages/profile.html" },
  ];

  var NAV_ICONS = [
    "space_dashboard",
    "menu_book",
    "frame_inspect",
    "fact_check",
    "record_voice_over",
    "person",
  ];

  var ACTIVE_MAP = {
    "course-learn": "courses",
    "observe-workbench": "observe",
    "observe-report": "observe",
    "lesson-review-status": "lesson-review",
    "lesson-review-report": "lesson-review",
    "speaking-report": "speaking",
    "profile-edit": "profile",
  };

  var PAGE_GROUPS = [
    {
      title: "原型入口",
      items: [
        {
          file: "overview.html",
          label: "原型总览",
          desc: "页面地图、跳转规则与设计说明",
        },
      ],
    },
    {
      title: "主流程",
      items: [
        {
          file: "pages/home.html",
          label: "首页学习工作台",
          desc: "学习入口 · 每日打卡",
        },
        {
          file: "pages/courses.html",
          label: "课程列表",
          desc: "搜索、筛选、课程卡片",
        },
        {
          file: "pages/course-learn.html",
          label: "课程学习页",
          desc: "视频、章节目录、学习任务",
        },
        {
          file: "pages/observe.html",
          label: "课堂观察任务",
          desc: "已授权课例与我的记录",
        },
        {
          file: "pages/observe-workbench.html",
          label: "课堂观察工作台",
          desc: "时间戳标注 + 评课撰写",
        },
        {
          file: "pages/observe-report.html",
          label: "观察能力报告",
          desc: "注意 / 推理 / 表述三维反馈",
        },
        {
          file: "pages/lesson-review.html",
          label: "AI 评教案 · 新建评价",
          desc: "学段学科、教案文本、文档提交",
        },
        {
          file: "pages/lesson-review-status.html",
          label: "教案分析进度",
          desc: "待分析 / 分析中 / 失败 / 完成",
        },
        {
          file: "pages/lesson-review-report.html",
          label: "教案评价报告",
          desc: "六维结果、原文依据与修改建议",
        },
        {
          file: "pages/speaking.html",
          label: "AI 说课实训",
          desc: "说课提纲、视频元信息提交与历史作品",
        },
        {
          file: "pages/speaking-report.html",
          label: "说课评价报告",
          desc: "五维形成性诊断与改进建议",
        },
        {
          file: "pages/profile.html",
          label: "个人中心",
          desc: "学习日历、记录与成长概览",
        },
        {
          file: "pages/profile-edit.html",
          label: "编辑资料",
          desc: "头像、个人信息与密码管理",
        },
      ],
    },
    {
      title: "辅助页面",
      items: [
        { file: "pages/login.html", label: "登录 / 注册", desc: "账号入口" },
        {
          file: "pages/404.html",
          label: "404 页面",
          desc: "内容不可用 / 无权限",
        },
      ],
    },
    {
      title: "设计归档",
      items: [
        {
          file: "archive/originals/home-alt-1.html",
          label: "首页备选方案 A",
          desc: "Stitch 原始稿 _3",
        },
        {
          file: "archive/originals/home-alt-2.html",
          label: "首页备选方案 B",
          desc: "Stitch 原始稿 _5",
        },
        {
          file: "archive/originals/observe-workbench-alt.html",
          label: "观察台备选方案",
          desc: "Stitch 原始稿 _4",
        },
        {
          file: "archive/originals/speaking-report-alt.html",
          label: "报告页备选方案",
          desc: "Stitch 原始稿 ai_2",
        },
      ],
    },
  ];

  function url(file) {
    return ROOT + "/" + file;
  }

  function activeKey() {
    return ACTIVE_MAP[PAGE] || PAGE;
  }

  /* ---------- 顶部导航 ---------- */
  function buildHeader() {
    var current = activeKey();

    var mobileNavHtml = NAV_ITEMS.map(function (item) {
      var active = item.key === current;
      return (
        '<a class="flex items-center justify-between rounded-lg px-space-md py-space-sm font-label-lg text-label-lg ' +
        (active
          ? "bg-secondary-container text-on-primary-container font-semibold"
          : "text-on-surface-variant hover:bg-surface-container-high") +
        '"' +
        (active ? ' aria-current="page"' : "") +
        ' href="' +
        url(item.file) +
        '">' +
        item.label +
        '<span class="material-symbols-outlined text-[18px]">chevron_right</span></a>'
      );
    }).join("");

    var isMac = /Mac|iPhone|iPad|iPod/i.test(navigator.platform || "");
    var kbdHint = isMac ? "⌘K" : "Ctrl K";

    var header = document.createElement("header");
    header.className =
      "fixed inset-x-0 top-0 z-50 border-b border-outline-variant/40 bg-surface-container-lowest/90 backdrop-blur-md";
    header.innerHTML =
      '<div class="mx-auto flex h-16 w-full max-w-[1440px] items-center justify-between gap-space-md px-margin-mobile lg:px-margin">' +
      '<div class="flex min-w-0 flex-1 items-center gap-space-lg">' +
      '<a class="flex shrink-0 items-center gap-space-sm" href="' +
      url("pages/home.html") +
      '" aria-label="第三只眼首页">' +
      '<svg class="h-9 w-9 shrink-0" viewBox="0 0 64 64" fill="none" aria-hidden="true">' +
      '<path d="M12 12H36A10 10 0 0 1 36 32H26M36 32A10 10 0 0 1 36 52H12" stroke="#1F3D4F" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<circle cx="37" cy="22" r="4.5" fill="#B26B3F"/>' +
      '<path d="M5 2H10V10H2V5A3 3 0 0 1 5 2Z" fill="#1F3D4F"/>' +
      '<path d="M53 62H48V54H56V59A3 3 0 0 1 53 62Z" fill="#1F3D4F"/>' +
      "</svg>" +
      '<span class="flex min-w-0 flex-col font-sans">' +
      '<span class="truncate text-[17px] font-bold leading-tight tracking-tight text-primary">第三只眼</span>' +
      '<span class="truncate text-[12px] font-normal text-on-surface-variant">师范生课堂观察与教学训练</span>' +
      "</span>" +
      "</a>" +
      "</div>" +
      '<div class="flex shrink-0 items-center gap-space-sm md:gap-space-md">' +
      '<div class="relative hidden items-center md:flex">' +
      '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="pointer-events-none absolute left-3 text-on-surface-variant"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>' +
      '<input id="te-search" type="search" aria-label="搜索课程" class="w-52 rounded-full bg-surface-container-low py-2 pl-9 pr-14 font-body-sm text-body-sm text-on-surface placeholder:text-on-surface-variant/60 focus:bg-surface-container-lowest focus:outline-none focus:ring-2 focus:ring-primary/10 lg:w-60" placeholder="搜索课程…" />' +
      '<kbd class="pointer-events-none absolute right-3 rounded bg-surface-container-high px-1.5 py-0.5 font-label-sm text-[10px] text-on-surface-variant">' +
      kbdHint +
      "</kbd>" +
      "</div>" +
      '<button id="te-notify" type="button" aria-label="消息通知" title="消息通知" class="relative rounded-lg p-2 text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-on-surface">' +
      '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>' +
      '<span id="te-notify-dot" hidden class="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-accent ring-2 ring-white"></span>' +
      "</button>" +
      '<button id="te-menu-btn" type="button" aria-label="打开菜单" aria-expanded="false" aria-controls="te-mobile-nav" class="rounded-lg p-2 text-on-surface-variant transition-colors hover:bg-surface-container-high xl:hidden">' +
      '<span class="material-symbols-outlined notranslate text-[24px]" translate="no">menu</span>' +
      "</button>" +
      '<div id="te-head-continue" class="hidden min-w-0 items-center"></div>' +
      "</div>" +
      "</div>" +
      '<nav id="te-mobile-nav" class="hidden border-t border-outline-variant/40 bg-surface-container-lowest px-margin-mobile py-space-sm xl:hidden" aria-label="移动端导航">' +
      '<div class="flex flex-col gap-1">' +
      mobileNavHtml +
      "</div>" +
      "</nav>";

    body.insertBefore(header, body.firstChild);
    if (IS_WORKSPACE) header.classList.add("ws-header");

    var menuBtn = header.querySelector("#te-menu-btn");
    var mobileNav = header.querySelector("#te-mobile-nav");
    menuBtn.addEventListener("click", function () {
      var open = !mobileNav.classList.contains("hidden");
      mobileNav.classList.toggle("hidden", open);
      menuBtn.setAttribute("aria-expanded", String(!open));
      menuBtn.querySelector(".material-symbols-outlined").textContent = open
        ? "menu"
        : "close";
    });

    if (IS_WORKSPACE) {
      document.addEventListener("keydown", function (e) {
        if (mobileNav.classList.contains("hidden")) return;
        if (e.key === "Escape") {
          menuBtn.click();
          menuBtn.focus();
        }
        if (e.key === "Tab") {
          var links = Array.from(mobileNav.querySelectorAll("a"));
          var first = links[0],
            last = links[links.length - 1];
          if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            menuBtn.focus();
          } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            menuBtn.focus();
          } else if (e.shiftKey && document.activeElement === menuBtn) {
            e.preventDefault();
            last.focus();
          } else if (!e.shiftKey && document.activeElement === menuBtn) {
            e.preventDefault();
            first.focus();
          }
        }
      });
      menuBtn.addEventListener("click", function () {
        if (!mobileNav.classList.contains("hidden"))
          mobileNav.querySelector("a").focus();
      });
    }

    var search = header.querySelector("#te-search");
    search.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && search.value.trim()) {
        window.location.href =
          url("pages/courses.html") +
          "?q=" +
          encodeURIComponent(search.value.trim());
      }
    });

    document.addEventListener("keydown", function (e) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        search.focus();
        search.select();
      }
    });

    /* ---------- 真实站内通知抽屉 ---------- */
    var notifyBtn = header.querySelector("#te-notify");
    var notifyDot = header.querySelector("#te-notify-dot");
    var notifOverlay = document.createElement("div");
    notifOverlay.id = "te-notif-drawer";
    notifOverlay.className = "fixed inset-0 z-[96] hidden";
    notifOverlay.innerHTML =
      '<div class="absolute inset-0 bg-on-surface/25 backdrop-blur-[2px]" data-notif-close></div>' +
      '<aside role="dialog" aria-modal="true" aria-label="站内消息通知" class="te-drawer-panel absolute right-0 top-0 flex h-full w-full max-w-md flex-col border-l border-outline-variant/60 bg-surface-container-lowest shadow-floating">' +
      '<div class="flex items-center justify-between border-b border-outline-variant/50 px-5 py-4">' +
      '<div><h2 class="text-[16px] font-bold text-primary">消息通知</h2><p class="text-[12px] text-outline">教师点评与系统学习提醒实时推送</p></div>' +
      '<div class="flex items-center gap-2">' +
      '<button type="button" id="te-notif-readall" class="rounded-lg px-2.5 py-1 text-[12px] font-medium text-primary hover:bg-surface-container-low">全部已读</button>' +
      '<button type="button" data-notif-close aria-label="关闭通知" class="rounded-lg p-1.5 text-outline hover:bg-surface-container-low hover:text-primary"><span class="material-symbols-outlined notranslate text-[19px]" translate="no">close</span></button>' +
      "</div></div>" +
      '<div id="te-notif-list" class="flex-1 space-y-2.5 overflow-y-auto p-4 text-[13px]"></div>' +
      "</aside>";
    body.appendChild(notifOverlay);

    function escN(s) {
      return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    }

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
              '<div class="rounded-xl border border-dashed border-outline-variant py-12 text-center text-[13px] text-outline">暂无消息通知<br /><span class="text-[11px]">指导教师点评你的作业后，这里会立刻收到提醒。</span></div>';
            return;
          }
          list.innerHTML = items
            .map(function (n) {
              return (
                '<button type="button" data-nid="' + n.id + '" data-nlink="' + escN(n.linkUrl || "") + '" class="w-full rounded-xl border p-3.5 text-left transition-colors hover:bg-surface-container-low ' +
                (n.isRead ? "border-outline-variant/50 bg-white opacity-75" : "border-primary/25 bg-primary/[0.03]") +
                '">' +
                '<div class="flex items-start justify-between gap-2">' +
                '<span class="font-semibold text-primary">' + (n.isRead ? "" : '<span class="mr-1.5 inline-block h-2 w-2 rounded-full bg-accent"></span>') + escN(n.title) + "</span>" +
                '<span class="shrink-0 text-[11px] text-outline">' + escN(String(n.createdAt || "").slice(5, 16).replace("T", " ")) + "</span></div>" +
                '<p class="mt-1 text-[12px] leading-relaxed text-on-surface-variant">' + escN(n.body) + "</p></button>"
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

    setTimeout(function () { refreshNotifications(false); }, 600);
  }

  /* ---------- 左侧导航（所有内页与首页一致） ---------- */
  function buildSidebar() {
    if (!HAS_SIDEBAR) return;
    var current = activeKey();
    var sidebar = document.createElement("aside");
    sidebar.className = "ws-sidebar";
    sidebar.innerHTML =
      '<div class="sidebar-heading"><span>学习空间</span><button id="sidebar-toggle" type="button" aria-label="折叠侧边栏" aria-expanded="true"><span class="material-symbols-outlined">left_panel_close</span></button></div><nav aria-label="工作台导航">' +
      NAV_ITEMS.map(function (item, i) {
        return (
          '<a title="' +
          item.label +
          '" aria-label="' +
          item.label +
          '" href="' +
          url(item.file) +
          '"' +
          (item.key === current ? ' aria-current="page"' : "") +
          '><span class="material-symbols-outlined" aria-hidden="true">' +
          NAV_ICONS[i] +
          '</span><span class="sidebar-label">' +
          item.label +
          "</span></a>"
        );
      }).join("") +
      '</nav><div class="sidebar-bottom">' +
      '<a id="te-teacher-entry" class="sidebar-help" href="' +
      url("pages/teacher.html") +
      '" hidden><span class="material-symbols-outlined notranslate" translate="no">school</span><span class="sidebar-label">返回教师工作台</span></a>' +
      '<a id="te-admin-entry" class="sidebar-help" href="' +
      url("pages/admin.html") +
      '" hidden><span class="material-symbols-outlined notranslate" translate="no">admin_panel_settings</span><span class="sidebar-label">返回管理后台</span></a>' +
      '<button type="button" id="te-open-map" class="sidebar-help" style="width:100%;text-align:left;background:transparent;border:0;cursor:pointer"><span class="material-symbols-outlined notranslate" translate="no">map</span><span class="sidebar-label">全部页面</span></button>' +
      '<div class="sidebar-user">' +
      '<a class="sidebar-user-main" href="' +
      url("pages/profile.html") +
      '" title="个人中心与档案">' +
      '<span class="sidebar-avatar" aria-hidden="true" data-user-initial>?</span>' +
      '<span class="sidebar-user-text sidebar-label"><b data-user-name>同学</b><small data-user-role>师范生</small></span>' +
      "</a>" +
      '<button type="button" data-logout class="sidebar-logout" aria-label="退出登录" title="退出登录">' +
      '<span class="material-symbols-outlined">logout</span>' +
      "</button>" +
      "</div></div>";
    body.appendChild(sidebar);
    (function applyCachedUser(tries) {
      if (window.TE_AUTH && window.TE_AUTH.getUser && window.TE_AUTH.applyUser) {
        var cachedUser = window.TE_AUTH.getUser();
        if (cachedUser) {
          window.TE_AUTH.applyUser(cachedUser);
          var adminEntry = sidebar.querySelector("#te-admin-entry");
          if (adminEntry && cachedUser.role === "admin") {
            adminEntry.hidden = false;
          }
          var teacherEntry = sidebar.querySelector("#te-teacher-entry");
          if (teacherEntry && (cachedUser.role === "teacher" || cachedUser.role === "admin")) {
            teacherEntry.hidden = false;
          }
        }
        return;
      }
      if ((tries || 0) < 40) {
        window.setTimeout(function () {
          applyCachedUser((tries || 0) + 1);
        }, 50);
      }
    })(0);
    sidebar
      .querySelector("#sidebar-toggle")
      .addEventListener("click", function () {
        var collapsed = body.classList.toggle("sidebar-collapsed");
        this.setAttribute("aria-expanded", String(!collapsed));
        this.setAttribute(
          "aria-label",
          collapsed ? "展开侧边栏" : "折叠侧边栏",
        );
      });
  }

  /* ---------- 极简页脚 ---------- */
  function buildFooter() {
    var footer = document.createElement("footer");
    footer.className = "w-full border-t border-outline-variant/40 bg-surface py-6";
    footer.innerHTML =
      '<div class="mx-auto flex w-full max-w-[1280px] flex-wrap items-center justify-between gap-3 px-margin-mobile font-label-sm text-label-sm text-outline lg:px-margin">' +
      "<span>第三只眼 · 师范生课堂观察与教学训练平台</span>" +
      "<span>© 2026 第三只眼</span>" +
      "</div>";
    body.appendChild(footer);
  }

  /* ---------- 全部页面抽屉（收进侧栏底部，不再悬浮遮挡主内容） ---------- */
  function buildPrototypeMap() {
    var overlay = document.createElement("div");
    overlay.className = "fixed inset-0 z-[95] hidden";
    overlay.innerHTML =
      '<div class="absolute inset-0 bg-on-surface/30 backdrop-blur-[2px]" data-close></div>' +
      '<aside role="dialog" aria-modal="true" aria-labelledby="te-map-title" class="absolute right-0 top-0 flex h-full w-full max-w-md flex-col border-l border-outline-variant/60 bg-surface-container-lowest shadow-floating">' +
      '<div class="flex items-center justify-between border-b border-outline-variant/50 px-6 py-4">' +
      "<div>" +
      '<h2 id="te-map-title" class="font-headline-sm text-headline-sm font-bold text-on-surface">全部页面</h2>' +
      '<p class="mt-0.5 font-label-sm text-label-sm text-on-surface-variant">快速直达平台各功能页</p>' +
      "</div>" +
      '<button type="button" data-close aria-label="关闭页面导航" class="rounded-lg p-2 text-on-surface-variant hover:bg-surface-container-high">' +
      '<span class="material-symbols-outlined">close</span>' +
      "</button>" +
      "</div>" +
      '<div class="flex-1 overflow-y-auto px-6 py-4" data-list></div>' +
      "</aside>";

    var list = overlay.querySelector("[data-list]");
    PAGE_GROUPS.filter(function (g) {
      return g.title !== "设计归档";
    }).forEach(function (group) {
      var section = document.createElement("section");
      section.className = "mb-6";
      var items = group.items
        .map(function (item) {
          var href = ROOT + "/" + item.file;
          return (
            '<a class="group flex items-start justify-between gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-surface-container-low" href="' +
            href +
            '">' +
            '<span class="flex flex-col">' +
            '<span class="font-label-lg text-label-lg font-semibold text-on-surface">' +
            item.label +
            "</span>" +
            '<span class="font-label-sm text-label-sm text-on-surface-variant">' +
            item.desc +
            "</span>" +
            "</span>" +
            '<span class="material-symbols-outlined text-[18px] text-on-surface-variant transition-transform group-hover:translate-x-0.5">arrow_forward</span>' +
            "</a>"
          );
        })
        .join("");
      section.innerHTML =
        '<h3 class="mb-1 px-3 font-label-sm text-label-sm tracking-wider text-on-surface-variant">' +
        group.title +
        "</h3>" +
        '<div class="flex flex-col">' +
        items +
        "</div>";
      list.appendChild(section);
    });

    function open() {
      overlay.classList.remove("hidden");
      overlay.querySelector("[data-close]").focus();
    }
    function close() {
      overlay.classList.add("hidden");
    }

    var trigger = document.getElementById("te-open-map");
    if (trigger) trigger.addEventListener("click", open);
    overlay.querySelectorAll("[data-close]").forEach(function (el) {
      el.addEventListener("click", close);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !overlay.classList.contains("hidden")) close();
    });

    body.appendChild(overlay);
  }

  /* ---------- 主内容锚点（无障碍） ---------- */
  function ensureMainAnchor() {
    var main = document.querySelector("main");
    if (main && !main.id) main.id = "main-content";
  }

  /* ---------- data-href：让按钮也能像链接一样跳转 ---------- */
  function bindDataHref() {
    document.addEventListener("click", function (e) {
      var target = e.target.closest("[data-href]");
      if (!target) return;
      var href = target.getAttribute("data-href");
      if (href) window.location.href = href;
    });
  }

  /* ---------- 右上角「继续观看」提醒 ---------- */
  function clock(seconds) {
    var total = Math.max(0, Math.round(Number(seconds) || 0));
    return (
      Math.floor(total / 60) + ":" + String(total % 60).padStart(2, "0")
    );
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderContinueReminder(home) {
    var active = home && home.continueLearning;
    if (!active) return;
    var host = document.getElementById("te-head-continue");
    if (!host) return;

    var key = active.courseId + ":" + active.lessonId;
    try {
      if (window.sessionStorage.getItem("te.cbar.dismissed") === key) {
        return;
      }
    } catch (error) {
      /* 隐私模式下忽略 */
    }

    var percent = active.durationSeconds
      ? Math.min(
          100,
          Math.round(
            (active.lastPositionSeconds / active.durationSeconds) * 100,
          ),
        )
      : 0;
    var remain = Math.max(
      1,
      Math.round(
        (Number(active.durationSeconds) - Number(active.lastPositionSeconds)) /
          60,
      ),
    );
    var href =
      url("pages/course-learn.html") +
      "?course=" +
      active.courseId +
      "&lesson=" +
      active.lessonId;

    // 保留 hidden，仅在 xl (>=1280px) 宽屏显示续播条，防止中窄屏挤压顶栏 Logo
    host.classList.add("xl:flex");
    host.innerHTML =
      '<div class="te-hc">' +
      '<a class="te-hc-main" href="' +
      href +
      '">' +
      '<span class="te-hc-play"><span class="material-symbols-outlined notranslate" translate="no">play_arrow</span></span>' +
      '<span class="te-hc-text"><b>' +
      escapeHtml(active.courseTitle) +
      " <em>" +
      percent +
      "%</em></b><small>" +
      escapeHtml(active.title) +
      " · 余 " +
      remain +
      ' 分</small></span>' +
      '<span class="te-hc-cta">续播 →</span>' +
      "</a>" +
      '<button type="button" class="te-hc-close" data-close aria-label="关闭继续观看"><span class="material-symbols-outlined notranslate" translate="no">close</span></button>' +
      "</div>";

    host
      .querySelector("[data-close]")
      .addEventListener("click", function (event) {
        event.preventDefault();
        event.stopPropagation();
        try {
          window.sessionStorage.setItem("te.cbar.dismissed", key);
        } catch (error) {
          /* 忽略 */
        }
        host.innerHTML = "";
        host.classList.remove("xl:flex");
      });
  }

  function scheduleContinueReminder() {
    // 公开页、无顶栏页、或首页本身（首页会复用自己的 /api/home 响应）不额外发起请求
    if (
      body.getAttribute("data-layout") === "bare" ||
      PAGE === "index" ||
      PAGE === "login" ||
      PAGE === "404" ||
      PAGE === "home"
    ) {
      return;
    }
    var tries = 0;
    (function wait() {
      if (window.TE_API && window.TE_AUTH) {
        if (!window.TE_AUTH.getToken()) return;
        window.TE_API.get("/api/home")
          .then(renderContinueReminder)
          .catch(function () {
            /* 提醒是增强信息，失败不影响页面 */
          });
        return;
      }
      if (tries++ < 40) window.setTimeout(wait, 50);
    })();
  }

  window.TE_LAYOUT = {
    renderContinueReminder: renderContinueReminder,
  };

  /* ---------- 防止浏览器自动翻译破坏 Material Symbols 图标连字 ---------- */
  function protectIconLigatures(root) {
    var nodes = (root || document).querySelectorAll(".material-symbols-outlined");
    for (var i = 0; i < nodes.length; i += 1) {
      nodes[i].setAttribute("translate", "no");
      nodes[i].classList.add("notranslate");
    }
  }

  function init() {
    bindDataHref();
    ensureMainAnchor();
    if (body.getAttribute("data-layout") !== "bare") {
      buildHeader();
      buildSidebar();
      buildFooter();
    }
    buildPrototypeMap();
    scheduleContinueReminder();
    protectIconLigatures(document);

    if (!window.TE_FLUID && !document.querySelector('script[data-te-fluid]')) {
      var fluidScript = document.createElement("script");
      fluidScript.src = url("assets/js/fluid-motion.js?v=20261130");
      fluidScript.setAttribute("data-te-fluid", "1");
      document.body.appendChild(fluidScript);
    }

    if (typeof MutationObserver !== "undefined") {
      new MutationObserver(function (mutations) {
        for (var i = 0; i < mutations.length; i += 1) {
          var added = mutations[i].addedNodes;
          for (var j = 0; j < added.length; j += 1) {
            if (added[j].nodeType === 1) protectIconLigatures(added[j]);
          }
        }
      }).observe(body, { childList: true, subtree: true });
    }

    // 跳转链接必须排在 DOM 最前，键盘用户第一次 Tab 就能拿到
    var skip = document.createElement("a");
    skip.className = "skip-link";
    skip.href = "#main-content";
    skip.textContent = "跳到主要内容";
    body.insertBefore(skip, body.firstChild);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(window, document);
