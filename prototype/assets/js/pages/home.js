/* =========================================================
 * 首页学习工作台（新版版式）
 * 数据：GET /api/home、/api/profile、/api/observation-tasks、
 *       /api/lesson-plans，打卡接口
 * ========================================================= */
(function initHome() {
  "use strict";

  var state = {
    home: null,
    profile: null,
    observations: [],
    plan: null,
  };

  var checkinBtn = document.getElementById("checkinBtn");

  var COVERS = {
    语文: "../assets/img/course-observation.svg",
    信息技术: "../assets/img/course-lesson-plan.svg",
    数学: "../assets/img/course-competition.svg",
  };

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function clock(seconds) {
    var total = Math.max(0, Math.round(Number(seconds) || 0));
    return (
      Math.floor(total / 60) + ":" + String(total % 60).padStart(2, "0")
    );
  }

  function shortDate(value) {
    if (!value) return "—";
    return String(value).slice(5, 16).replace("T", " ");
  }

  function percent(done, total) {
    if (!total) return 0;
    return Math.min(100, Math.round((done / total) * 100));
  }

  function coverFor(subject) {
    return COVERS[subject] || "../assets/img/poster-classroom.svg";
  }

  function setGauge(ringId, valueId, value, target) {
    var ring = document.getElementById(ringId);
    var label = document.getElementById(valueId);
    if (label) {
      if (window.TE_FLUID && window.TE_FLUID.animateCountTo) {
        window.TE_FLUID.animateCountTo(label, Number(value || 0));
      } else {
        label.textContent = value;
      }
    }
    if (ring) {
      var ratio = Math.max(0, Math.min(1, Number(value) / target));
      ring.setAttribute("stroke-dashoffset", String(Math.round(176 * (1 - ratio))));
    }
  }

  function setText(id, value) {
    var node = document.getElementById(id);
    if (node) node.textContent = value;
  }

  /* ---------------- 欢迎区 / 指标 ---------------- */

  function renderWelcome() {
    var home = state.home;
    var profile = state.profile;
    if (!home) return;

    setText("welcomeName", home.user.nickname || home.user.username || "同学");

    var checkin = home.checkin || {};
    var growth = (profile && profile.growth) || {};
    var observations = (profile && profile.observations) || {};
    var plans = (profile && profile.plans) || {};

    var streak = Number(checkin.streak || 0);
    var annotations = Number(observations.annotationCount || growth.annotations || 0);
    var reviews = Number(observations.submittedReviews || growth.reviewsSubmitted || 0);

    setGauge("ringStreak", "gaugeStreakValue", streak, 7);
    setGauge("ringAnnotations", "gaugeAnnotationsValue", annotations, 10);
    setGauge("ringReviews", "gaugeReviewsValue", reviews, 5);

    setText("metricCourses", Number(growth.coursesStarted || 0));
    var plansNode = document.getElementById("metricPlans");
    if (plansNode && window.TE_FLUID && window.TE_FLUID.animateCountTo) {
      window.TE_FLUID.animateCountTo(plansNode, Number(plans.total || growth.lessonPlans || 0));
    } else {
      setText("metricPlans", Number(plans.total || growth.lessonPlans || 0));
    }

    var goal = home.todayGoal || {};
    var goalText = document.getElementById("goalText");
    if (goalText) {
      if (checkin.checkedIn) {
        goalText.innerHTML =
          "今天已完成打卡，连续学习 <b class=\"font-semibold text-primary\">" +
          streak +
          " 天</b>。再完成一次观察，让证据更完整。";
      } else if (checkin.eligible) {
        goalText.innerHTML =
          "今天的打卡资格已就绪，点击「今日打卡」记录这一天。";
      } else {
        goalText.innerHTML =
          "完成一次微课观看、课堂评课或教案反思，即可获得今天的打卡资格。";
      }
    }

    var continueBtn = document.getElementById("continueBtn");
    var continueBtnLabel = document.getElementById("continueBtnLabel");
    var current = home.continueLearning;
    var firstObs = state.observations[0];

    if (continueBtn) {
      if (current) {
        continueBtn.href =
          "course-learn.html?course=" +
          current.courseId +
          "&lesson=" +
          current.lessonId;
        if (continueBtnLabel) continueBtnLabel.textContent = "继续学微课";
      } else if (firstObs && firstObs.reviewStatus !== "submitted") {
        continueBtn.href = "observe-workbench.html?id=" + firstObs.id;
        if (continueBtnLabel) continueBtnLabel.textContent = "开始课堂观察";
      } else {
        continueBtn.href = "courses.html";
        if (continueBtnLabel) continueBtnLabel.textContent = "开始第 1 步学习";
      }
    }

    // 同步三步学习主线卡片的实时状态与链接
    var step1Status = document.getElementById("step1Status");
    var step1Desc = document.getElementById("step1Desc");
    var step1Link = document.getElementById("step1Link");
    if (current) {
      var cp = percent(current.lastPositionSeconds, current.durationSeconds);
      if (step1Status) step1Status.textContent = "进行中 " + cp + "%";
      if (step1Desc) step1Desc.textContent = "正在学习《" + current.courseTitle + "》" + current.title + "。";
      if (step1Link) {
        step1Link.href = "course-learn.html?course=" + current.courseId + "&lesson=" + current.lessonId;
        step1Link.textContent = "继续学习 →";
      }
    } else if (home.recommendedCourses && home.recommendedCourses[0]) {
      var rec = home.recommendedCourses[0];
      if (step1Status) step1Status.textContent = rec.recommendReason ? "为你推荐" : "待开始";
      if (step1Desc) step1Desc.textContent = rec.recommendReason || ("推荐从《" + rec.title + "》开始。");
      if (step1Link) {
        step1Link.href = "course-learn.html?course=" + rec.id;
        step1Link.textContent = "开始学习 →";
      }
    }

    function bookTitle(name) {
      var s = String(name || "").trim();
      if (!s) return "";
      return s.indexOf("《") === 0 ? s : "《" + s + "》";
    }

    var step2Status = document.getElementById("step2Status");
    var step2Desc = document.getElementById("step2Desc");
    var step2Link = document.getElementById("step2Link");
    if (firstObs) {
      var obsDone = firstObs.reviewStatus === "submitted";
      if (step2Status) step2Status.textContent = obsDone ? "已出报告" : (firstObs.annotationCount || 0) + " 条标注";
      if (step2Desc) {
        step2Desc.textContent = obsDone
          ? bookTitle(firstObs.title) + "已完成评课，可查看三维能力与一致性报告。"
          : bookTitle(firstObs.title) + "已打点 " + (firstObs.annotationCount || 0) + " 条，继续打点并提交评课。";
      }
      if (step2Link) {
        step2Link.href = obsDone ? "observe-report.html?id=" + firstObs.id : "observe-workbench.html?id=" + firstObs.id;
        step2Link.textContent = obsDone ? "查看报告 →" : "进入工作台 →";
      }
    }

    var step3Status = document.getElementById("step3Status");
    var step3Desc = document.getElementById("step3Desc");
    var step3Link = document.getElementById("step3Link");
    if (state.plan) {
      var pDone = state.plan.status === "completed";
      if (step3Status) step3Status.textContent = pDone ? "最近 v" + state.plan.version : "草稿中";
      if (step3Desc) {
        step3Desc.textContent = pDone
          ? bookTitle(state.plan.planTitle) + "已完成评价，可查看建议或提交新版本。"
          : bookTitle(state.plan.planTitle) + "待继续编辑提交。";
      }
      if (step3Link) {
        step3Link.href = pDone ? "lesson-review-report.html?id=" + state.plan.id : "lesson-review.html?id=" + state.plan.id;
        step3Link.textContent = pDone ? "看教案报告" : "继续改教案";
      }
    }
  }

  /* ---------------- 继续学习 ---------------- */

  function renderContinue() {
    var box = document.getElementById("continueCards");
    if (!box) return;
    box.innerHTML = "";

    var home = state.home;
    if (!home) return;
    var items = [];
    var current = home.continueLearning;
    var recommended = home.recommendedCourses || [];

    if (current) {
      var subject = "语文";
      recommended.forEach(function (course) {
        if (course.id === current.courseId) subject = course.subject;
      });
      items.push({
        title: current.courseTitle,
        subtitle: current.title,
        subject: subject,
        tag: "继续学习",
        progress: percent(current.lastPositionSeconds, current.durationSeconds),
        meta: clock(current.lastPositionSeconds) + " / " + clock(current.durationSeconds),
        href:
          "course-learn.html?course=" +
          current.courseId +
          "&lesson=" +
          current.lessonId,
        action: "继续",
      });
    }

    var next = recommended.filter(function (course) {
      return !current || course.id !== current.courseId;
    })[0];
    if (next) {
      items.push({
        title: next.title,
        subtitle:
          next.recommendReason ||
          next.summary ||
          next.subject + " · " + next.category,
        subject: next.subject,
        tag: next.recommendReason ? "个性化推荐" : next.category || "推荐",
        progress: 0,
        meta: next.recommendReason ? "基于最近诊断生成" : "尚未开始",
        href: "course-learn.html?course=" + next.id,
        action: "开始",
      });
    }

    items.forEach(function (item) {
      var card = document.createElement("article");
      card.className =
        "group flex flex-col items-center gap-5 rounded-xl bg-surface p-4 transition-all hover:shadow-card sm:flex-row";
      card.innerHTML =
        '<div class="relative h-28 w-full shrink-0 overflow-hidden rounded-lg bg-surface-container sm:w-44">' +
        '<img src="' +
        esc(coverFor(item.subject)) +
        '" alt="" class="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />' +
        '<span class="absolute bottom-2 right-2 rounded-full bg-primary/80 px-2 py-0.5 font-label-sm text-label-sm text-on-primary backdrop-blur-sm">' +
        esc(item.tag) +
        "</span></div>" +
        '<div class="flex w-full min-w-0 flex-1 flex-col justify-between py-1">' +
        "<div>" +
        '<span class="rounded-md bg-surface-container px-2 py-0.5 font-label-sm text-label-sm text-primary">' +
        esc(item.subject) +
        " · " +
        esc(item.tag) +
        "</span>" +
        '<h3 class="mt-1.5 truncate font-headline-sm text-headline-sm font-semibold leading-snug text-primary">' +
        esc(item.title) +
        "</h3>" +
        '<p class="mt-0.5 truncate font-label-sm text-label-sm text-on-surface-variant">' +
        esc(item.subtitle) +
        "</p>" +
        "</div>" +
        '<div class="mt-4 flex items-center justify-between gap-4">' +
        '<div class="max-w-xs flex-1">' +
        '<div class="mb-1 flex items-center justify-between">' +
        '<span class="font-label-sm text-label-sm text-on-surface-variant">课程进度</span>' +
        '<span class="font-label-sm text-label-sm font-semibold text-primary">' +
        item.progress +
        "%</span></div>" +
        '<div class="h-1.5 w-full overflow-hidden rounded-full bg-surface-container-high">' +
        '<div class="h-full rounded-full bg-primary transition-all" style="width:' +
        item.progress +
        '%"></div></div>' +
        '<span class="mt-1 block font-label-sm text-label-sm text-outline">' +
        esc(item.meta) +
        "</span></div>" +
        '<a class="shrink-0 rounded-full bg-surface-container-lowest px-5 py-1.5 font-label-md text-label-md font-medium text-primary shadow-card transition-colors hover:bg-surface-container" href="' +
        esc(item.href) +
        '">' +
        esc(item.action) +
        "</a></div></div>";
      box.appendChild(card);
    });

    setText("continueMeta", "进行中 " + (current ? 1 : 0) + " 门");
  }

  /* ---------------- 今日任务 ---------------- */

  function buildTasks() {
    var home = state.home || {};
    var tasks = [];
    var current = home.continueLearning;

    if (current) {
      var p = percent(current.lastPositionSeconds, current.durationSeconds);
      tasks.push({
        title: current.courseTitle,
        sub: "上次看到 " + clock(current.lastPositionSeconds) + " · " + current.title,
        type: "课程学习",
        progress: p,
        href:
          "course-learn.html?course=" +
          current.courseId +
          "&lesson=" +
          current.lessonId,
        action: p > 0 ? "继续学习" : "开始学习",
      });
    }

    var obs = state.observations[0];
    if (obs) {
      var submitted = obs.reviewStatus === "submitted";
      var op = submitted ? 100 : Math.min(90, (obs.annotationCount || 0) * 15);
      tasks.push({
        title: obs.title,
        sub:
          (obs.subject || "课例") +
          " · " +
          (obs.annotationCount || 0) +
          " 条标注",
        type: "课堂观察",
        progress: op,
        href: submitted
          ? "observe-report.html?id=" + obs.id
          : "observe-workbench.html?id=" + obs.id,
        action: submitted ? "查看报告" : "继续标注",
      });
    }

    var plan = state.plan;
    if (plan) {
      var done = plan.status === "completed";
      tasks.push({
        title: plan.planTitle,
        sub:
          shortDate(plan.createdAt) +
          " 提交 · " +
          plan.charCount +
          " 字 · v" +
          plan.version,
        type: "AI 评教案",
        progress: done ? 100 : plan.status === "analyzing" ? 60 : 0,
        href: done
          ? "lesson-review-report.html?id=" + plan.id
          : "lesson-review-status.html?id=" + plan.id,
        action: done ? "查看报告" : "查看进度",
      });
    }

    return tasks;
  }

  function badgeClass(type) {
    if (type === "课堂观察") return "bg-tertiary-fixed/60 text-tertiary";
    if (type === "AI 评教案") return "bg-accent/10 text-accent";
    return "bg-surface-container text-primary";
  }

  function renderTasks() {
    var body = document.getElementById("taskRows");
    if (!body) return;
    var tasks = buildTasks();
    body.innerHTML = "";

    tasks.forEach(function (task) {
      var tr = document.createElement("tr");
      tr.className = "transition-colors hover:bg-surface/60";
      tr.innerHTML =
        '<td class="py-4 pr-4"><div class="flex flex-col">' +
        '<span class="font-headline-sm text-headline-sm font-medium text-primary">' +
        esc(task.title) +
        "</span>" +
        '<span class="mt-0.5 font-label-sm text-label-sm text-on-surface-variant">' +
        esc(task.sub) +
        "</span></div></td>" +
        '<td class="whitespace-nowrap py-4"><span class="rounded-full px-2.5 py-1 font-label-sm text-label-sm font-medium ' +
        badgeClass(task.type) +
        '">' +
        esc(task.type) +
        "</span></td>" +
        '<td class="whitespace-nowrap py-4"><div class="flex items-center gap-2">' +
        '<div class="h-1.5 w-16 overflow-hidden rounded-full bg-surface-container-high">' +
        '<div class="h-full rounded-full bg-primary transition-all" style="width:' +
        task.progress +
        '%"></div></div>' +
        '<span class="font-label-sm text-label-sm text-on-surface-variant">' +
        task.progress +
        "%</span></div></td>" +
        '<td class="whitespace-nowrap py-4 text-right"><a class="rounded-full bg-surface-container px-3.5 py-1.5 font-label-sm text-label-sm font-medium text-primary transition-colors hover:bg-surface-container-high" href="' +
        esc(task.href) +
        '">' +
        esc(task.action) +
        "</a></td>";
      body.appendChild(tr);
    });

    setText("taskCount", tasks.length + " 项任务");
  }

  /* ---------------- 最近 7 天 ---------------- */

  function renderCalendar() {
    var strip = document.getElementById("weekStrip");
    if (!strip) return;
    var home = state.home || {};
    var checkin = home.checkin || {};
    var days = checkin.last7 || [];
    strip.innerHTML = "";

    var week = ["日", "一", "二", "三", "四", "五", "六"];
    days.forEach(function (day) {
      var date = new Date(day.date + "T00:00:00");
      var isToday = day.date === home.today;
      var cls =
        "flex h-8 w-8 items-center justify-center rounded-full font-label-md text-label-md transition-colors ";
      if (day.checked) cls += "bg-primary text-on-primary font-semibold";
      else if (isToday) cls += "border border-primary text-primary font-semibold";
      else cls += "text-on-surface-variant";

      var cell = document.createElement("div");
      cell.className = "flex flex-col items-center gap-1";
      cell.innerHTML =
        '<span class="font-label-sm text-label-sm text-outline">' +
        week[date.getDay()] +
        "</span>" +
        '<span class="' +
        cls +
        '">' +
        date.getDate() +
        "</span>";
      strip.appendChild(cell);
    });

    setText("totalDays", String(checkin.totalDays || 0));
    setText("streakInline", String(checkin.streak || 0));
  }

  /* ---------------- 能力分布 ---------------- */

  function renderAbility() {
    var report =
      state.profile &&
      state.profile.observations &&
      state.profile.observations.latestReport;
    var ring = document.getElementById("abilityRing");
    var legend = document.getElementById("abilityLegend");
    var score = document.getElementById("abilityScore");
    if (!legend) return;

    if (!report) {
      if (ring) ring.setAttribute("stroke-dashoffset", "239");
      if (score) score.textContent = "—";
      legend.innerHTML =
        '<div class="flex items-center justify-between">' +
        '<span class="font-body-sm text-body-sm text-on-surface-variant">还没有观察报告</span>' +
        '<a class="text-link font-label-sm" href="observe.html">去观察 ↗</a></div>';
      return;
    }

    var rows = [
      ["敏锐注意", report.noticing, "bg-primary"],
      ["实证推理", report.reasoning, "bg-surface-tint"],
      ["专业表述", report.expressing, "bg-accent"],
    ];
    var validScores = [report.noticing, report.reasoning, report.expressing]
      .filter(function (v) {
        return typeof v === "number" && !Number.isNaN(v);
      });
    var average = validScores.length
      ? Math.round(
          validScores.reduce(function (a, b) {
            return a + b;
          }, 0) / validScores.length,
        )
      : null;
    if (score) score.textContent = average == null ? "—" : String(average);
    if (ring)
      ring.setAttribute(
        "stroke-dashoffset",
        String(average == null ? 239 : Math.round(239 * (1 - average / 100))),
      );

    legend.innerHTML = rows
      .map(function (row) {
        var isNum = typeof row[1] === "number" && !Number.isNaN(row[1]);
        var display = isNum ? String(row[1]) + " 分" : "证据不足";
        var width = isNum ? Math.max(0, Math.min(100, row[1])) : 0;
        return (
          '<div class="flex flex-col gap-1">' +
          '<div class="flex items-center justify-between">' +
          '<span class="font-body-sm text-body-sm text-on-surface">' +
          row[0] +
          "</span>" +
          '<span class="tabular font-label-sm font-semibold ' +
          (isNum ? "text-primary" : "text-outline") +
          '">' +
          display +
          "</span></div>" +
          '<div class="h-1.5 w-full overflow-hidden rounded-full bg-surface-container">' +
          '<div class="h-full rounded-full ' +
          row[2] +
          '" style="width:' +
          width +
          '%"></div></div></div>'
        );
      })
      .join("");
  }

  /* ---------------- 实习小助手 ---------------- */

  function renderAssistant() {
    var node = document.getElementById("assistantText");
    if (!node) return;
    var obs = state.observations[0];
    var plan = state.plan;

    if (obs && obs.reviewStatus !== "submitted") {
      node.textContent =
        "《" +
        obs.title +
        "》目前有 " +
        (obs.annotationCount || 0) +
        " 条标注，建议今天补完关键事件并提交评课。";
      return;
    }
    if (plan && plan.status === "completed") {
      var title = String(plan.planTitle || "");
      if (title.indexOf("《") === -1) title = "《" + title + "》";
      node.textContent =
        "教案" + title + "已完成六维评价，可查看报告并按建议修改。";
      return;
    }
    node.textContent = "今天还没有新的学习记录，先看一节微课或进入一次课堂观察吧。";
  }

  /* ---------------- 打卡 ---------------- */

  function reasonText(reason) {
    if (reason === "course_watch") return "今日已观看课程满 5 分钟";
    if (reason === "observation_submit") return "今日已提交课堂评课";
    if (reason === "plan_review_submit") return "今日已完成教案反思";
    return "还没有有效学习记录";
  }

  function renderCheckin() {
    var checkin = window.TE_CHECKIN;
    if (!checkin || !checkinBtn) return;
    var s = checkin.state();
    if (!s) return;

    if (s.checkedIn) {
      checkinBtn.disabled = true;
      checkinBtn.textContent = "今日已打卡 ✓";
      checkinBtn.setAttribute(
        "aria-label",
        "今日已打卡，连续打卡 " + s.streak + " 天",
      );
      return;
    }
    checkinBtn.disabled = false;
    checkinBtn.textContent = "今日打卡 +1";
    checkinBtn.setAttribute(
      "aria-label",
      s.eligible ? "今日已具备打卡资格" : "完成学习后可打卡",
    );
  }

  if (checkinBtn) {
    checkinBtn.addEventListener("click", function () {
      var checkin = window.TE_CHECKIN;
      var s = checkin && checkin.state();
      if (!s) return;
      if (!s.eligible) {
        window.TE.toast(
          "还不能打卡",
          reasonText(s.reason) +
            "。完成课程观看满 5 分钟、提交评课或完成教案反思后再来。",
          "info",
        );
        return;
      }
      checkinBtn.disabled = true;
      checkinBtn.textContent = "正在打卡…";
      checkin
        .checkIn()
        .then(function (data) {
          renderCheckin();
          window.TE.toast(
            data.alreadyCheckedIn ? "今天已经打过卡了" : "打卡成功",
            "连续打卡 " +
              data.streak +
              " 天，累计 " +
              data.totalDays +
              " 天（自然日去重）。",
            "success",
          );
          if (state.home) {
            state.home.checkin.streak = data.streak;
            state.home.checkin.totalDays = data.totalDays;
            state.home.checkin.checkedIn = true;
            renderWelcome();
            renderCalendar();
          }
        })
        .catch(function (error) {
          renderCheckin();
          window.TE_API.toastError(error, "打卡失败");
        });
    });
  }

  /* ---------------- 加载 ---------------- */

  function boot() {
    var requests = [
      window.TE_API.get("/api/home").catch(function () {
        return null;
      }),
      window.TE_API.get("/api/profile").catch(function () {
        return null;
      }),
      window.TE_API.get("/api/observation-tasks").catch(function () {
        return { items: [] };
      }),
      window.TE_API.get("/api/lesson-plans", { page: 1, limit: 1 }).catch(
        function () {
          return { items: [] };
        },
      ),
    ];

    Promise.all(requests)
      .then(function (results) {
        state.home = results[0];
        state.profile = results[1];
        state.observations = (results[2] && results[2].items) || [];
        state.plan = (results[3] && results[3].items && results[3].items[0]) || null;

        if (!state.home) {
          window.TE_API.toastError(
            { message: "首页数据加载失败" },
            "首页数据加载失败",
          );
          return;
        }

        renderWelcome();
        renderContinue();
        renderTasks();
        renderCalendar();
        renderAbility();
        renderAssistant();
        if (window.TE_LAYOUT && window.TE_LAYOUT.renderContinueReminder) {
          window.TE_LAYOUT.renderContinueReminder(state.home);
        }
      })
      .catch(function (error) {
        window.TE_API.toastError(error, "首页数据加载失败");
      });

    if (window.TE_CHECKIN) {
      window.TE_CHECKIN.todayState()
        .then(renderCheckin)
        .catch(function (error) {
          if (!window.TE_API.isNetworkError(error)) {
            window.TE_API.toastError(error, "打卡状态加载失败");
          }
        });
    }
  }

  boot();
})();
