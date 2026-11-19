/* =========================================================
 * 课堂观察与评课 · 任务列表
 * 数据：GET /api/observation-tasks
 * ========================================================= */
(function initObserveList() {
  "use strict";

  var grid = document.getElementById("taskGrid");
  var recordBody = document.getElementById("recordBody");
  var latestLink = document.getElementById("latestReportLink");
  var tasks = [];

  var COVERS = {
    语文: "../assets/img/course-observation.svg",
    信息技术: "../assets/img/course-lesson-plan.svg",
    数学: "../assets/img/course-competition.svg",
  };
  var FALLBACK_COVER = "../assets/img/poster-classroom.svg";

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function coverFor(task) {
    return COVERS[task.subject] || FALLBACK_COVER;
  }

  function minutes(task) {
    return Math.max(1, Math.round((Number(task.durationSeconds) || 0) / 60));
  }

  function reviewLabel(status) {
    if (status === "submitted") return "已提交";
    if (status === "draft") return "草稿";
    return "未开始";
  }

  function statusOf(task) {
    if (task.reviewStatus === "submitted") {
      return { tag: "已完成", cls: "tag-green", foot: "报告已生成" };
    }
    if (task.reviewStatus === "draft") {
      return { tag: "进行中", cls: "tag-red", foot: "评课待提交" };
    }
    if (task.annotationCount > 0) {
      return { tag: "进行中", cls: "tag-red", foot: "标注进行中" };
    }
    return { tag: "未开始", cls: "tag-grey", foot: "尚未开始" };
  }

  function actionFor(task) {
    if (task.reviewStatus === "submitted") {
      return {
        href: "observe-report.html?id=" + task.id,
        label: "查看报告",
        cls: "btn-ghost btn-sm",
      };
    }
    return {
      href: "observe-workbench.html?id=" + task.id,
      label: task.annotationCount > 0 ? "继续工作台" : "进入工作台",
      cls: "btn-primary btn-sm",
    };
  }

  function buildCard(task) {
    var status = statusOf(task);
    var action = actionFor(task);
    var card = document.createElement("article");
    card.className = "course-card";
    card.innerHTML =
      '<div class="cover" style="position:relative">' +
      '<img src="' +
      escapeHtml(coverFor(task)) +
      '" alt="' +
      escapeHtml(task.title) +
      '封面" />' +
      '<div style="position:absolute;left:10px;top:10px;display:flex;gap:6px;flex-wrap:wrap">' +
      '<span class="tag ' +
      status.cls +
      '">' +
      escapeHtml(status.tag) +
      "</span>" +
      '<span class="stage-pill">' +
      escapeHtml(task.subject || "课例") +
      " · 课例录像</span>" +
      "</div></div>" +
      "<h3>" +
      escapeHtml(task.title) +
      "</h3>" +
      "<p>" +
      escapeHtml(task.lessonTitle || task.courseTitle || "未命名课例") +
      " · " +
      minutes(task) +
      " 分钟 · " +
      (task.annotationCount || 0) +
      " 项标注 · " +
      escapeHtml(reviewLabel(task.reviewStatus)) +
      "</p>" +
      '<div class="tags">' +
      '<span class="tag tag-blue">' +
      escapeHtml(task.subject || "未分类") +
      "</span>" +
      '<span class="tag tag-grey">' +
      escapeHtml(task.courseTitle || "观察课例") +
      "</span>" +
      "</div>" +
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:auto;padding-top:6px">' +
      "<span class=\"muted\">" +
      escapeHtml(status.foot) +
      "</span>" +
      '<a class="' +
      action.cls +
      '" href="' +
      action.href +
      '">' +
      escapeHtml(action.label) +
      "</a></div>";
    return card;
  }

  function buildRow(task) {
    var status = statusOf(task);
    var action = actionFor(task);
    var tr = document.createElement("tr");
    tr.innerHTML =
      "<td><b>" +
      escapeHtml(task.title) +
      "</b></td>" +
      '<td class="tabular">' +
      (task.annotationCount || 0) +
      "</td>" +
      "<td>" +
      escapeHtml(reviewLabel(task.reviewStatus)) +
      "</td>" +
      '<td><span class="tag ' +
      status.cls +
      '">' +
      escapeHtml(status.tag) +
      "</span></td>" +
      '<td style="text-align:right"><a class="cite" href="' +
      action.href +
      '">' +
      (task.reviewStatus === "submitted" ? "查看报告 →" : "继续 →") +
      "</a></td>";
    return tr;
  }

  function render() {
    if (!grid || !recordBody) return;
    grid.innerHTML = "";
    recordBody.innerHTML = "";

    if (tasks.length === 0) {
      grid.innerHTML =
        '<div class="panel empty" style="grid-column:1/-1">' +
        '<span class="material-symbols-outlined">video_library</span>' +
        "<p>还没有可用的观察任务</p>" +
        "<p>课程发布课堂观察任务后会显示在这里。</p></div>";
      recordBody.innerHTML =
        '<tr><td colspan="5" class="muted">暂无观察记录。</td></tr>';
      return;
    }

    tasks.forEach(function (task) {
      grid.appendChild(buildCard(task));
      recordBody.appendChild(buildRow(task));
    });

    var submitted = tasks.filter(function (task) {
      return task.reviewStatus === "submitted";
    });
    if (latestLink && submitted.length > 0) {
      latestLink.href =
        "observe-report.html?id=" + submitted[submitted.length - 1].id;
    }
  }

  function load() {
    window.TE_API.get("/api/observation-tasks")
      .then(function (data) {
        tasks = data.items || [];
        render();
      })
      .catch(function (error) {
        grid.innerHTML =
          '<div class="panel empty" style="grid-column:1/-1">' +
          '<span class="material-symbols-outlined">cloud_off</span>' +
          "<p>观察任务加载失败</p><p>" +
          escapeHtml(error.message) +
          "</p></div>";
        recordBody.innerHTML =
          '<tr><td colspan="5" class="muted">观察记录加载失败。</td></tr>';
        window.TE_API.toastError(error, "观察任务加载失败");
      });
  }

  load();
})();
