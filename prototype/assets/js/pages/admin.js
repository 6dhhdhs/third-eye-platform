(function initAdminConsole() {
  "use strict";
  var activeSec = "overview";
  var activeSubType = "plans";

  var ROLE_LABELS = { student: "备考考生", teacher: "指导教师", admin: "管理员" };
  var TYPE_LABELS = { single: "单选", judge: "辨析", short: "简答", case: "材料/案例", essay: "写作" };

  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function switchSec(sec) {
    activeSec = sec;
    document.querySelectorAll(".admin-nav-btn").forEach(function (btn) {
      var on = btn.getAttribute("data-section") === sec;
      btn.className = on
        ? "admin-nav-btn flex w-full items-center gap-3 rounded-xl bg-white/10 px-3.5 py-2.5 text-left text-[13.5px] font-semibold text-white"
        : "admin-nav-btn flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-[13.5px] font-medium text-slate-300 transition hover:bg-white/[0.06] hover:text-white";
      var ico = btn.querySelector(".material-symbols-outlined");
      if (ico) ico.classList.toggle("text-blue-400", on);
    });
    document.querySelectorAll(".admin-section").forEach(function (el) {
      el.hidden = el.id !== "sec-" + sec;
    });
    var titles = { overview: "数据总览", resources: "题库与微课管理", users: "用户与权限", submissions: "备考内容审阅" };
    var titleEl = document.getElementById("adminViewTitle");
    titleEl.textContent = titles[sec] || "管理后台";
    if (window.TE_FLUID && window.TE_FLUID.playAnimate) {
      window.TE_FLUID.playAnimate(titleEl, "fadeInLeft");
      var secEl = document.getElementById("sec-" + sec);
      if (secEl) window.TE_FLUID.playAnimate(secEl, "fadeIn");
    }
    if (sec === "overview") loadOverview();
    else if (sec === "resources") loadResources();
    else if (sec === "users") loadUsers();
    else if (sec === "submissions") loadSubmissions(activeSubType);
  }

  function loadOverview() {
    window.TE_API.get("/api/admin/overview").then(function (data) {
      var m = data.metrics || {};
      var cards = [
        { label: "平台注册用户", val: (m.users && m.users.total) || 0, sub: "考生 " + ((m.users && m.users.students) || 0) + " · 教师 " + ((m.users && m.users.teachers) || 0), tone: "text-primary" },
        { label: "全科题库 / 刷题量", val: ((m.quiz && m.quiz.questions) || 0) + " 题", sub: "累计作答 " + ((m.quiz && m.quiz.totalAnswered) || 0) + " 题次", tone: "text-primary" },
        { label: "考点微课", val: ((m.courses && m.courses.published) || 0) + " 门", sub: "共 " + ((m.courses && m.courses.lessons) || 0) + " 个微课章节", tone: "text-tertiary" },
        { label: "教案与试讲批改", val: (((m.evaluations && m.evaluations.plansCompleted) || 0) + ((m.evaluations && m.evaluations.speakingTotal) || 0)) + " 份", sub: "教案 " + ((m.evaluations && m.evaluations.plansCompleted) || 0) + " · 试讲 " + ((m.evaluations && m.evaluations.speakingTotal) || 0), tone: "text-accent" },
      ];
      document.getElementById("overviewKpis").innerHTML = cards.map(function (c) {
        return '<div class="it-card p-6"><div class="text-[12px] text-outline">' + c.label + '</div><div class="mt-2 tabular text-[28px] font-bold leading-none ' + c.tone + '">' + c.val + '</div><div class="mt-2 text-[12px] text-slate-400">' + c.sub + "</div></div>";
      }).join("");

      document.getElementById("recentUsersList").innerHTML = (data.recentUsers || []).map(function (u) {
        return '<div class="flex items-center justify-between gap-2 py-3.5"><div class="min-w-0 truncate"><b class="text-primary">' + esc(u.nickname) + '</b> <span class="ml-1.5 text-[12px] text-outline">' + esc(u.email) + '</span></div><span class="shrink-0 rounded-full bg-slate-100 px-3 py-0.5 text-[11.5px] font-medium text-slate-600">' + esc(ROLE_LABELS[u.role] || u.role) + "</span></div>";
      }).join("");

      var acts = (data.recentPlans || []).map(function (p) {
        return '<div class="flex items-center justify-between gap-2 py-3.5"><div class="min-w-0 truncate"><span class="mr-2 rounded-full bg-accent-soft px-2.5 py-0.5 text-[11px] font-semibold text-accent">教案</span><span class="font-medium text-primary">' + esc(p.planTitle) + '</span> · <span class="text-outline">' + esc(p.userName) + '</span></div><span class="tabular shrink-0 font-semibold text-accent">' + (p.totalScore == null ? "—" : p.totalScore + " 分") + "</span></div>";
      }).concat((data.recentSpeaking || []).map(function (s) {
        return '<div class="flex items-center justify-between gap-2 py-3.5"><div class="min-w-0 truncate"><span class="mr-2 rounded-full bg-tertiary-soft px-2.5 py-0.5 text-[11px] font-semibold text-tertiary">试讲</span><span class="font-medium text-primary">' + esc(s.topic) + '</span> · <span class="text-outline">' + esc(s.userName) + '</span></div><span class="tabular shrink-0 font-semibold text-tertiary">' + (s.totalScore == null ? "—" : s.totalScore + " 分") + "</span></div>";
      }));
      document.getElementById("recentActivityList").innerHTML = acts.join("") || '<p class="py-6 text-center text-outline">暂无提交</p>';
    }).catch(function (err) { window.TE.toast("加载失败", err.message, "error"); });
  }

  function loadResources() {
    var subFilter = document.getElementById("adminSubjectFilter");
    var subVal = subFilter ? subFilter.value : "全部";
    var qs = subVal && subVal !== "全部" ? "?subject=" + encodeURIComponent(subVal) : "";
    window.TE_API.get("/api/admin/questions" + qs).then(function (data) {
      var items = data.items || [];
      document.getElementById("qCount").textContent = String(items.length);
      document.getElementById("adminQuestionsList").innerHTML = items.slice(0, 20).map(function (q) {
        return (
          '<div class="flex items-start justify-between gap-4 py-4">' +
          '<div class="min-w-0"><div class="flex items-center gap-2 text-[11.5px]">' +
          '<span class="rounded-full bg-primary/10 px-2.5 py-0.5 font-semibold text-primary">' + esc(q.subject || "科三") + "</span>" +
          '<span class="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-600">' + esc(q.module) + "</span>" +
          '<span class="rounded-full bg-accent-soft px-2.5 py-0.5 font-medium text-accent">' + esc(TYPE_LABELS[q.qType] || q.qType) + "</span></div>" +
          '<div class="mt-1.5 font-medium leading-relaxed text-primary">' + esc(q.stem) + "</div></div>" +
          '<button type="button" data-del-q="' + q.id + '" class="shrink-0 rounded-full px-3 py-1 text-[12px] font-medium text-slate-400 transition hover:bg-error-container hover:text-error">删除</button></div>'
        );
      }).join("");
      document.querySelectorAll("[data-del-q]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          window.TE_API.del("/api/admin/questions/" + btn.getAttribute("data-del-q")).then(function () {
            window.TE.toast("题目已删除", "", "success");
            loadResources();
          });
        });
      });
    });

    window.TE_API.get("/api/admin/courses").then(function (data) {
      document.getElementById("adminCoursesList").innerHTML = (data.items || []).map(function (c) {
        return '<div class="flex items-center justify-between gap-3 py-4"><div><div class="font-semibold text-primary">' + esc(c.title) + '</div><div class="mt-0.5 text-[12px] text-outline">' + esc(c.subject) + " · " + c.lessonCount + " 讲 · " + c.learnerCount + ' 人学习</div></div><span class="rounded-full bg-tertiary-soft px-3 py-0.5 text-[11.5px] font-semibold text-tertiary">' + (c.status === "published" ? "已发布" : esc(c.status)) + "</span></div>";
      }).join("");
    });
  }

  function loadUsers() {
    window.TE_API.get("/api/admin/users?limit=30").then(function (data) {
      document.getElementById("usersTableBody").innerHTML = (data.items || []).map(function (u) {
        return (
          '<tr class="transition-colors hover:bg-[#FAFBFC]"><td class="px-7 py-4"><div class="font-semibold text-primary">' + esc(u.nickname) + '</div><div class="mt-0.5 text-[12px] text-outline">' + esc(u.email) + "</div></td>" +
          '<td class="px-5 py-4">' + esc(ROLE_LABELS[u.role] || u.role) + " · " + esc(u.examStage) + "</td>" +
          '<td class="px-5 py-4">' + (u.status === "active" ? '<span class="rounded-full bg-tertiary-soft px-2.5 py-0.5 text-[11.5px] font-semibold text-tertiary">正常</span>' : '<span class="rounded-full bg-error-container px-2.5 py-0.5 text-[11.5px] font-semibold text-error">禁用</span>') + "</td>" +
          '<td class="px-5 py-4 tabular text-[12.5px] text-on-surface-variant">' + u.quizAnswered + " 题 / " + u.planCount + " 份 / " + u.checkinDays + " 天</td>" +
          '<td class="px-7 py-4 text-right"><button type="button" data-reset-u="' + u.id + '" class="text-[12.5px] font-medium text-accent hover:underline">重置密码</button></td></tr>'
        );
      }).join("");
      document.querySelectorAll("[data-reset-u]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var uid = btn.getAttribute("data-reset-u");
          window.TE_API.post("/api/admin/users/" + uid + "/reset-password", { newPassword: "demo1234" }).then(function () {
            window.TE.toast("密码已重置", "已将该账号密码重置为 demo1234", "success");
          });
        });
      });
    });
  }

  function loadSubmissions(type) {
    activeSubType = type;
    document.querySelectorAll(".sub-tab").forEach(function (btn) {
      var on = btn.getAttribute("data-sub-type") === type;
      btn.className = "sub-tab it-seg-btn" + (on ? " is-active" : "");
    });
    window.TE_API.get("/api/admin/submissions?type=" + type).then(function (data) {
      var items = data.items || [];
      document.getElementById("adminSubList").innerHTML = items.length
        ? items.map(function (item) {
            return '<div class="flex items-center justify-between gap-3 px-5 py-4"><div class="min-w-0"><div class="truncate font-semibold text-primary">' + esc(item.title) + '</div><div class="mt-0.5 text-[12px] text-outline">' + esc(item.userName) + " · " + esc(item.subject || "") + " · " + String(item.createdAt || "").slice(0, 16) + '</div></div><span class="tabular shrink-0 font-bold text-accent">' + (item.totalScore == null ? "—" : item.totalScore + " 分") + "</span></div>";
          }).join("")
        : '<p class="py-12 text-center text-outline">暂无记录</p>';
    });
  }

  var adminSubFilter = document.getElementById("adminSubjectFilter");
  if (adminSubFilter) {
    adminSubFilter.addEventListener("change", loadResources);
  }

  document.getElementById("addQuestionBtn").addEventListener("click", function () {
    var chosenSub = adminSubFilter && adminSubFilter.value !== "全部" ? adminSubFilter.value : "科三";
    var sampleBySub = {
      "科一": {
        subject: "科一",
        module: "教师职业道德",
        qType: "single",
        stem: "教师职业道德的核心与灵魂是（ ）。",
        options: ["A. 爱国守法", "B. 爱岗敬业", "C. 关爱学生", "D. 为人师表"],
        answer: "C",
        analysis: "关爱学生是师德的灵魂，没有爱就没有教育。",
      },
      "科二": {
        subject: "科二",
        module: "教育基础知识",
        qType: "single",
        stem: "近代最早的一部系统论述教育问题的专著是夸美纽斯的（ ）。",
        options: ["A. 《爱弥儿》", "B. 《大教学论》", "C. 《普通教育学》", "D. 《民主主义与教育》"],
        answer: "B",
        analysis: "1632 年夸美纽斯《大教学论》的出版标志着教育学成为一门独立学科。",
      },
      "科三": {
        subject: "科三",
        module: "学科知识",
        qType: "single",
        stem: "在 Python 中，表达式 len([1, 2, 3, 4]) 的返回值是（ ）。",
        options: ["A. 3", "B. 4", "C. 5", "D. 10"],
        answer: "B",
        analysis: "len() 函数返回列表元素个数，共 4 个元素。",
      },
    };
    window.TE_API.post("/api/admin/questions", sampleBySub[chosenSub] || sampleBySub["科三"]).then(function () {
      window.TE.toast("已新增" + chosenSub + "示范真题", "", "success");
      loadResources();
    });
  });

  document.querySelectorAll(".admin-nav-btn").forEach(function (btn) {
    btn.addEventListener("click", function () { switchSec(btn.getAttribute("data-section")); });
  });
  document.querySelectorAll(".sub-tab").forEach(function (btn) {
    btn.addEventListener("click", function () { loadSubmissions(btn.getAttribute("data-sub-type")); });
  });
  document.getElementById("adminRefreshBtn").addEventListener("click", function () { switchSec(activeSec); });

  switchSec("overview");
})();
