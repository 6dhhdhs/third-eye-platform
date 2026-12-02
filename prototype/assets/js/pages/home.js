(function initHome() {
  "use strict";

  var currentExam = { stage: "高中", examDate: "" };
  var holdCheckinCtrl = null;
  var countdownCtrl = null;
  var modal = document.getElementById("examModal");

  function openExamModal() {
    document.getElementById("modalExamStage").value = currentExam.stage;
    document.getElementById("modalExamDate").value = currentExam.examDate;
    modal.hidden = false;
  }

  if (window.XX_UI && window.XX_UI.mountCountdownCard) {
    countdownCtrl = window.XX_UI.mountCountdownCard(document.getElementById("examCountdownCard"), {
      examDate: currentExam.examDate,
      stage: currentExam.stage,
      totalDays: 0,
      onEditClick: openExamModal,
    });
  }

  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function submitCheckin() {
    window.TE_API.post("/api/checkins", {})
      .then(function () {
        window.TE.toast("今日蓄力打卡成功！", "备考连续天数已更新，继续保持！", "success");
        load();
      })
      .catch(function (err) {
        if (holdCheckinCtrl) holdCheckinCtrl.setStatus(false, false);
        window.TE.toast("暂未达标", err.message || "完成 5 题真题、看 5 分钟微课、写教案反思或模拟试讲即可打卡。", "info");
      });
  }

  if (window.XX_UI && window.XX_UI.mountHoldCheckin) {
    holdCheckinCtrl = window.XX_UI.mountHoldCheckin(document.getElementById("checkinBtn"), {
      duration: 850,
      onComplete: submitCheckin,
      onShortTap: function (st) {
        window.TE.toast(
          st.eligible ? "请长按 1 秒完成打卡" : "长按即可蓄力打卡",
          st.eligible ? "持续按住胶囊蓄满钴蓝进度条即可打卡 ✓" : "当日完成 5 题真题 / 5 分钟微课 / 教案反思 / 模拟试讲即可解锁",
          "info"
        );
      },
    });
  } else {
    document.getElementById("checkinBtn").addEventListener("click", submitCheckin);
  }

  if (window.XX_UI && window.XX_UI.mountLiquidPricing) {
    window.XX_UI.mountLiquidPricing(document.getElementById("liquidPricingHost"));
  }

  function renderHome(data) {
    var user = data.user || {};
    var exam = data.examTarget || {};
    var checkin = data.checkin || {};
    var counts = data.counts || {};
    var quiz = data.quizStats || {};
    var focus = data.focusSuggestion || {};

    currentExam.stage = exam.stage || "高中";
    currentExam.examDate = exam.examDate || "";

    document.getElementById("welcomeName").textContent = user.nickname || "考生";
    document.getElementById("examStageBadge").textContent = "高中 · 信息技术教资全流程";

    if (countdownCtrl) {
      countdownCtrl.update({
        examDate: exam.examDate || "",
        totalDays: checkin.totalDays || 0,
      });
    } else {
      var cdEl = document.getElementById("countdownText");
      if (cdEl) {
        if (exam.daysUntilExam != null && exam.daysUntilExam >= 0) {
          cdEl.textContent = "距目标考期还有 " + exam.daysUntilExam + " 天 · " + exam.examDate;
        } else if (exam.examDate) {
          cdEl.textContent = "目标考期：" + exam.examDate;
        } else {
          cdEl.textContent = "点击设置目标考期";
        }
      }
    }

    function countEl(id, val) {
      var el = document.getElementById(id);
      if (!el) return;
      if (window.XX_UI && window.XX_UI.rollNumber) {
        window.XX_UI.rollNumber(el, val);
      } else if (window.TE_FLUID && window.TE_FLUID.animateCountTo) {
        window.TE_FLUID.animateCountTo(el, val);
      } else {
        el.textContent = String(val || 0);
      }
    }

    countEl("statStreak", checkin.streak || 0);
    countEl("statQuiz", counts.quizAnswered || 0);
    countEl("statWorks", (counts.plansCompleted || 0) + (counts.speakingCount || 0));

    document.getElementById("badgeWrong").textContent = "错题 " + (counts.wrongCount || 0) + " 道";
    document.getElementById("badgePlan").textContent = "已评 " + (counts.plansCompleted || 0) + " 份";
    document.getElementById("badgeSpeaking").textContent = "已练 " + (counts.speakingCount || 0) + " 次";

    document.getElementById("focusTitle").textContent = focus.title || "开始今日科三练习";
    document.getElementById("focusReason").textContent = focus.reason || "";
    var focusHref = focus.actionHref || "quiz.html";
    document.getElementById("focusLink").href = focusHref;
    document.getElementById("focusActionBtn").href = focusHref;
    document.getElementById("focusActionLabel").textContent = focus.actionLabel || "开始刷题";

    if (holdCheckinCtrl) {
      holdCheckinCtrl.setStatus(checkin.checkedIn, checkin.eligible);
    } else {
      var btn = document.getElementById("checkinBtn");
      if (checkin.checkedIn) {
        btn.textContent = "✓ 今日已打卡";
        btn.disabled = true;
      } else if (checkin.eligible) {
        btn.textContent = "完成今日打卡";
        btn.disabled = false;
      } else {
        btn.textContent = "待完成任务后打卡";
        btn.disabled = false;
      }
    }

    // 全科笔试掌握度（科一 / 科二 / 科三，可点击直达）
    var barsHost = document.getElementById("moduleBars");
    var subs = Array.isArray(quiz.subjects) && quiz.subjects.length ? quiz.subjects : null;
    if (subs) {
      barsHost.innerHTML = subs.map(function (s) {
        var pct = s.accuracy == null ? 0 : s.accuracy;
        var color = pct >= 80 ? "bg-tertiary" : pct >= 60 ? "bg-accent" : "bg-warning";
        var label = s.accuracy == null
          ? "暂未作答 · 题库 " + (s.bankCount || 0) + " 题"
          : s.accuracy + "% · " + s.correct + "/" + s.answered + " 题";
        return (
          '<a href="quiz.html?subject=' + encodeURIComponent(s.subject) + '" class="block rounded-2xl p-2 -mx-2 transition hover:bg-slate-50/80">' +
          '<div class="mb-2 flex items-center justify-between gap-2 text-[13.5px]">' +
          '<span class="font-semibold text-primary">' + esc(s.label || s.subject) + ' <span class="ml-1 text-[11.5px] font-normal text-outline">' + esc(s.fullName || "") + "</span></span>" +
          '<span class="tabular text-[12.5px] text-outline">' + esc(label) + "</span></div>" +
          '<div class="h-2 w-full overflow-hidden rounded-full bg-slate-100">' +
          '<div class="h-full rounded-full transition-all duration-500 ' + color + '" style="width:' + pct + '%"></div></div></a>'
        );
      }).join("");
    } else {
      var mods = quiz.modules || [];
      barsHost.innerHTML = mods.map(function (m) {
        var pct = m.accuracy == null ? 0 : m.accuracy;
        var color = pct >= 80 ? "bg-tertiary" : pct >= 60 ? "bg-accent" : "bg-warning";
        var label = m.accuracy == null ? "暂未作答" : m.accuracy + "% · " + m.correct + "/" + m.answered;
        return (
          '<div><div class="mb-2 flex items-center justify-between text-[13.5px]">' +
          '<span class="font-medium text-primary">' + esc(m.module) + "</span>" +
          '<span class="tabular text-[12.5px] text-outline">' + esc(label) + "</span></div>" +
          '<div class="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">' +
          '<div class="h-full rounded-full transition-all duration-500 ' + color + '" style="width:' + pct + '%"></div></div></div>'
        );
      }).join("");
    }

    // 近 7 天周历滑选交互（05-rm24-01）
    document.getElementById("totalDays").textContent = String(checkin.totalDays || 0);
    var weekStrip = document.getElementById("weekStrip");
    var weekDetail = document.getElementById("weekDayDetail");
    if (window.XX_UI && window.XX_UI.mountWeekStrip) {
      window.XX_UI.mountWeekStrip(weekStrip, checkin.last7 || [], weekDetail);
    } else {
      weekStrip.innerHTML = (checkin.last7 || []).map(function (d) {
        var dayNum = String(d.date || "").slice(8, 10);
        return (
          '<div class="flex flex-col items-center gap-1.5 rounded-2xl py-3 transition ' +
          (d.checked ? "bg-accent text-white shadow-sm" : "bg-[#F8F9FB] text-slate-400") +
          '"><span class="text-[11px] font-medium">' + esc(dayNum) + '</span><span class="text-[12px] font-bold">' + (d.checked ? "✓" : "·") + "</span></div>"
        );
      }).join("");
    }

    // 续播卡片
    if (data.continueLearning) {
      var c = data.continueLearning;
      document.getElementById("continueCard").hidden = false;
      document.getElementById("continueCourseTitle").textContent = c.courseTitle;
      document.getElementById("continueLessonTitle").textContent = c.title;
      document.getElementById("continueHref").href = "course-learn.html?course=" + c.courseId + "&lesson=" + c.lessonId;
    }
  }

  function load() {
    window.TE_API.get("/api/home")
      .then(renderHome)
      .catch(function (err) {
        window.TE.toast("首页加载失败", err.message || "请确认后端服务已启动", "error");
      });
  }

  var legacyEditBtn = !countdownCtrl && document.getElementById("editExamTargetBtn");
  if (legacyEditBtn) {
    legacyEditBtn.addEventListener("click", openExamModal);
  }
  document.getElementById("closeExamModal").addEventListener("click", function () { modal.hidden = true; });
  document.getElementById("examTargetForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var stage = document.getElementById("modalExamStage").value;
    var date = document.getElementById("modalExamDate").value;
    window.TE_API.patch("/api/users/me", { examStage: stage, examDate: date || "" })
      .then(function () {
        modal.hidden = true;
        window.TE.toast("备考目标已更新", stage + "信息技术教资", "success");
        load();
      })
      .catch(function (err) {
        window.TE.toast("保存失败", err.message, "error");
      });
  });

  load();
})();
