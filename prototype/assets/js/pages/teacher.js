(function initTeacherDesk() {
  "use strict";
  var currentTab = "overview";
  var activeTarget = null;

  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function switchView(tab) {
    currentTab = tab;
    document.querySelectorAll(".t-nav-btn").forEach(function (btn) {
      var on = btn.getAttribute("data-tsec") === tab;
      btn.className = on
        ? "t-nav-btn flex w-full items-center gap-3 rounded-xl bg-white/10 px-3.5 py-2.5 text-left text-[13.5px] font-semibold text-white"
        : "t-nav-btn flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-[13.5px] font-medium text-slate-300 transition hover:bg-white/[0.06] hover:text-white";
      var ico = btn.querySelector(".material-symbols-outlined");
      if (ico) ico.classList.toggle("text-emerald-400", on);
    });
    document.getElementById("tsec-overview").hidden = tab !== "overview";
    document.getElementById("tsec-reviewList").hidden = tab === "overview";
    var titles = { overview: "班级备考学情", plans: "教案评价复核", speaking: "模拟试讲复核" };
    var titleEl = document.getElementById("teacherViewTitle");
    titleEl.textContent = titles[tab] || "教师工作台";
    if (window.TE_FLUID && window.TE_FLUID.playAnimate) {
      window.TE_FLUID.playAnimate(titleEl, "fadeInLeft");
      window.TE_FLUID.playAnimate(document.getElementById(tab === "overview" ? "tsec-overview" : "tsec-reviewList"), "fadeIn");
    }
    if (tab === "overview") loadOverview();
    else loadSubmissions(tab);
  }

  function loadOverview() {
    window.TE_API.get("/api/teacher/overview").then(function (data) {
      var m = data.metrics || {};
      var kpis = [
        { label: "在籍备考学生", val: m.studentCount + " 人", sub: "活跃信息技术考生", tone: "text-primary" },
        { label: "全班全科刷题量", val: m.quizTotalAnswered + " 道", sub: "科一/科二/科三合计", tone: "text-primary" },
        { label: "待复核作业", val: m.pendingFeedbackCount + " 份", sub: "教案 " + m.planCount + " · 试讲 " + m.speakingCount, tone: "text-accent" },
        { label: "我已点评", val: m.myFeedbackCount + " 份", sub: "均已推送站内通知", tone: "text-tertiary" },
      ];
      document.getElementById("teacherKpis").innerHTML = kpis.map(function (k) {
        return '<div class="it-card p-6"><div class="text-[12px] text-outline">' + k.label + '</div><div class="mt-2 tabular text-[28px] font-bold leading-none ' + k.tone + '">' + k.val + '</div><div class="mt-2 text-[12px] text-slate-400">' + k.sub + "</div></div>";
      }).join("");

      document.getElementById("teacherStudentsBody").innerHTML = (data.students || []).map(function (s) {
        var acc = s.quizAccuracy == null ? "—" : s.quizAccuracy + "%";
        return (
          '<tr class="transition-colors hover:bg-[#FAFBFC]"><td class="px-7 py-4"><div class="flex items-center gap-2"><span class="font-semibold text-primary">' + esc(s.nickname) + '</span><span class="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">' + esc(s.examStage) + '</span></div><div class="mt-0.5 text-[12px] text-outline">' + esc(s.email) + "</div></td>" +
          '<td class="px-5 py-4 tabular"><span class="font-semibold text-primary">' + s.quizAnswered + ' 题</span> <span class="text-[12px] text-outline">(' + acc + ")</span></td>" +
          '<td class="px-5 py-4 tabular text-slate-600">' + s.completedLessons + " 节</td>" +
          '<td class="px-5 py-4 tabular text-slate-600">' + s.planCount + " 份</td>" +
          '<td class="px-5 py-4 tabular text-slate-600">' + s.speakingCount + " 次</td>" +
          '<td class="px-7 py-4 text-right tabular font-semibold text-accent">' + s.checkinDays + " 天</td></tr>"
        );
      }).join("");
    }).catch(function (err) { window.TE.toast("加载失败", err.message, "error"); });
  }

  function loadSubmissions(type) {
    window.TE_API.get("/api/teacher/submissions?type=" + type).then(function (data) {
      var items = data.items || [];
      var host = document.getElementById("teacherSubList");
      if (!items.length) {
        host.innerHTML = '<div class="it-card py-16 text-center text-[13.5px] text-outline">暂无学生提交记录</div>';
        return;
      }
      host.innerHTML = items.map(function (item, idx) {
        var fbBadge = item.feedback
          ? '<span class="rounded-full bg-tertiary-soft px-3 py-0.5 text-[11.5px] font-semibold text-tertiary">已复核 ' + (item.feedback.score ?? "") + " 分</span>"
          : '<span class="rounded-full bg-accent-soft px-3 py-0.5 text-[11.5px] font-semibold text-accent">待考官点评</span>';
        return (
          '<article class="it-card p-6">' +
          '<div class="flex flex-wrap items-start justify-between gap-4">' +
          '<div><div class="flex flex-wrap items-center gap-2.5"><span class="text-[16px] font-bold text-primary">' + esc(item.title) + "</span>" + fbBadge + "</div>" +
          '<div class="mt-1.5 text-[12.5px] text-outline">考生：' + esc(item.studentName) + " · " + esc(item.subtitle) + " · AI 初评：" + (item.aiScore == null ? "—" : item.aiScore + " 分") + "</div></div>" +
          '<button type="button" data-open-fb="' + idx + '" class="it-btn-primary px-5 py-2 text-[12.5px]">' + (item.feedback ? "修改评语" : "复核打分") + "</button></div>" +
          (item.feedback ? '<div class="mt-4 rounded-2xl bg-tertiary-soft/60 px-4 py-3 text-[13px] leading-relaxed text-[#065F46]"><b>我的评语：</b>' + esc(item.feedback.comment) + "</div>" : "") +
          "</article>"
        );
      }).join("");

      host.querySelectorAll("[data-open-fb]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var item = items[Number(btn.getAttribute("data-open-fb"))];
          activeTarget = item;
          document.getElementById("fbModalTitle").textContent = item.title;
          document.getElementById("fbModalMeta").textContent = "考生：" + item.studentName + " · AI 初评：" + (item.aiScore == null ? "—" : item.aiScore + " 分");
          document.getElementById("fbContentPreview").textContent = item.contentPreview || "";
          document.getElementById("fbScore").value = item.feedback && item.feedback.score != null ? item.feedback.score : (item.aiScore || 88);
          document.getElementById("fbComment").value = item.feedback ? item.feedback.comment : "";
          var vWrap = document.getElementById("fbVideoWrap");
          var vPlayer = document.getElementById("fbVideoPlayer");
          if (item.videoUrl) {
            vWrap.hidden = false;
            vPlayer.src = item.videoUrl.indexOf("/uploads/") === 0 ? window.TE_AUTH.API_BASE + item.videoUrl : item.videoUrl;
          } else {
            vWrap.hidden = true;
            vPlayer.removeAttribute("src");
          }
          document.getElementById("feedbackModal").hidden = false;
        });
      });
    });
  }

  function closeModal() {
    document.getElementById("feedbackModal").hidden = true;
    var p = document.getElementById("fbVideoPlayer");
    if (p) { p.pause(); p.removeAttribute("src"); }
  }

  document.getElementById("fbModalClose").addEventListener("click", closeModal);
  document.getElementById("fbCancelBtn").addEventListener("click", closeModal);
  document.getElementById("fbForm").addEventListener("submit", function (e) {
    e.preventDefault();
    if (!activeTarget) return;
    var comment = document.getElementById("fbComment").value.trim();
    var score = document.getElementById("fbScore").value ? Number(document.getElementById("fbScore").value) : null;
    if (!comment) return window.TE.toast("请填写指导评语", "", "error");
    window.TE_API.post("/api/teacher/feedback", {
      targetType: activeTarget.targetType,
      targetId: activeTarget.id,
      score: score,
      comment: comment,
    }).then(function () {
      closeModal();
      window.TE.toast("复核已保存", "已实时通知考生查收点评", "success");
      loadSubmissions(currentTab);
    }).catch(function (err) { window.TE.toast("保存失败", err.message, "error"); });
  });

  document.querySelectorAll(".t-nav-btn").forEach(function (btn) {
    btn.addEventListener("click", function () { switchView(btn.getAttribute("data-tsec")); });
  });
  document.querySelectorAll("[data-tjump]").forEach(function (btn) {
    btn.addEventListener("click", function () { switchView(btn.getAttribute("data-tjump")); });
  });
  document.getElementById("teacherRefreshBtn").addEventListener("click", function () { switchView(currentTab); });

  switchView("overview");
})();
