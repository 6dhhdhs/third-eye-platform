/* =========================================================
 * 第三只眼 · 指导教师工作台（Faculty Mentoring Desk）
 * 仅 role === 'teacher' 或 'admin' 可访问
 * 数据：GET /api/teacher/overview · GET /api/teacher/submissions
 *       POST /api/teacher/feedback
 * ========================================================= */
(function initTeacherDesk() {
  "use strict";

  var META = {
    overview: ["指导概览与学情", "掌握所带师范生实训进度，开展人机协同复核与精准评语反馈"],
    plans: ["教案评价复核", "对照 AI 六维初评与教案原文，为师范生填写人工复核分与修改指导"],
    reviews: ["课堂评课复核", "审阅师范生三段式课堂观察评课，核验事实证据与专业表述"],
    speaking: ["说课实训复核", "查看说课提纲并回放学生说课录像，给出针对性表达改进建议"],
  };

  var state = { section: "overview", items: [], activeItem: null };

  function esc(v) {
    return String(v == null ? "" : v)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function shortTime(v) {
    return v ? String(v).slice(0, 16).replace("T", " ") : "—";
  }

  function switchSection(sec) {
    state.section = sec;
    var meta = META[sec] || META.overview;
    document.getElementById("teacherViewTitle").textContent = meta[0];
    document.getElementById("teacherViewDesc").textContent = meta[1];

    document.querySelectorAll(".t-nav-btn").forEach(function (btn) {
      var active = btn.getAttribute("data-tsec") === sec;
      btn.className =
        "t-nav-btn flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] font-medium transition-colors " +
        (active ? "bg-white/15 text-white" : "text-white/75 hover:bg-white/10 hover:text-white");
    });

    var ov = document.getElementById("tsec-overview");
    var rl = document.getElementById("tsec-reviewList");
    ov.hidden = sec !== "overview";
    rl.hidden = sec === "overview";
    var shown = sec === "overview" ? ov : rl;
    if (shown && window.TE_FLUID && window.TE_FLUID.playAnimate) {
      window.TE_FLUID.playAnimate(shown, "fadeIn");
    }
    loadCurrent();
  }

  function loadCurrent() {
    if (state.section === "overview") return loadOverview();
    return loadSubmissions(state.section);
  }

  function loadOverview() {
    window.TE_API.get("/api/teacher/overview")
      .then(function (data) {
        var m = data.metrics || {};
        var kpis = [
          { label: "在学师范生", val: m.studentCount || 0, sub: "已建档并参与实训", icon: "groups", tone: "bg-primary/10 text-primary" },
          { label: "待教师复核", val: m.pendingFeedbackCount || 0, sub: "共 " + (m.totalSubmissions || 0) + " 份实训提交", icon: "pending_actions", tone: "bg-accent/15 text-accent" },
          { label: "我的累计点评", val: m.myFeedbackCount || 0, sub: "已同步站内通知提醒", icon: "rate_review", tone: "bg-tertiary-fixed/80 text-tertiary" },
          { label: "教案 / 评课 / 说课", val: (m.planCount || 0) + " / " + (m.reviewCount || 0) + " / " + (m.speakingCount || 0), sub: "全班三类实训产出", icon: "task_alt", tone: "bg-surface-container text-primary" },
        ];
        document.getElementById("teacherKpis").innerHTML = kpis
          .map(function (k) {
            return (
              '<div class="rounded-2xl border border-outline-variant/70 bg-white p-5 shadow-card">' +
              '<div class="flex items-start justify-between"><div>' +
              '<div class="text-[12px] text-outline">' + esc(k.label) + "</div>" +
              '<div class="tabular mt-2 text-[26px] font-bold text-primary">' + esc(k.val) + "</div>" +
              '<div class="mt-1 text-[12px] text-on-surface-variant">' + esc(k.sub) + "</div></div>" +
              '<span class="flex h-10 w-10 items-center justify-center rounded-xl ' + k.tone + '">' +
              '<span class="material-symbols-outlined notranslate text-[20px]" translate="no">' + k.icon + "</span></span></div></div>"
            );
          })
          .join("");

        var students = data.students || [];
        document.getElementById("teacherStudentsBody").innerHTML = students.length
          ? students
              .map(function (s) {
                return (
                  '<tr class="hover:bg-surface/50">' +
                  '<td class="px-5 py-3.5"><div class="font-semibold text-primary">' + esc(s.nickname) + '</div><div class="text-[11px] text-outline">' + esc(s.email) + "</div></td>" +
                  '<td class="tabular px-5 py-3.5 text-on-surface">' + s.completedLessons + " 节</td>" +
                  '<td class="tabular px-5 py-3.5 text-on-surface">' + s.annotationCount + " 条打点 / " + s.reviewCount + " 份评课</td>" +
                  '<td class="tabular px-5 py-3.5 text-on-surface">' + s.planCount + " 份</td>" +
                  '<td class="tabular px-5 py-3.5 text-on-surface">' + s.speakingCount + " 次</td>" +
                  '<td class="tabular px-5 py-3.5 text-right font-semibold text-tertiary">' + s.checkinDays + " 天</td></tr>"
                );
              })
              .join("")
          : '<tr><td colspan="6" class="px-5 py-8 text-center text-outline">暂无师范生学习数据。</td></tr>';
      })
      .catch(function (err) { window.TE_API.toastError(err, "指导概览加载失败"); });
  }

  function loadSubmissions(type) {
    window.TE_API.get("/api/teacher/submissions", { type: type })
      .then(function (data) {
        state.items = data.items || [];
        var host = document.getElementById("teacherSubList");
        if (!state.items.length) {
          host.innerHTML =
            '<div class="rounded-2xl border border-dashed border-outline-variant bg-white p-10 text-center text-[13px] text-outline">当前类别还没有学生提交的实训作业。</div>';
          return;
        }
        host.innerHTML = state.items
          .map(function (item, idx) {
            var hasFb = Boolean(item.feedback);
            return (
              '<article class="rounded-2xl border border-outline-variant/70 bg-white p-5 shadow-card">' +
              '<div class="flex flex-wrap items-start justify-between gap-4">' +
              '<div class="min-w-0 flex-1 space-y-1.5">' +
              '<div class="flex flex-wrap items-center gap-2">' +
              '<span class="rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary">' + esc(item.studentName) + "</span>" +
              '<span class="text-[12px] text-outline">' + esc(item.subtitle) + "</span>" +
              (hasFb
                ? '<span class="rounded-full bg-tertiary-fixed/80 px-2.5 py-0.5 text-[11px] font-semibold text-tertiary">已复核' +
                  (item.feedback.score != null ? " · " + item.feedback.score + " 分" : "") + "</span>"
                : '<span class="rounded-full bg-accent/15 px-2.5 py-0.5 text-[11px] font-semibold text-accent">待教师点评</span>') +
              "</div>" +
              '<h3 class="text-[16px] font-bold text-primary">' + esc(item.title) + "</h3>" +
              '<p class="text-[12px] text-on-surface-variant">' +
              "AI 初评：" + (item.aiScore != null ? '<b class="text-primary">' + item.aiScore + " 分</b>" : "—") +
              (item.detailSummary ? " · " + esc(item.detailSummary) : "") +
              " · 提交于 " + esc(shortTime(item.submittedAt)) +
              "</p>" +
              (hasFb
                ? '<div class="mt-2 rounded-xl bg-tertiary-fixed/25 px-3.5 py-2.5 text-[12px] text-on-surface"><b class="text-tertiary">' +
                  esc(item.feedback.teacherName || "指导教师") + "评语：</b>" + esc(item.feedback.comment) + "</div>"
                : "") +
              "</div>" +
              '<button type="button" data-open-fb="' + idx + '" class="shrink-0 rounded-xl bg-[#1A3538] px-4 py-2 text-[13px] font-medium text-white transition-colors hover:bg-[#24484C]">' +
              (hasFb ? "修改评语" : "审阅并点评") +
              "</button></div></article>"
            );
          })
          .join("");

        host.querySelectorAll("[data-open-fb]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var item = state.items[Number(btn.getAttribute("data-open-fb"))];
            if (item) openFeedbackModal(item);
          });
        });
      })
      .catch(function (err) { window.TE_API.toastError(err, "实训列表加载失败"); });
  }

  /* ---------------- 教师点评弹窗 ---------------- */
  var fbModal = document.getElementById("feedbackModal");
  var fbVideoWrap = document.getElementById("fbVideoWrap");
  var fbVideoPlayer = document.getElementById("fbVideoPlayer");
  var fbScore = document.getElementById("fbScore");
  var fbComment = document.getElementById("fbComment");
  var fbError = document.getElementById("fbError");
  var fbSubmitBtn = document.getElementById("fbSubmitBtn");

  function closeModal() {
    fbModal.hidden = true;
    fbVideoPlayer.pause();
    fbVideoPlayer.removeAttribute("src");
    fbVideoPlayer.load();
    state.activeItem = null;
  }

  function openFeedbackModal(item) {
    state.activeItem = item;
    document.getElementById("fbModalTitle").textContent = "复核：" + item.title;
    document.getElementById("fbModalMeta").textContent =
      "学生：" + item.studentName + " · " + item.subtitle + (item.aiScore != null ? " · AI 初评 " + item.aiScore + " 分" : "");
    document.getElementById("fbContentPreview").textContent = item.contentPreview || "（无正文摘录）";

    if (item.videoUrl) {
      var url = window.TE_AUTH && window.TE_AUTH.resolveAssetUrl
        ? window.TE_AUTH.resolveAssetUrl(item.videoUrl)
        : item.videoUrl;
      fbVideoPlayer.src = url;
      fbVideoWrap.hidden = false;
    } else {
      fbVideoWrap.hidden = true;
    }

    fbScore.value = item.feedback && item.feedback.score != null ? item.feedback.score : item.aiScore || "";
    fbComment.value = item.feedback ? item.feedback.comment : "";
    fbError.hidden = true;
    fbModal.hidden = false;
    fbComment.focus();
  }

  document.getElementById("fbModalClose").addEventListener("click", closeModal);
  document.getElementById("fbCancelBtn").addEventListener("click", closeModal);
  fbModal.addEventListener("click", function (e) { if (e.target === fbModal) closeModal(); });

  document.getElementById("fbForm").addEventListener("submit", function (e) {
    e.preventDefault();
    if (!state.activeItem) return;
    var comment = fbComment.value.trim();
    if (comment.length < 4) {
      fbError.textContent = "请至少填写 4 字以上的指导评语。";
      fbError.hidden = false;
      return;
    }
    fbError.hidden = true;
    fbSubmitBtn.disabled = true;

    window.TE_API.post("/api/teacher/feedback", {
      targetType: state.activeItem.targetType,
      targetId: state.activeItem.id,
      score: fbScore.value === "" ? null : Number(fbScore.value),
      comment: comment,
    })
      .then(function () {
        closeModal();
        window.TE.toast("教师评语已保存", "已自动向该师范生发送站内消息提醒。", "success");
        loadCurrent();
      })
      .catch(function (err) {
        fbError.textContent = (err && err.message) || "保存失败，请检查内容。";
        fbError.hidden = false;
      })
      .then(function () {
        fbSubmitBtn.disabled = false;
      });
  });

  document.querySelectorAll(".t-nav-btn").forEach(function (btn) {
    btn.addEventListener("click", function () { switchSection(btn.getAttribute("data-tsec")); });
  });
  document.querySelectorAll("[data-tjump]").forEach(function (btn) {
    btn.addEventListener("click", function () { switchSection(btn.getAttribute("data-tjump")); });
  });
  document.getElementById("teacherRefreshBtn").addEventListener("click", function () {
    loadCurrent();
    window.TE.toast("已刷新", "最新学情与作业提交已同步。", "info");
  });

  function boot() {
    var cached = window.TE_AUTH && window.TE_AUTH.getUser();
    if (cached && cached.role !== "teacher" && cached.role !== "admin") {
      window.location.replace("home.html");
      return;
    }
    loadOverview();
  }

  boot();
})();
