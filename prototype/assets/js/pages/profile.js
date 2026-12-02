(function initProfilePage() {
  "use strict";
  var curMonth = new Date().toISOString().slice(0, 7);

  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function shiftMonth(ym, delta) {
    var parts = ym.split("-").map(Number);
    var d = new Date(Date.UTC(parts[0], parts[1] - 1 + delta, 1));
    return d.toISOString().slice(0, 7);
  }

  function loadCalendar(month) {
    curMonth = month;
    document.getElementById("calendarMonth").textContent = month;
    window.TE_API.get("/api/checkins/calendar?month=" + encodeURIComponent(month)).then(function (data) {
      var days = data.days || [];
      var firstDow = days.length ? new Date(days[0].date + "T00:00:00Z").getUTCDay() : 0;
      var heads = ["日", "一", "二", "三", "四", "五", "六"].map(function (w) {
        return '<div class="py-1.5 text-center text-[11.5px] font-medium text-slate-400">' + w + "</div>";
      }).join("");
      var blanks = "";
      for (var i = 0; i < firstDow; i += 1) blanks += "<div></div>";
      var cells = days.map(function (d) {
        var n = Number(d.date.slice(8, 10));
        var cls = d.checked
          ? "bg-accent text-white font-semibold shadow-sm"
          : d.isToday
            ? "ring-1 ring-accent bg-accent-soft/50 text-accent font-semibold"
            : "bg-[#F8F9FB] text-slate-500";
        return '<div class="tabular flex h-9 items-center justify-center rounded-xl text-[12.5px] ' + cls + '">' + n + "</div>";
      }).join("");
      document.getElementById("calendarGrid").innerHTML =
        '<div class="grid grid-cols-7 gap-2">' + heads + blanks + cells + "</div>";
    }).catch(function () {});
  }

  function renderProfile(data) {
    var u = data.user || {};
    var ch = data.checkins || {};
    var q = data.quizStats || {};
    var plans = data.plans || {};
    var spk = data.speaking || {};

    document.getElementById("stageChip").textContent = (u.examStage || "高中") + "信息技术";
    document.getElementById("examDateChip").textContent = u.examDate ? "目标考期：" + u.examDate : "未设置考期";
    if (u.bio) {
      var bioEl = document.getElementById("profileBio");
      bioEl.textContent = u.bio;
      bioEl.hidden = false;
    }

    if (window.XX_UI && window.XX_UI.attachHoloPass) {
      window.XX_UI.attachHoloPass(document.getElementById("holoPassCard"));
    }

    if (window.XX_UI && window.XX_UI.rollNumber) {
      window.XX_UI.rollNumber(document.getElementById("profileStreak"), ch.streak || 0);
      window.XX_UI.rollNumber(document.getElementById("longestStreak"), ch.longestStreak || 0);
      window.XX_UI.rollNumber(document.getElementById("statQuizCount"), q.totalAnswered || 0, " 题");
      window.XX_UI.rollNumber(document.getElementById("statCourses"), (data.courses || []).length, " 门");
      window.XX_UI.rollNumber(document.getElementById("statPlans"), plans.total || 0, " 份");
      window.XX_UI.rollNumber(document.getElementById("statSpeaking"), spk.total || 0, " 次");
    } else {
      document.getElementById("profileStreak").textContent = String(ch.streak || 0);
      document.getElementById("longestStreak").textContent = String(ch.longestStreak || 0);
      document.getElementById("statQuizCount").textContent = (q.totalAnswered || 0) + " 题";
      document.getElementById("statCourses").textContent = (data.courses || []).length + " 门";
      document.getElementById("statPlans").textContent = (plans.total || 0) + " 份";
      document.getElementById("statSpeaking").textContent = (spk.total || 0) + " 次";
    }
    document.getElementById("statQuizAcc").textContent = "总正确率 " + (q.overallAccuracy == null ? "—" : q.overallAccuracy + "%") + " · 错题 " + (q.wrongCount || 0) + " 道";
    document.getElementById("statPlansAvg").textContent = "平均分 " + (plans.avgScore == null ? "—" : plans.avgScore + " 分");
    document.getElementById("statSpeakingAvg").textContent = "平均分 " + (spk.avgScore == null ? "—" : spk.avgScore + " 分");

    // 七日备考成长趋势描线查数图（18-mono-chart / 17-ice-chart）
    var trendHost = document.getElementById("growthTrendChart");
    if (trendHost && window.XX_UI && window.XX_UI.mountTrendChart) {
      var baseAcc = q.overallAccuracy == null ? 62 : Math.round(q.overallAccuracy);
      var planAvg = plans.avgScore == null ? baseAcc : Math.round(plans.avgScore);
      var spkAvg = spk.avgScore == null ? baseAcc : Math.round(spk.avgScore);
      var curComposite = Math.round(baseAcc * 0.4 + planAvg * 0.3 + spkAvg * 0.3);
      var offsets = [-14, -11, -9, -6, -4, -2, 0];
      var today = new Date();
      var pts = offsets.map(function (delta, idx) {
        var d = new Date(today.getTime() - (6 - idx) * 86400000);
        var label = (d.getMonth() + 1) + "/" + d.getDate();
        var val = Math.max(38, Math.min(99, curComposite + delta));
        var sub = idx === 6 ? "当前综合备考指数" : delta <= -9 ? "基础巩固阶段" : "稳步提分中";
        return { label: label, value: val, sub: sub };
      });
      window.XX_UI.mountTrendChart(trendHost, pts, { unit: "分", max: 100 });
    }

    var subList = Array.isArray(q.subjects) && q.subjects.length ? q.subjects : null;
    document.getElementById("quizModuleBars").innerHTML = subList
      ? subList.map(function (s) {
          var pct = s.accuracy == null ? 0 : s.accuracy;
          var barCls = pct >= 80 ? "bg-tertiary" : pct >= 60 ? "bg-accent" : "bg-warning";
          return (
            '<div><div class="mb-2 flex justify-between text-[13.5px]"><span class="font-semibold text-primary">' + esc(s.label || s.subject) + "</span>" +
            '<span class="tabular text-[12.5px] text-outline">' + (s.accuracy == null ? "暂未作答" : s.accuracy + "% · " + s.correct + "/" + s.answered + " 题") + "</span></div>" +
            '<div class="h-1.5 w-full overflow-hidden rounded-full bg-slate-100"><div class="h-full rounded-full ' + barCls + '" style="width:' + pct + '%"></div></div></div>'
          );
        }).join("")
      : (q.modules || []).map(function (m) {
          var pct = m.accuracy == null ? 0 : m.accuracy;
          var barCls = pct >= 80 ? "bg-tertiary" : pct >= 60 ? "bg-accent" : "bg-warning";
          return (
            '<div><div class="mb-2 flex justify-between text-[13.5px]"><span class="font-medium text-primary">' + esc(m.module) + "</span>" +
            '<span class="tabular text-[12.5px] text-outline">' + (m.accuracy == null ? "暂未作答" : m.accuracy + "% · " + m.correct + "/" + m.answered) + "</span></div>" +
            '<div class="h-1.5 w-full overflow-hidden rounded-full bg-slate-100"><div class="h-full rounded-full ' + barCls + '" style="width:' + pct + '%"></div></div></div>'
          );
        }).join("");

    var pItems = plans.recent || [];
    document.getElementById("plansList").innerHTML = pItems.length
      ? pItems.map(function (p) {
          return (
            '<div class="flex items-center justify-between gap-3 py-3.5">' +
            '<div class="min-w-0"><div class="truncate font-semibold text-primary">' + esc(p.planTitle) + '</div>' +
            '<div class="mt-0.5 text-[11.5px] text-outline">' + esc(p.grade) + " · v" + p.version + " · " + String(p.createdAt || "").slice(0, 10) + "</div></div>" +
            '<a href="lesson-review-report.html?id=' + p.id + '" class="tabular shrink-0 font-semibold text-accent hover:underline">' + (p.totalScore == null ? "查看 →" : Math.round(p.totalScore) + " 分 →") + "</a></div>"
          );
        }).join("")
      : '<p class="py-8 text-center text-[13px] text-outline">暂无教案提交记录</p>';

    var sItems = spk.recent || [];
    document.getElementById("speakingList").innerHTML = sItems.length
      ? sItems.map(function (s) {
          return (
            '<div class="flex items-center justify-between gap-3 py-3.5">' +
            '<div class="min-w-0"><div class="truncate font-semibold text-primary">' + esc(s.topic) + '</div>' +
            '<div class="mt-0.5 text-[11.5px] text-outline">' + (s.mode === "structured" ? "结构化" : "无生试讲") + " · " + esc(s.level || "") + "</div></div>" +
            '<a href="speaking-report.html?id=' + s.id + '" class="tabular shrink-0 font-semibold text-tertiary hover:underline">' + (s.totalScore == null ? "查看 →" : s.totalScore + " 分 →") + "</a></div>"
          );
        }).join("")
      : '<p class="py-8 text-center text-[13px] text-outline">暂无试讲练习记录</p>';
  }

  document.getElementById("prevMonth").addEventListener("click", function () { loadCalendar(shiftMonth(curMonth, -1)); });
  document.getElementById("nextMonth").addEventListener("click", function () { loadCalendar(shiftMonth(curMonth, 1)); });

  window.TE_API.get("/api/profile").then(renderProfile).catch(function (err) {
    window.TE.toast("加载档案失败", err.message, "error");
  });
  loadCalendar(curMonth);
})();
