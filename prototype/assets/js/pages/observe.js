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
    if (task && task.videoUrl) {
      var m = /^\/uploads\/videos\/([^/]+)\.(mp4|webm)$/i.exec(task.videoUrl);
      if (m) {
        var poster = "/uploads/videos/posters/" + m[1] + ".jpg";
        if (window.TE_AUTH && window.TE_AUTH.resolveAssetUrl) {
          return window.TE_AUTH.resolveAssetUrl(poster);
        }
        return poster;
      }
    }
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
      return { tag: "已完成", cls: "bg-tertiary-fixed/70 text-tertiary", foot: "报告已生成" };
    }
    if (task.reviewStatus === "draft") {
      return { tag: "进行中", cls: "bg-accent/15 text-accent", foot: "评课待提交" };
    }
    if (task.annotationCount > 0) {
      return { tag: "进行中", cls: "bg-accent/15 text-accent", foot: "标注进行中" };
    }
    return { tag: "未开始", cls: "bg-surface-container text-on-surface-variant", foot: "尚未开始" };
  }

  function actionFor(task) {
    if (task.reviewStatus === "submitted") {
      return {
        href: "observe-report.html?id=" + task.id,
        label: "查看报告",
        cls: "border border-outline-variant bg-surface-container-lowest text-primary hover:bg-surface-container",
      };
    }
    return {
      href: "observe-workbench.html?id=" + task.id,
      label: task.annotationCount > 0 ? "继续工作台" : "进入工作台",
      cls: "bg-primary text-on-primary hover:bg-primary/90",
    };
  }

  function buildCard(task) {
    var status = statusOf(task);
    var action = actionFor(task);
    var card = document.createElement("article");
    card.className =
      "flex flex-col gap-6 rounded-2xl border border-outline-variant bg-surface-container-lowest p-6 shadow-card transition-all hover:shadow-floating xl:flex-row";
    card.innerHTML =
      '<div class="relative aspect-video w-full shrink-0 overflow-hidden rounded-xl bg-primary xl:w-[380px]">' +
      '<img src="' +
      escapeHtml(coverFor(task)) +
      '" alt="' +
      escapeHtml(task.title) +
      '封面" class="h-full w-full object-cover transition-transform duration-500 hover:scale-105" />' +
      '<div class="absolute inset-0 bg-gradient-to-t from-primary/85 via-primary/25 to-transparent"></div>' +
      '<div class="absolute left-3 top-3 z-10 flex items-center gap-2">' +
      '<span class="rounded-md px-2 py-0.5 font-label-sm text-label-sm font-medium backdrop-blur-sm ' +
      status.cls +
      '">' +
      escapeHtml(status.tag) +
      "</span>" +
      '<span class="rounded-md bg-white/80 px-2 py-0.5 font-label-sm text-label-sm font-medium text-primary backdrop-blur-sm">' +
      escapeHtml(task.subject || "课例") +
      " · 课例录像</span></div>" +
      '<div class="absolute right-3 top-3 z-10 rounded-md bg-primary/75 px-2 py-0.5 font-label-sm text-label-sm tracking-wide text-white backdrop-blur-sm">约 ' +
      minutes(task) +
      " 分钟</div>" +
      '<div class="absolute inset-0 flex items-center justify-center">' +
      '<span class="flex h-12 w-12 items-center justify-center rounded-full bg-surface-container-lowest/90 text-accent shadow-floating backdrop-blur-md">' +
      '<span class="material-symbols-outlined text-[26px]">play_arrow</span></span></div>' +
      '<div class="absolute inset-x-0 bottom-0 h-1 bg-white/20">' +
      '<div class="h-full bg-accent" style="width:' +
      Math.min(100, (task.annotationCount || 0) * 20) +
      '%"></div></div></div>' +
      '<div class="flex flex-1 flex-col justify-between gap-4">' +
      '<div class="flex flex-col gap-3">' +
      '<div class="flex flex-wrap items-center gap-2">' +
      '<span class="flex h-6 items-center gap-1 rounded-md bg-primary/10 px-2 font-label-sm text-label-sm font-medium text-primary">' +
      escapeHtml(task.courseTitle || "观察课例") +
      "</span>" +
      '<span class="flex h-6 items-center rounded-md bg-surface-container px-2 font-label-sm text-label-sm font-medium text-on-surface-variant">' +
      escapeHtml(task.lessonTitle || "未命名课例") +
      "</span>" +
      '<span class="flex h-6 items-center rounded-md bg-accent/10 px-2 font-label-sm text-label-sm font-semibold text-accent">' +
      (task.annotationCount || 0) +
      " 项打点标注</span></div>" +
      '<h3 class="font-headline-md text-headline-md font-semibold tracking-tight text-primary">' +
      escapeHtml(task.title) +
      "</h3>" +
      '<p class="font-body-md text-body-md leading-relaxed text-on-surface-variant">' +
      escapeHtml(task.instructions || task.lessonTitle || "点开课例，用时间戳记录你看到的教学事件。") +
      "</p>" +
      '<div class="grid max-w-md grid-cols-3 gap-3 rounded-xl bg-surface-container-low p-3">' +
      '<div><div class="font-label-sm text-label-sm text-outline">课例总时长</div><div class="mt-0.5 font-label-md font-semibold text-primary">' +
      minutes(task) +
      " 分钟</div></div>" +
      '<div><div class="font-label-sm text-label-sm text-outline">我的标注</div><div class="mt-0.5 font-label-md font-semibold text-primary">' +
      (task.annotationCount || 0) +
      " 条</div></div>" +
      '<div><div class="font-label-sm text-label-sm text-outline">评课状态</div><div class="mt-0.5 font-label-md font-semibold text-primary">' +
      escapeHtml(reviewLabel(task.reviewStatus)) +
      "</div></div></div></div>" +
      '<div class="flex flex-wrap items-center justify-between gap-3 border-t border-outline-variant pt-4">' +
      '<span class="font-label-sm text-label-sm text-on-surface-variant">' +
      escapeHtml(status.foot) +
      "</span>" +
      '<a class="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 font-label-md font-medium transition-colors ' +
      action.cls +
      '" href="' +
      action.href +
      '">' +
      escapeHtml(action.label) +
      '<span class="material-symbols-outlined text-[16px]">arrow_forward</span></a></div></div>';
    return card;
  }

  function buildRow(task) {
    var status = statusOf(task);
    var action = actionFor(task);
    var tr = document.createElement("tr");
    tr.className = "transition-colors hover:bg-surface/60";
    tr.innerHTML =
      '<td class="px-5 py-4"><b class="font-label-md font-semibold text-primary">' +
      escapeHtml(task.title) +
      "</b></td>" +
      '<td class="tabular px-5 py-4 text-on-surface-variant">' +
      (task.annotationCount || 0) +
      "</td>" +
      '<td class="px-5 py-4 text-on-surface-variant">' +
      escapeHtml(reviewLabel(task.reviewStatus)) +
      "</td>" +
      '<td class="px-5 py-4"><span class="rounded-full px-2.5 py-1 font-label-sm text-label-sm font-medium ' +
      status.cls +
      '">' +
      escapeHtml(status.tag) +
      "</span></td>" +
      '<td class="px-5 py-4 text-right"><a class="font-label-sm font-medium text-primary transition-colors hover:text-accent" href="' +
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
