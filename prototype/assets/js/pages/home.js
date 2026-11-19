/* =========================================================
 * 首页学习工作台
 * 数据：GET /api/home、GET /api/observation-tasks、
 *       GET /api/lesson-plans、GET /api/profile、打卡接口
 * ========================================================= */
(function initHome() {
  "use strict";

  var list = document.getElementById("tasks");
  var countLabel = document.getElementById("task-count");
  var checkinBtn = document.getElementById("checkinBtn");
  var streakLabel = document.getElementById("streakDaysSummary");
  var tasks = [];

  document.getElementById("today-date").textContent = new Intl.DateTimeFormat(
    "zh-CN",
    {
      timeZone: "Asia/Shanghai",
      month: "long",
      day: "numeric",
      weekday: "long",
    },
  ).format(new Date());

  function clock(seconds) {
    var total = Math.max(0, Math.round(Number(seconds) || 0));
    return (
      Math.floor(total / 60) +
      ":" +
      String(total % 60).padStart(2, "0")
    );
  }

  function shortDate(value) {
    if (!value) return "—";
    var text = String(value).slice(0, 16).replace("T", " ");
    return text.slice(5);
  }

  function toastError(error, title) {
    window.TE_API.toastError(error, title);
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /* ---------------- 精选课堂案例 ---------------- */

  var CASE_COVERS = {
    语文: "../assets/img/course-observation.svg",
    信息技术: "../assets/img/course-lesson-plan.svg",
    数学: "../assets/img/course-competition.svg",
  };

  function renderCases(items) {
    var stage = document.querySelector(".case-carousel .carousel-stage");
    var secondary = document.querySelector(".case-secondary");
    if (!stage) return;
    stage.innerHTML = "";

    if (!items || items.length === 0) {
      if (secondary) {
        secondary.innerHTML =
          '<a class="mini-case" href="observe.html"><div>' +
          '<span class="eyebrow">全部课例</span>' +
          "<h3>浏览观察任务</h3>" +
          "<p>课例与标注状态实时同步</p>" +
          '<span class="text-link">前往观察 ↗</span></div></a>';
      }
      var empty = document.createElement("article");
      empty.className = "case-slide is-active";
      empty.innerHTML =
        '<div class="case-content">' +
        '<span class="case-tag">暂无课例</span>' +
        "<h3>还没有可用的观察课例</h3>" +
        "<p>课程发布课堂观察任务后会显示在这里。</p>" +
        '<a class="focus-entry" href="observe.html">查看观察任务 ↗</a></div>';
      stage.appendChild(empty);
      return;
    }

    items.forEach(function (task, index) {
      var submitted = task.reviewStatus === "submitted";
      var target = submitted
        ? "observe-report.html?id=" + task.id
        : "observe-workbench.html?id=" + task.id;
      var article = document.createElement("article");
      article.className = "case-slide" + (index === 0 ? " is-active" : "");
      article.setAttribute("aria-hidden", String(index !== 0));
      if (index !== 0) article.inert = true;
      article.innerHTML =
        '<img src="' +
        escapeHtml(CASE_COVERS[task.subject] || "../assets/img/poster-classroom.svg") +
        '" alt="' +
        escapeHtml(task.title) +
        '课堂插画封面" />' +
        '<div class="case-shade"></div>' +
        '<div class="case-content">' +
        '<span class="case-tag">' +
        escapeHtml(task.subject || "课例") +
        " · " +
        Math.max(1, Math.round((task.durationSeconds || 0) / 60)) +
        " 分钟 · " +
        (task.annotationCount || 0) +
        " 项标注</span>" +
        "<h3>" +
        escapeHtml(task.title) +
        "</h3>" +
        "<p>" +
        escapeHtml(task.lessonTitle || "点开课例，用时间戳记录你看到的教学事件。") +
        "</p>" +
        '<a class="focus-entry" href="' +
        target +
        '">' +
        (submitted ? "查看观察报告 ↗" : "进入观察模式 ↗") +
        "</a></div>";
      stage.appendChild(article);
    });

    if (secondary) {
      var rest = items.slice(1, 3);
      secondary.innerHTML = "";
      rest.forEach(function (task) {
        var submitted = task.reviewStatus === "submitted";
        var link = document.createElement("a");
        link.className = "mini-case";
        link.href = submitted
          ? "observe-report.html?id=" + task.id
          : "observe-workbench.html?id=" + task.id;
        link.innerHTML =
          '<img src="' +
          escapeHtml(CASE_COVERS[task.subject] || "../assets/img/poster-classroom.svg") +
          '" alt="" />' +
          "<div><span class=\"eyebrow\">" +
          escapeHtml(task.subject || "课例") +
          " · " +
          Math.max(1, Math.round((task.durationSeconds || 0) / 60)) +
          " 分钟</span>" +
          "<h3>" +
          escapeHtml(task.title) +
          "</h3><p>" +
          (task.annotationCount || 0) +
          " 项标注" +
          (submitted ? " · 已提交评课" : "") +
          "</p>" +
          '<span class="text-link">' +
          (submitted ? "查看报告 ↗" : "继续观察 ↗") +
          "</span></div>";
        secondary.appendChild(link);
      });
      if (rest.length === 0) {
        secondary.innerHTML =
          '<a class="mini-case" href="observe.html"><div>' +
          '<span class="eyebrow">全部课例</span>' +
          "<h3>浏览观察任务</h3>" +
          "<p>课例与标注状态实时同步</p>" +
          '<span class="text-link">前往观察 ↗</span></div></a>';
      }
    }
  }

  /* ---------------- 今日任务 ---------------- */

  function renderTasks() {
    if (!list) return;
    list.innerHTML = "";
    tasks.forEach(function (task) {
      var card = document.createElement("article");
      card.className = "task-item";
      card.innerHTML =
        '<div class="task-meta"><span class="type-' +
        task.color +
        '">' +
        task.type +
        '</span><span data-status>' +
        task.status +
        "</span></div><h3>" +
        task.name +
        '</h3><div class="task-meter-row"><div class="meter" role="progressbar" ' +
        'aria-label="' +
        task.name +
        '进度" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' +
        task.progress +
        '"><span style="width:' +
        task.progress +
        '%"></span></div><span data-percent>' +
        task.progress +
        "%</span></div><small>" +
        task.due +
        '</small><div class="task-actions"><a href="' +
        task.href +
        '">' +
        (task.action || "进入任务") +
        " ↗</a></div>";
      list.appendChild(card);
    });

    var remaining = tasks.filter(function (task) {
      return task.progress < 100;
    }).length;
    if (countLabel)
      countLabel.textContent = remaining + " 项待完成";
  }

  function addCourseTask(home) {
    var item = home.continueLearning;
    if (!item) return;
    var percent = item.durationSeconds
      ? Math.min(
          100,
          Math.round((item.lastPositionSeconds / item.durationSeconds) * 100),
        )
      : 0;
    tasks.push({
      type: "课程学习",
      color: "blue",
      name: item.courseTitle,
      progress: percent,
      status: "进行中",
      due:
        "上次看到 " +
        clock(item.lastPositionSeconds) +
        " / " +
        clock(item.durationSeconds) +
        " · " +
        item.title,
      href:
        "course-learn.html?course=" + item.courseId + "&lesson=" + item.lessonId,
      action: "继续学习",
    });
  }

  function addRecommended(home) {
    (home.recommendedCourses || []).slice(0, 1).forEach(function (course) {
      tasks.push({
        type: "课程学习",
        color: "blue",
        name: course.title,
        progress: 0,
        status: "待开始",
        due: course.summary || course.subject + " · " + course.category,
        href: "course-learn.html?course=" + course.id,
        action: "开始学习",
      });
    });
  }

  function addObservationTask(items) {
    var task = items[0];
    if (!task) return;
    var submitted = task.reviewStatus === "submitted";
    var progress = submitted
      ? 100
      : Math.min(90, (task.annotationCount || 0) * 15);
    tasks.push({
      type: "课堂观察",
      color: "green",
      name: task.title,
      progress: progress,
      status: submitted ? "已提交" : progress > 0 ? "进行中" : "待开始",
      due:
        (submitted ? "评课已提交 · " : "") +
        (task.annotationCount || 0) +
        " 条标注 · " +
        task.subject,
      href: submitted
        ? "observe-report.html?id=" + task.id
        : "observe-workbench.html?id=" + task.id,
      action: submitted ? "查看报告" : "进入观察",
    });
  }

  function addPlanTask(data) {
    var plan = (data.items || [])[0];
    if (!plan) return;
    var done = plan.status === "completed";
    var analyzing = plan.status === "analyzing";
    tasks.push({
      type: "AI 评教案",
      color: "purple",
      name: plan.planTitle,
      progress: done ? 100 : analyzing ? 60 : 0,
      status: done ? "已完成" : analyzing ? "分析中" : "待分析",
      due:
        shortDate(plan.createdAt) +
        " 提交 · " +
        plan.charCount +
        " 字 · v" +
        plan.version,
      href: done
        ? "lesson-review-report.html?id=" + plan.id
        : "lesson-review-status.html?id=" + plan.id,
      action: done ? "查看报告" : "查看进度",
    });
  }

  /* ---------------- 观察三维雷达 ---------------- */

  function radarPoint(value, which) {
    var ratio = Math.max(0, Math.min(100, Number(value) || 0)) / 100;
    if (which === "top") return [160, 145 - 110 * ratio];
    if (which === "right") return [160 + 105 * ratio, 145 + 55 * ratio];
    return [160 - 105 * ratio, 145 + 55 * ratio];
  }

  function renderRadar(report) {
    var shape = document.getElementById("radarShape");
    var dots = document.getElementById("radarDots");
    var labels = document.getElementById("radarLabels");
    var next = document.getElementById("radarNext");
    var link = document.getElementById("radarLink");
    var svg = document.getElementById("radarSvg");
    if (!shape || !dots || !labels) return;

    if (!report) {
      shape.setAttribute("d", "");
      dots.innerHTML = "";
      labels.innerHTML =
        '<text x="160" y="18">Noticing · 注意 —</text>' +
        '<text x="247" y="224">Reasoning · 推理 —</text>' +
        '<text x="74" y="224">Articulating · 表述 —</text>';
      if (svg) svg.setAttribute("aria-label", "尚未生成观察能力报告");
      if (next) next.textContent = "完成一次课堂观察并提交评课后，生成三维能力结构。";
      if (link) link.textContent = "查看观察任务 ↗";
      return;
    }

    var noticing = report.noticing;
    var reasoning = report.reasoning;
    var expressing = report.expressing;
    var top = radarPoint(noticing, "top");
    var right = radarPoint(reasoning, "right");
    var left = radarPoint(expressing, "left");

    shape.setAttribute(
      "d",
      "M" + top.join(" ") + " " + right.join(" ") + " " + left.join(" "),
    );
    dots.innerHTML =
      '<circle cx="' + top[0] + '" cy="' + top[1] + '" r="4" />' +
      '<circle cx="' + right[0] + '" cy="' + right[1] + '" r="4" />' +
      '<circle cx="' + left[0] + '" cy="' + left[1] + '" r="4" />';
    labels.innerHTML =
      '<text x="160" y="18">Noticing · 注意 ' +
      (noticing == null ? "—" : noticing) +
      "</text>" +
      '<text x="247" y="224">Reasoning · 推理 ' +
      (reasoning == null ? "—" : reasoning) +
      "</text>" +
      '<text x="74" y="224">Articulating · 表述 ' +
      (expressing == null ? "—" : expressing) +
      "</text>";
    if (svg) {
      svg.setAttribute(
        "aria-label",
        "最近一次观察报告：注意" +
          (noticing == null ? "—" : noticing) +
          "、推理" +
          (reasoning == null ? "—" : reasoning) +
          "、表述" +
          (expressing == null ? "—" : expressing),
      );
    }
    if (next) {
      var lowest = [
        { name: "注意（捕捉教学事件）", value: noticing },
        { name: "推理（解释教学决策）", value: reasoning },
        { name: "表述（组织评课证据）", value: expressing },
      ]
        .filter(function (item) {
          return item.value != null;
        })
        .sort(function (a, b) {
          return a.value - b.value;
        })[0];
      next.textContent = lowest
        ? "下一步：优先加强" + lowest.name + "的练习。"
        : "报告尚未包含完整的三维分数。";
    }
    if (link) {
      link.textContent = "查看观察能力报告 ↗";
      link.href = "observe-report.html?id=" + report.taskId;
    }
  }

  /* ---------------- 教案六维面板 ---------------- */

  function renderPlanPanel(data) {
    var dims = document.getElementById("planDims");
    var score = document.getElementById("planScoreValue");
    var note = document.getElementById("planScoreNote");
    var diagnosis = document.getElementById("planDiagnosis");
    var link = document.getElementById("planLink");
    if (!dims) return;

    var plan = (data.items || [])[0];
    if (!plan) {
      if (score) score.textContent = "—";
      if (note) note.textContent = "/100";
      dims.innerHTML =
        '<p class="muted" style="padding:6px 0">还没有教案评价记录，先提交一份教案。</p>';
      if (diagnosis) diagnosis.textContent = "提交教案后可查看六维诊断。";
      if (link) {
        link.textContent = "去提交教案 ↗";
        link.href = "lesson-review.html";
      }
      return;
    }

    if (link) {
      link.textContent = "查看完整教案评价报告 ↗";
      link.href =
        plan.status === "completed"
          ? "lesson-review-report.html?id=" + plan.id
          : "lesson-review-status.html?id=" + plan.id;
    }

    if (plan.status !== "completed") {
      if (score) score.textContent = "—";
      if (note) note.textContent = "/100";
      dims.innerHTML =
        '<p class="muted" style="padding:6px 0">「' +
        escapeHtml(plan.planTitle) +
        "」尚未完成分析。</p>";
      if (diagnosis) diagnosis.textContent = "分析完成后显示六维分数。";
      return;
    }

    if (score) score.textContent = plan.totalScore == null ? "—" : plan.totalScore;
    if (note) note.textContent = "/100";

    window.TE_API.get("/api/lesson-plan-submissions/" + plan.id + "/report")
      .then(function (payload) {
        var report = payload.report || {};
        var results = Array.isArray(report.dimensionResults)
          ? report.dimensionResults
          : [];
        if (results.length === 0) {
          dims.innerHTML =
            '<p class="muted" style="padding:6px 0">报告没有可用的维度结果。</p>';
          return;
        }
        dims.innerHTML = results
          .map(function (item) {
            var value = item.score == null ? 0 : item.score;
            return (
              '<div class="dimension"><div><span>' +
              escapeHtml(item.label) +
              "</span><b>" +
              (item.score == null ? "—" : item.score) +
              "</b></div>" +
              '<div class="meter"><span style="width:' +
              value +
              '%"></span></div></div>'
            );
          })
          .join("");

        if (diagnosis) {
          var scored = results.filter(function (item) {
            return item.score != null;
          });
          if (scored.length < 2) {
            diagnosis.textContent = "关键维度信息不足，暂不比较优势与短板。";
            return;
          }
          var sorted = scored.slice().sort(function (a, b) {
            return b.score - a.score;
          });
          diagnosis.innerHTML =
            "<b>优势</b> " +
            escapeHtml(sorted[0].label) +
            "<br /><b>待改进</b> " +
            escapeHtml(sorted[sorted.length - 1].label);
        }
      })
      .catch(function () {
        dims.innerHTML =
          '<p class="muted" style="padding:6px 0">六维结果加载失败。</p>';
      });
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
    var state = checkin.state();
    if (!state || !checkinBtn) return;

    streakLabel.textContent = state.streak;
    if (state.checkedIn) {
      checkinBtn.disabled = true;
      checkinBtn.textContent = "今日已打卡 ✓";
      checkinBtn.setAttribute(
        "aria-label",
        "今日已打卡，连续打卡 " + state.streak + " 天",
      );
      return;
    }
    checkinBtn.disabled = false;
    checkinBtn.textContent = "今日打卡 +1";
    checkinBtn.setAttribute(
      "aria-label",
      state.eligible
        ? "今日已具备打卡资格"
        : "完成课程观看、评课或教案反思后可打卡",
    );
  }

  if (checkinBtn) {
    checkinBtn.addEventListener("click", function () {
      var checkin = window.TE_CHECKIN;
      var state = checkin.state();
      if (!state) return;
      if (!state.eligible) {
        window.TE.toast(
          "还不能打卡",
          reasonText(state.reason) +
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
        })
        .catch(function (error) {
          renderCheckin();
          toastError(error, "打卡失败");
        });
    });
  }

  /* ---------------- 成长趋势 ---------------- */

  function renderGrowth(profile) {
    var points = (profile.plans.recent || [])
      .filter(function (plan) {
        return plan.totalScore != null;
      })
      .slice(0, 5)
      .reverse();

    var pointsBox = document.getElementById("growth-points");
    var line = document.getElementById("growthLine");
    var detail = document.getElementById("growth-detail");
    var latestText = document.getElementById("growthLatestText");
    var latestMeta = document.getElementById("growthLatestMeta");
    if (!pointsBox) return;
    pointsBox.innerHTML = "";

    if (points.length === 0) {
      if (line) line.setAttribute("d", "");
      if (detail) detail.textContent = "还没有教案评价记录，先提交一份教案。";
      if (latestText) latestText.textContent = "暂无评价记录";
      if (latestMeta) latestMeta.textContent = "完成一次 AI 评教案后生成趋势";
      return;
    }

    var xs = [];
    var ys = [];
    points.forEach(function (plan, index) {
      var x =
        points.length === 1
          ? 50
          : 6.67 + (index * 86.66) / (points.length - 1);
      var y = Math.min(90, Math.max(8, 90 - Number(plan.totalScore) * 0.8));
      xs.push(20 + (index * 260) / Math.max(1, points.length - 1));
      ys.push(105 - Number(plan.totalScore) * 0.9);
      if (points.length === 1) xs[xs.length - 1] = 150;

      var button = document.createElement("button");
      button.type = "button";
      button.className = "growth-point";
      button.style.left = x + "%";
      button.style.top = y + "%";
      var text =
        shortDate(plan.createdAt) +
        " · " +
        plan.planTitle +
        " · " +
        plan.totalScore +
        " 分";
      button.setAttribute("aria-label", text);
      var show = function () {
        if (detail) detail.textContent = text;
      };
      button.addEventListener("mouseenter", show);
      button.addEventListener("focus", show);
      button.addEventListener("click", show);
      pointsBox.appendChild(button);
    });

    if (line) {
      var d = xs
        .map(function (x, index) {
          return (index === 0 ? "M" : "") + x + " " + ys[index];
        })
        .join(" ");
      line.setAttribute("d", d);
    }

    var latest = points[points.length - 1];
    if (latestText)
      latestText.textContent =
        shortDate(latest.createdAt) + " · " + latest.planTitle;
    if (latestMeta)
      latestMeta.textContent =
        "六维量表 v1.2 · 综合 " + latest.totalScore + " 分（规则模拟）";
    if (detail) detail.textContent = "选择图中节点，查看训练详情。";
  }

  /* ---------------- 加载 ---------------- */

  function boot() {
    window.TE_API.get("/api/home")
      .then(function (home) {
        addCourseTask(home);
        addRecommended(home);
      })
      .catch(function (error) {
        toastError(error, "首页数据加载失败");
      })
      .then(function () {
        return window.TE_API.get("/api/observation-tasks").catch(function () {
          return { items: [] };
        });
      })
      .then(function (data) {
        var items = data.items || [];
        addObservationTask(items);
        renderCases(items);
        return window.TE_API.get("/api/lesson-plans", {
          page: 1,
          limit: 1,
        }).catch(function () {
          return { items: [] };
        });
      })
      .then(function (data) {
        addPlanTask(data);
        renderTasks();
        renderPlanPanel(data);
      });

    window.TE_CHECKIN
      .todayState()
      .then(function () {
        renderCheckin();
      })
      .catch(function (error) {
        if (!window.TE_API.isNetworkError(error)) {
          toastError(error, "打卡状态加载失败");
        }
      });

    window.TE_API.get("/api/profile")
      .then(function (profile) {
        renderGrowth(profile);
        renderRadar(profile.observations && profile.observations.latestReport);
      })
      .catch(function () {
        /* 成长趋势失败不影响首页主任务 */
      });
  }

  boot();
})();
