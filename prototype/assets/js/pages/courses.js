(function initCoursesPage() {
  "use strict";
  var activeSubject = "all";
  var searchEl = document.getElementById("courseSearch");

  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  /* 优先匹配极简科技风定制 SVG 封面，告别违和的老旧视频截帧 */
  function pickCourseCover(course) {
    var title = String((course && course.title) || "");
    var subject = String((course && course.subject) || "");
    if (/Python|算法|编程|程序/i.test(title)) return "../assets/img/covers/cover-python.svg";
    if (/网络|IP|TCP|子网|协议/i.test(title)) return "../assets/img/covers/cover-network.svg";
    if (/教学设计|教案|核心素养|案例/i.test(title)) return "../assets/img/covers/cover-design.svg";
    if (/结构化|答辩|德育|综合素质|教育知识|科一|科二/i.test(title)) return "../assets/img/covers/cover-struct.svg";
    if (/试讲|面试|导入|板书/i.test(title)) return "../assets/img/covers/cover-trial.svg";
    if (/数据库|SQL|信息系统|E-R/i.test(title)) return "../assets/img/covers/cover-db.svg";
    if (/面试/.test(subject)) return "../assets/img/covers/cover-trial.svg";
    if (/教学设计/.test(subject)) return "../assets/img/covers/cover-design.svg";
    if (/科一|科二/.test(subject)) return "../assets/img/covers/cover-struct.svg";
    var raw = course && course.coverUrl;
    if (raw && raw.indexOf("/uploads/") === 0 && window.TE_AUTH && window.TE_AUTH.API_BASE) {
      return window.TE_AUTH.API_BASE + raw;
    }
    return "../assets/img/covers/cover-python.svg";
  }

  function loadCourses() {
    var qs = "?limit=30";
    var q = searchEl.value.trim();
    if (q) qs += "&q=" + encodeURIComponent(q);
    if (activeSubject !== "all") qs += "&subject=" + encodeURIComponent(activeSubject);

    window.TE_API.get("/api/courses" + qs).then(function (data) {
      var items = data.items || [];
      document.getElementById("courseCount").textContent = "共 " + items.length + " 门微课";
      var grid = document.getElementById("courseGrid");
      var empty = document.getElementById("courseEmpty");

      if (!items.length) {
        grid.innerHTML = "";
        empty.hidden = false;
        return;
      }
      empty.hidden = true;
      grid.innerHTML = items.map(function (c) {
        var pct = c.progressPercent || 0;
        var statusText = pct === 100 ? "已学完" : pct > 0 ? "已学 " + pct + "%" : "未开始";
        var statusCls = pct === 100 ? "text-tertiary font-medium" : pct > 0 ? "text-accent font-medium" : "text-outline";
        return (
          '<a href="course-learn.html?course=' + c.id + '" data-tilt-card class="it-card it-card-hover group flex flex-col overflow-hidden">' +
          '<div class="relative aspect-[16/10] overflow-hidden bg-[#F1F5F9]">' +
          '<img src="' + esc(pickCourseCover(c)) + '" alt="" class="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]" />' +
          '<span class="absolute left-3.5 top-3.5 rounded-full bg-white/90 px-3 py-1 text-[11px] font-semibold text-primary backdrop-blur-sm shadow-sm">' + esc(c.subject) + "</span>" +
          '<span class="absolute right-3.5 top-3.5 rounded-full bg-slate-900/65 px-2.5 py-0.5 text-[11px] font-medium text-white backdrop-blur-sm">' + esc(c.lessonCount || 0) + " 讲</span>" +
          "</div>" +
          '<div class="flex flex-1 flex-col justify-between p-6">' +
          '<div><h2 class="text-[16px] font-bold leading-snug text-primary transition-colors group-hover:text-accent">' + esc(c.title) + "</h2>" +
          '<p class="mt-2 line-clamp-2 text-[13px] leading-[1.65] text-on-surface-variant">' + esc(c.summary || "") + "</p></div>" +
          '<div class="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 text-[12.5px]">' +
          '<span class="' + statusCls + '">' + esc(statusText) + "</span>" +
          '<span class="font-semibold text-primary transition-colors group-hover:text-accent">进入学习 →</span></div></div></a>'
        );
      }).join("");
    }).catch(function (err) {
      window.TE.toast("加载微课失败", err.message, "error");
    });
  }

  document.querySelectorAll("[data-subject]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      activeSubject = btn.getAttribute("data-subject");
      document.querySelectorAll("[data-subject]").forEach(function (b) {
        var on = b === btn;
        b.className = on
          ? "rounded-full bg-primary px-4 py-1.5 text-[13px] font-semibold text-white shadow-sm transition"
          : "rounded-full bg-white px-4 py-1.5 text-[13px] font-medium text-slate-600 ring-1 ring-slate-900/[0.06] transition hover:bg-slate-50 hover:text-primary";
      });
      loadCourses();
    });
  });

  var qParam = window.TE.param("q");
  if (qParam) searchEl.value = qParam;
  searchEl.addEventListener("input", loadCourses);
  loadCourses();
})();
