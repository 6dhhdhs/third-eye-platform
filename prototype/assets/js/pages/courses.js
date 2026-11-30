/* =========================================================
 * 课程列表 · 服务器课程 + 客户端搜索/筛选（PRD 5.4，空状态见 9.2）
 * 数据：GET /api/courses、GET /api/home（继续学习）
 * ========================================================= */
(function initCourses() {
  "use strict";

  var searchInput = document.getElementById("courseSearch");
  var grid = document.getElementById("courseGrid");
  var emptyState = document.getElementById("courseEmpty");
  var countLabel = document.getElementById("courseCount");
  var chips = Array.prototype.slice.call(
    document.querySelectorAll(".filter-chip"),
  );

  var filters = { subject: "all", type: "all" };
  var keyword = (window.TE.param("q") || "").trim();
  var courses = [];

  var COVERS = {
    语文: "../assets/img/course-observation.svg",
    通识: "../assets/img/course-competition.svg",
    信息技术: "../assets/img/course-lesson-plan.svg",
  };
  var FALLBACK_COVER = "../assets/img/poster-classroom.svg";

  if (keyword && searchInput) searchInput.value = keyword;

  function coverUrl(course) {
    if (course.coverUrl) {
      if (window.TE_AUTH && window.TE_AUTH.resolveAssetUrl) {
        return window.TE_AUTH.resolveAssetUrl(course.coverUrl);
      }
      return course.coverUrl;
    }
    return COVERS[course.subject] || FALLBACK_COVER;
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function progressLabel(course) {
    if (course.learningStatus === "completed") return "已完成";
    if (course.progressPercent > 0) return course.progressPercent + "%";
    if (course.learningStatus === "in_progress") return "学习中";
    return "未开始";
  }

  function buildCard(course) {
    var percent = course.learningStatus === "completed"
      ? 100
      : Math.max(0, Math.min(100, Number(course.progressPercent) || 0));
    var action =
      course.learningStatus === "completed"
        ? "再次学习"
        : percent > 0
          ? "继续学习"
          : "开始学习";
    var icon = percent > 0 || course.learningStatus === "completed"
      ? "play_circle"
      : "arrow_forward";

    var card = document.createElement("a");
    card.href = "course-learn.html?course=" + course.id;
    card.setAttribute("data-tilt-card", "");
    card.setAttribute("data-shared-card", "");
    card.setAttribute("data-shared-title", course.title || "");
    card.setAttribute("data-shared-desc", course.summary || "系统化教学观察与设计微课。");
    card.setAttribute("data-shared-meta", (course.category || "课程") + " · " + (course.subject || "通识") + " · 共 " + Number(course.lessonCount || 0) + " 节");
    card.setAttribute("data-shared-badge", course.category || "核心课程");
    card.className =
      "group flex flex-col overflow-hidden rounded-xl border border-outline-variant bg-surface-container-lowest shadow-card transition-all hover:shadow-floating" +
      (Number(course.id) === 1 ? " te-glow-card" : "");
    card.dataset.subject = course.subject || "";
    card.dataset.type = course.category || "";
    card.dataset.title = course.title || "";
    card.innerHTML =
      '<div class="relative aspect-[16/9] w-full overflow-hidden bg-surface-container">' +
      '<img src="' +
      escapeHtml(coverUrl(course)) +
      '" alt="' +
      escapeHtml(course.title) +
      '课程封面" class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />' +
      '<div class="absolute inset-0 bg-gradient-to-t from-primary/45 via-transparent to-transparent"></div>' +
      '<div class="absolute left-3 top-3 flex gap-1.5">' +
      '<span class="rounded bg-white/95 px-2 py-0.5 font-label-sm text-label-sm font-medium text-primary backdrop-blur-sm">' +
      escapeHtml(course.category || "课程") +
      "</span>" +
      '<span class="rounded bg-white/95 px-2 py-0.5 font-label-sm text-label-sm text-outline backdrop-blur-sm">' +
      escapeHtml(course.subject || "未分类") +
      "</span></div>" +
      '<button type="button" data-shared-trigger title="快速展开预览" class="absolute right-3 top-3 z-20 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-sm transition-colors hover:bg-primary">速览</button>' +
      '<span class="absolute bottom-2.5 right-3 font-label-sm text-label-sm font-medium text-on-primary">共 ' +
      Number(course.lessonCount || 0) +
      " 节</span></div>" +
      '<div class="flex flex-1 flex-col justify-between p-5">' +
      "<div>" +
      '<h3 class="line-clamp-1 font-headline-sm text-headline-sm font-semibold tracking-tight text-primary transition-colors group-hover:text-accent">' +
      escapeHtml(course.title) +
      "</h3>" +
      '<p class="mt-2 line-clamp-2 font-body-sm text-body-sm text-on-surface-variant">' +
      escapeHtml(course.summary || "课程简介待补充。") +
      "</p></div>" +
      '<div class="mt-6 border-t border-outline-variant pt-4">' +
      '<div class="mb-1.5 flex items-center justify-between font-label-sm text-label-sm">' +
      '<span class="text-outline">进度 <b class="font-semibold text-accent">' +
      progressLabel(course) +
      "</b></span>" +
      '<span class="text-outline">' +
      (course.learningStatus === "completed" ? "已完成" : percent > 0 ? "进行中" : "未开始") +
      "</span></div>" +
      '<div class="mb-4 h-1 w-full overflow-hidden rounded-full bg-surface-container">' +
      '<div class="h-full rounded-full bg-accent transition-all" style="width:' +
      percent +
      '%"></div></div>' +
      '<span class="flex w-full items-center justify-center gap-1 rounded-lg bg-surface-container px-3 py-2 font-label-md text-label-md font-medium text-primary transition-all group-hover:bg-primary group-hover:text-on-primary">' +
      action +
      '<span class="material-symbols-outlined text-[16px]">' +
      icon +
      "</span></span></div></div>";
    return card;
  }

  function render() {
    if (!grid) return;
    grid.innerHTML = "";
    var visible = 0;

    courses.forEach(function (course) {
      var matchSubject =
        filters.subject === "all" || course.subject === filters.subject;
      var matchType =
        filters.type === "all" || course.category === filters.type;
      var haystack =
        [course.title, course.summary, course.subject, course.category]
          .filter(Boolean)
          .join(" ");
      var matchKeyword = !keyword || haystack.indexOf(keyword) !== -1;
      if (!(matchSubject && matchType && matchKeyword)) return;
      grid.appendChild(buildCard(course));
      visible += 1;
    });

    if (countLabel) countLabel.textContent = "共 " + visible + " 门";
    if (emptyState) emptyState.hidden = visible !== 0 || courses.length === 0;
    grid.setAttribute("aria-busy", "false");
  }

  /* ---------------- 继续学习 ---------------- */

  function formatClock(seconds) {
    var total = Math.max(0, Number(seconds) || 0);
    var minutes = Math.floor(total / 60);
    var rest = total % 60;
    return minutes + ":" + String(rest).padStart(2, "0");
  }

  function renderContinue(detail) {
    var section = document.getElementById("continueSection");
    if (!section) return;
    var item = detail && detail.continueLearning;
    if (!item) {
      section.hidden = true;
      return;
    }
    var percent = item.durationSeconds
      ? Math.min(100, Math.round((item.lastPositionSeconds / item.durationSeconds) * 100))
      : 0;

    section.hidden = false;
    document.getElementById("continueUpdated").textContent =
      "实时同步自学习账号";
    var card = document.getElementById("continueCard");
    if (card) {
      card.href =
        "course-learn.html?course=" +
        item.courseId +
        "&lesson=" +
        item.lessonId;
    }
    document.getElementById("continueTitle").textContent = item.courseTitle;
    document.getElementById("continueLesson").textContent =
      "上次学到「" + item.title + "」";
    document.getElementById("continueProgress").textContent =
      "学习进度 " + percent + "% · 剩余 " + formatClock(item.durationSeconds - item.lastPositionSeconds);
    document.getElementById("continueTime").textContent =
      formatClock(item.lastPositionSeconds) +
      " / " +
      formatClock(item.durationSeconds);
    document.getElementById("continueMeter").style.width = percent + "%";
  }

  /* ---------------- 加载 ---------------- */

  var videoGrid = document.getElementById("courseVideoGrid");
  var videoCategoryChips = document.getElementById("videoCategoryChips");
  var videoAssets = [];
  var videoCategory = "all";

  function resolveMedia(raw) {
    if (!raw) return FALLBACK_COVER;
    if (window.TE_AUTH && window.TE_AUTH.resolveAssetUrl) {
      return window.TE_AUTH.resolveAssetUrl(raw);
    }
    return raw;
  }

  function videoTargetHref(v) {
    if (v.courseId && v.lessonId) {
      return "course-learn.html?course=" + v.courseId + "&lesson=" + v.lessonId;
    }
    return "course-learn.html?video=" + v.id;
  }

  function renderVideoChips(categories) {
    if (!videoCategoryChips) return;
    var list = ["all"].concat(categories || []);
    videoCategoryChips.innerHTML = list
      .map(function (cat) {
        var on = cat === videoCategory;
        var label = cat === "all" ? "全部视频" : cat;
        return (
          '<button type="button" data-vcat="' + escapeHtml(cat) + '" class="rounded-full px-3 py-1 text-[12px] font-medium transition-colors ' +
          (on
            ? "bg-primary text-white"
            : "border border-outline-variant bg-white text-on-surface-variant hover:bg-surface-container-low") +
          '">' + escapeHtml(label) + "</button>"
        );
      })
      .join("");
    videoCategoryChips.querySelectorAll("[data-vcat]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        videoCategory = btn.getAttribute("data-vcat") || "all";
        renderVideoChips(categories);
        renderVideos();
      });
    });
  }

  function renderVideos() {
    if (!videoGrid) return;
    var list = videoAssets.filter(function (v) {
      var matchCat = videoCategory === "all" || v.category === videoCategory;
      var hay = [v.title, v.subject, v.gradeLevel, v.category, v.description, v.courseTitle]
        .filter(Boolean)
        .join(" ");
      var matchKw = !keyword || hay.indexOf(keyword) !== -1;
      return matchCat && matchKw;
    });

    if (!list.length) {
      videoGrid.innerHTML =
        '<div class="col-span-full rounded-2xl border border-dashed border-outline-variant bg-white py-10 text-center text-[13px] text-outline">没有匹配的教学视频课例</div>';
      return;
    }

    videoGrid.innerHTML = list
      .map(function (v) {
        var poster = resolveMedia(v.posterUrl);
        var href = videoTargetHref(v);
        var badgeText = v.courseTitle ? "所属课程 · " + v.courseTitle : v.subject + " · " + v.gradeLevel;
        return (
          '<a href="' + escapeHtml(href) + '" data-tilt-card data-shared-card data-shared-title="' + escapeHtml(v.title) + '" data-shared-desc="' + escapeHtml(v.description || "") + '" data-shared-meta="' + escapeHtml(v.subject + " · " + v.gradeLevel + " · " + formatClock(v.durationSeconds)) + '" data-shared-badge="' + escapeHtml(v.category) + '" class="group flex flex-col overflow-hidden rounded-xl border border-outline-variant bg-surface-container-lowest shadow-card transition-all hover:shadow-floating">' +
          '<div class="relative aspect-video w-full overflow-hidden bg-[#13232E]">' +
          '<img src="' + escapeHtml(poster) + '" alt="' + escapeHtml(v.title) + '" class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />' +
          '<div class="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent"></div>' +
          '<span class="absolute left-3 top-3 rounded bg-black/60 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur-sm">' + escapeHtml(v.category) + "</span>" +
          '<button type="button" data-shared-trigger title="快速展开课例详情" class="absolute right-3 top-3 z-20 rounded-full bg-black/55 px-2.5 py-0.5 text-[11px] font-medium text-white backdrop-blur-sm transition-colors hover:bg-primary">速览</button>' +
          '<span class="tabular absolute bottom-2.5 right-3 rounded bg-black/75 px-2 py-0.5 text-[11px] font-semibold text-white">' + formatClock(v.durationSeconds) + "</span>" +
          '<span class="absolute inset-0 flex items-center justify-center opacity-0 transition-opacity group-hover:opacity-100">' +
          '<span class="flex h-11 w-11 items-center justify-center rounded-full bg-white/95 text-primary shadow-floating">' +
          '<span class="material-symbols-outlined notranslate text-[26px]" translate="no">play_arrow</span></span></span></div>' +
          '<div class="flex flex-1 flex-col justify-between gap-3 p-4">' +
          '<div><div class="mb-1 flex items-center gap-1.5 text-[11px] text-outline"><span class="font-semibold text-primary">' + escapeHtml(v.subject) + "</span><span>·</span><span>" + escapeHtml(v.gradeLevel) + "</span></div>" +
          '<h3 class="line-clamp-2 text-[15px] font-bold leading-snug text-primary transition-colors group-hover:text-accent">' + escapeHtml(v.title) + "</h3>" +
          '<p class="mt-1.5 line-clamp-2 text-[12px] leading-relaxed text-on-surface-variant">' + escapeHtml(v.description || "") + "</p></div>" +
          '<div class="flex items-center justify-between border-t border-surface-container pt-2.5 text-[12px]">' +
          '<span class="truncate text-outline max-w-[72%]">' + escapeHtml(badgeText) + "</span>" +
          '<span class="shrink-0 font-medium text-primary group-hover:text-accent">去播放 →</span></div></div></a>'
        );
      })
      .join("");
  }

  function load() {
    window.TE_API.get("/api/courses", { limit: 100 })
      .then(function (data) {
        courses = data.items || [];
        render();
      })
      .catch(function (error) {
        grid.innerHTML =
          '<div class="panel empty" style="grid-column:1/-1">' +
          '<span class="material-symbols-outlined notranslate" translate="no">cloud_off</span>' +
          "<p>课程加载失败</p><p>" +
          escapeHtml(error.message) +
          "</p></div>";
        grid.setAttribute("aria-busy", "false");
        if (countLabel) countLabel.textContent = "加载失败";
        window.TE_API.toastError(error, "课程加载失败");
      });

    window.TE_API.get("/api/videos", { limit: 48 })
      .then(function (data) {
        videoAssets = data.items || [];
        renderVideoChips(data.facets && data.facets.categories);
        renderVideos();
      })
      .catch(function () {
        if (videoGrid) {
          videoGrid.innerHTML =
            '<div class="col-span-full rounded-2xl border border-outline-variant bg-white py-8 text-center text-[13px] text-outline">教学视频列表暂不可用</div>';
        }
      });

    window.TE_API.get("/api/home")
      .then(renderContinue)
      .catch(function () {
        /* 继续学习是增强信息，失败不打扰课程列表 */
      });
  }

  /* ---------------- 交互 ---------------- */

  function setChipState(chip, active) {
    chip.classList.toggle("is-on", active);
    chip.setAttribute("aria-pressed", String(active));
  }

  chips.forEach(function (chip) {
    chip.addEventListener("click", function () {
      var group = chip.dataset.filterGroup;
      filters[group] = chip.dataset.value;
      chips.forEach(function (other) {
        if (other.dataset.filterGroup === group)
          setChipState(other, other === chip);
      });
      render();
    });
  });

  if (searchInput) {
    searchInput.addEventListener("input", function () {
      keyword = searchInput.value.trim();
      render();
      renderVideos();
    });
  }

  function resetFilters() {
    filters = { subject: "all", type: "all" };
    videoCategory = "all";
    keyword = "";
    if (searchInput) searchInput.value = "";
    chips.forEach(function (chip) {
      setChipState(chip, chip.dataset.value === "all");
    });
    render();
    renderVideos();
  }

  ["clearFilters", "clearFilters2"].forEach(function (id) {
    var btn = document.getElementById(id);
    if (btn) btn.addEventListener("click", resetFilters);
  });

  load();
})();
