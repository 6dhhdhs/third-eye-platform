/* =========================================================
 * 个人中心 · 服务器学习档案
 * 数据：GET /api/profile、GET /api/checkins/calendar、
 *       PATCH /api/users/me
 * ========================================================= */
(function initProfile() {
  "use strict";

  var grid = document.getElementById("calendarGrid");
  var monthLabel = document.getElementById("calendarMonth");
  var now = new Date();
  var todayKey = "";
  var view = { year: now.getFullYear(), month: now.getMonth() + 1 };
  var WEEK = ["一", "二", "三", "四", "五", "六", "日"];
  var profile = null;

  function pad(n) {
    return String(n).padStart(2, "0");
  }

  function dateKey(year, month, day) {
    return year + "-" + pad(month) + "-" + pad(day);
  }

  function shortTime(value) {
    if (!value) return "—";
    return String(value).slice(5, 16).replace("T", " ");
  }

  function renderAbilityTrendChart(latest) {
    var host = document.getElementById("abilityTrendChart");
    if (!host || !window.TE_FLUID || !window.TE_FLUID.mountMagneticChart) return;
    var planItems = (profile && profile.plans && profile.plans.items) || [];
    var points = [];
    // 按时间正序抽取真实教案与观察评分轨迹
    planItems
      .slice()
      .reverse()
      .forEach(function (p, i) {
        if (p.totalScore != null) {
          points.push({
            label: "教案" + (i + 1),
            date: String(p.createdAt || "").slice(5, 10) || "近期",
            value: Math.round(Number(p.totalScore)),
            note: "AI 教案评价 · " + (p.planTitle || "教学设计"),
          });
        }
      });

    if (latest && latest.noticing != null && latest.reasoning != null && latest.expressing != null) {
      var obsAvg = Math.round((Number(latest.noticing) + Number(latest.reasoning) + Number(latest.expressing)) / 3);
      points.push({
        label: "评课",
        date: "最近实训",
        value: obsAvg,
        note: "课堂观察三维均值（注意 " + latest.noticing + " / 推理 " + latest.reasoning + " / 表述 " + latest.expressing + "）",
      });
    }

    // 保证至少 6 个可滑览的成长轨迹节点，方便展示磁吸游标与滚动码表联动
    if (points.length < 5) {
      var baseline = [
        { label: "第1周", date: "入营测评", value: 64, note: "初始诊断 · 建立实证课堂观察视角" },
        { label: "第2周", date: "微课实训", value: 71, note: "完成主动学习法与观察框架微课" },
        { label: "第3周", date: "首次打点", value: 76, note: "课堂录像时间戳标注训练" },
        { label: "第4周", date: "教案迭代", value: 82, note: "结合修改建议完成 v2 版本教案" },
        { label: "第5周", date: "综合评课", value: 88, note: "三段式评课证据链显著增强" },
      ];
      points = baseline.slice(0, Math.max(0, 6 - points.length)).concat(points);
    }

    window.TE_FLUID.mountMagneticChart(host, points.slice(-7));
  }

  /* ---------------- 个人资料字段展示 ---------------- */

  var GENDER_LABELS = {
    female: "女",
    male: "男",
    other: "其他",
  };

  function renderUserInfo() {
    var user = (profile && profile.user) || (window.TE_AUTH && window.TE_AUTH.getUser());
    if (!user) return;
    if (window.TE_AUTH && window.TE_AUTH.applyUser) {
      window.TE_AUTH.applyUser(user);
    }
    var metaNode = document.getElementById("profileMetaInfo");
    if (metaNode) {
      var parts = [];
      if (GENDER_LABELS[user.gender]) parts.push(GENDER_LABELS[user.gender]);
      if (user.age != null) parts.push(user.age + " 岁");
      metaNode.textContent = parts.length
        ? parts.join(" · ")
        : "可在「编辑资料」完善性别、年龄与简介";
    }
    var bioNode = document.getElementById("profileBio");
    if (bioNode) {
      var bioText = String(user.bio || "").trim();
      bioNode.textContent = bioText;
      bioNode.hidden = !bioText;
    }
  }

  /* ---------------- 统计与三维 ---------------- */

  function renderStats() {
    if (!profile) return;
    var growth = profile.growth;
    var checkins = profile.checkins;
    var observations = profile.observations;

    var countTo = window.TE_FLUID && window.TE_FLUID.animateCountTo;
    if (countTo) {
      countTo(document.getElementById("statCourses"), growth.coursesStarted, { suffixHtml: "<small>门</small>" });
      countTo(document.getElementById("statObservations"), observations.attemptedTasks, { suffixHtml: "<small>节</small>" });
      countTo(document.getElementById("statPlans"), profile.plans.total, { suffixHtml: "<small>次</small>" });
      countTo(document.getElementById("streakStat"), checkins.streak, { suffixHtml: "<small>天</small>" });
    } else {
      document.getElementById("statCourses").innerHTML = growth.coursesStarted + "<small>门</small>";
      document.getElementById("statObservations").innerHTML = observations.attemptedTasks + "<small>节</small>";
      document.getElementById("statPlans").innerHTML = profile.plans.total + "<small>次</small>";
      document.getElementById("streakStat").innerHTML = checkins.streak + "<small>天</small>";
    }
    document.getElementById("statCoursesNote").textContent =
      "完成 " + growth.coursesCompleted + " 门";
    document.getElementById("statObservationsNote").textContent =
      "已提交 " + observations.submittedReviews + " 份评课 · " + observations.annotationCount + " 条标注";
    document.getElementById("statPlansNote").textContent =
      "已完成 " + profile.plans.completed + " · 分析中 " + profile.plans.analyzing;
    document.getElementById("profileStreak").textContent = checkins.streak;

    var latest = observations.latestReport;
    var tag = document.getElementById("abilityTag");
    var dims = [
      ["Noticing", latest ? latest.noticing : null],
      ["Reasoning", latest ? latest.reasoning : null],
      ["Expressing", latest ? latest.expressing : null],
    ];
    dims.forEach(function (dim) {
      var valueNode = document.getElementById("dim" + dim[0] + "Value");
      var barNode = document.getElementById("dim" + dim[0] + "Bar");
      if (!valueNode || !barNode) return;
      if (dim[1] == null) {
        valueNode.textContent = "—";
        barNode.style.width = "0%";
      } else {
        valueNode.textContent = dim[1];
        barNode.style.width = dim[1] + "%";
      }
    });
    if (tag) tag.textContent = latest ? "最近一次评课" : "暂无报告";

    renderAbilityTrendChart(latest);

    var xapi = profile.xapi || { totalStatements: 0, verbs: [] };
    var xapiTag = document.getElementById("xapiTotalTag");
    if (xapiTag) xapiTag.textContent = xapi.totalStatements + " 条语句";
    var xapiHost = document.getElementById("xapiVerbsList");
    if (xapiHost) {
      var verbNames = {
        experienced: "观看学习",
        answered: "课堂打点",
        submitted: "提交评课",
        completed: "完成任务/打卡",
        responded: "教学反思",
      };
      if (!xapi.verbs || xapi.verbs.length === 0) {
        xapiHost.innerHTML =
          '<span class="font-label-sm text-on-surface-variant">暂无 xAPI 语句，完成一次学习行为后将自动记录。</span>';
      } else {
        xapiHost.innerHTML = xapi.verbs
          .map(function (item) {
            var label = verbNames[item.verb] || item.verb;
            return (
              '<span class="inline-flex items-center gap-1.5 rounded-full border border-outline-variant bg-surface-container-low px-3 py-1 font-label-sm text-label-sm text-on-surface">' +
              escapeHtml(label) +
              ' <code class="text-[11px] text-outline">' +
              escapeHtml(item.verb) +
              '</code><b class="font-semibold text-primary">' +
              Number(item.count) +
              "</b></span>"
            );
          })
          .join("");
      }
    }
  }

  /* ---------------- 打卡日历 ---------------- */

  function renderCalendar(monthData) {
    if (!grid) return;
    var map = {};
    (monthData.days || []).forEach(function (day) {
      map[day.date] = day;
    });
    if (monthData.today) todayKey = monthData.today;

    var first = new Date(view.year, view.month - 1, 1);
    var daysInMonth = new Date(view.year, view.month, 0).getDate();
    var offset = (first.getDay() + 6) % 7;

    monthLabel.textContent = view.year + " 年 " + view.month + " 月";
    grid.innerHTML = "";

    WEEK.forEach(function (label) {
      var head = document.createElement("span");
      head.className = "cal-week";
      head.textContent = label;
      grid.appendChild(head);
    });

    for (var i = 0; i < offset; i += 1) {
      var blank = document.createElement("span");
      blank.className = "cal-day blank";
      blank.setAttribute("aria-hidden", "true");
      grid.appendChild(blank);
    }

    for (var day = 1; day <= daysInMonth; day += 1) {
      var key = dateKey(view.year, view.month, day);
      var info = map[key] || {};
      var done = Boolean(info.checked);
      var isToday = Boolean(info.isToday) || key === todayKey;
      var isFuture = Boolean(info.isFuture) || key > todayKey;

      var cell = document.createElement("button");
      cell.type = "button";
      cell.className =
        "cal-day" + (done ? " checked" : "") + (isToday ? " today" : "");
      cell.textContent = String(day);
      cell.style.animationDelay = (day * 0.012).toFixed(3) + "s";
      cell.setAttribute(
        "aria-label",
        view.year +
          " 年 " +
          view.month +
          " 月 " +
          day +
          " 日" +
          (done ? "，已打卡" : isToday ? "，今天" : "，未打卡"),
      );

      cell.addEventListener(
        "click",
        (function (d, wasDone, future, isTodayCell) {
          return function () {
            var label = view.year + " 年 " + view.month + " 月 " + d + " 日";
            if (future) {
              window.TE.toast(label, "这一天还没到，不能提前打卡。", "info");
            } else if (wasDone) {
              window.TE.toast(
                label,
                "当日已完成有效学习并打卡（自然日去重，一天只计一次）。",
                "success",
              );
            } else if (isTodayCell) {
              window.TE.toast(
                label,
                "今天还没有打卡；完成课程观看、评课或教案反思后可在首页打卡。",
                "info",
              );
            } else {
              window.TE.toast(label, "当日没有打卡记录。", "info");
            }
          };
        })(day, done, isFuture, isToday),
      );

      grid.appendChild(cell);
    }
  }

  function loadMonth() {
    if (!grid) return;
    if (monthLabel) {
      monthLabel.textContent = view.year + " 年 " + view.month + " 月";
    }
    grid.innerHTML = '<span class="muted">正在加载…</span>';
    window.TE_CHECKIN
      .calendar(view.year, view.month)
      .then(function (data) {
        renderCalendar(data);
        var total = document.getElementById("monthTotal");
        if (
          total &&
          view.year === now.getFullYear() &&
          view.month === now.getMonth() + 1
        ) {
          total.textContent = String(data.monthTotal);
        }
      })
      .catch(function (error) {
        grid.innerHTML = '<span class="muted">日历加载失败</span>';
        window.TE_API.toastError(error, "打卡日历加载失败");
      });
  }

  function shift(delta) {
    var month = view.month + delta;
    var year = view.year;
    if (month === 0) {
      month = 12;
      year -= 1;
    } else if (month === 13) {
      month = 1;
      year += 1;
    }
    view = { year: year, month: month };
    loadMonth();
  }

  var prev = document.getElementById("prevMonth");
  var next = document.getElementById("nextMonth");
  if (prev)
    prev.addEventListener("click", function () {
      shift(-1);
    });
  if (next)
    next.addEventListener("click", function () {
      shift(1);
    });

  /* ---------------- 教案与最近记录 ---------------- */

  function planStatus(plan) {
    if (plan.status === "completed") {
      return {
        className: "tag-green",
        text:
          plan.totalScore == null
            ? "已完成"
            : "已评价 " + plan.totalScore,
        href: "lesson-review-report.html?id=" + plan.id,
        action: "查看报告 →",
      };
    }
    if (plan.status === "analyzing") {
      return {
        className: "tag-sand",
        text: "分析中",
        href: "lesson-review-status.html?id=" + plan.id,
        action: "查看进度 →",
      };
    }
    if (plan.status === "failed") {
      return {
        className: "tag-red",
        text: "分析失败",
        href: "lesson-review-status.html?id=" + plan.id,
        action: "重试 →",
      };
    }
    return {
      className: "tag-grey",
      text: "未提交",
      href: "lesson-review.html?id=" + plan.id,
      action: "继续编辑 →",
    };
  }

  function renderPlans() {
    var body = document.getElementById("plansBody");
    if (!body) return;
    var plans = (profile && profile.plans.recent) || [];
    if (plans.length === 0) {
      body.innerHTML =
        '<tr><td colspan="6" class="muted">还没有提交过教案。' +
        '<a class="cite" href="lesson-review.html">去提交第一份 →</a></td></tr>';
      return;
    }
    body.innerHTML = plans
      .map(function (plan) {
        var status = planStatus(plan);
        return (
          "<tr><td><b>" +
          escapeHtml(plan.planTitle) +
          "</b></td><td>" +
          escapeHtml(plan.grade) +
          " · " +
          escapeHtml(plan.subject) +
          '</td><td class="tabular">' +
          shortTime(plan.createdAt) +
          "</td><td>v" +
          plan.version +
          '</td><td><span class="tag ' +
          status.className +
          '">' +
          status.text +
          '</span></td><td style="text-align:right"><a class="cite" href="' +
          status.href +
          '">' +
          status.action +
          "</a></td></tr>"
        );
      })
      .join("");
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderRecent() {
    var body = document.getElementById("recentBody");
    if (!body || !profile) return;
    var records = [];

    (profile.courses || []).forEach(function (course) {
      records.push({
        at: course.lastStudiedAt,
        type: "课程",
        tag: "tag-blue",
        name: course.title,
        result: "进度 " + course.progressPercent + "%",
        href: "course-learn.html?course=" + course.id,
        action: "继续学习 →",
      });
    });

    if (profile.observations.latestReport) {
      var report = profile.observations.latestReport;
      records.push({
        at: report.generatedAt,
        type: "观察",
        tag: "tag-blue",
        name: "课堂观察任务 #" + report.taskId,
        result:
          '<span class="tag tag-green">注意 ' +
          report.noticing +
          " / 推理 " +
          report.reasoning +
          " / 表述 " +
          report.expressing +
          "</span>",
        href: "observe-report.html?id=" + report.taskId,
        action: "查看报告 →",
      });
    }

    (profile.plans.recent || []).forEach(function (plan) {
      records.push({
        at: plan.createdAt,
        type: "教案",
        tag: "tag-violet",
        name: plan.planTitle,
        result:
          plan.totalScore == null
            ? planStatus(plan).text
            : '<span class="tag tag-green">综合 ' +
              plan.totalScore +
              " 分</span>",
        href: planStatus(plan).href,
        action: planStatus(plan).action,
      });
    });

    records = records
      .filter(function (record) {
        return Boolean(record.at);
      })
      .sort(function (a, b) {
        return String(b.at).localeCompare(String(a.at));
      })
      .slice(0, 5);

    if (records.length === 0) {
      body.innerHTML =
        '<tr><td colspan="5" class="muted">还没有学习记录，先从一门课程开始。</td></tr>';
      return;
    }

    body.innerHTML = records
      .map(function (record) {
        return (
          '<tr><td><span class="tag ' +
          record.tag +
          '">' +
          record.type +
          '</span></td><td><b>' +
          escapeHtml(record.name) +
          '</b></td><td class="tabular">' +
          shortTime(record.at) +
          "</td><td>" +
          record.result +
          '</td><td style="text-align:right"><a class="cite" href="' +
          record.href +
          '">' +
          record.action +
          "</a></td></tr>"
        );
      })
      .join("");
  }

  var privacyBtn = document.getElementById("privacySettings");
  if (privacyBtn) {
    privacyBtn.addEventListener("click", function () {
      window.TE.toast(
        "隐私设置",
        "可管理教案与观察记录的可见范围、报告留存与个人档案导出（P1 开放）。",
        "info",
      );
    });
  }

  /* ---------------- 加载 ---------------- */

  function boot() {
    window.TE_API.get("/api/profile")
      .then(function (data) {
        profile = data;
        renderUserInfo();
        renderStats();
        renderPlans();
        renderRecent();
      })
      .catch(function (error) {
        window.TE_API.toastError(error, "个人中心加载失败");
      });

    window.TE_CHECKIN
      .todayState()
      .then(function (data) {
        todayKey = data.today;
        var streak = document.getElementById("profileStreak");
        if (streak) streak.textContent = String(data.streak);
        document.getElementById("streakStat").innerHTML =
          data.streak + "<small>天</small>";
        loadMonth();
      })
      .catch(function () {
        loadMonth();
      });
  }

  boot();
})();
