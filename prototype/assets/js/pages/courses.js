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
      return /^(https?:)?\//.test(course.coverUrl)
        ? course.coverUrl
        : window.TE_AUTH.API_BASE + "/" + course.coverUrl.replace(/^\//, "");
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
    var card = document.createElement("a");
    card.href = "course-learn.html?course=" + course.id;
    card.className = "course-card";
    card.dataset.subject = course.subject || "";
    card.dataset.type = course.category || "";
    card.dataset.title = course.title || "";
    card.innerHTML =
      '<div class="cover"><img src="' +
      escapeHtml(coverUrl(course)) +
      '" alt="' +
      escapeHtml(course.title) +
      '课程封面" /></div>' +
      '<div class="tags">' +
      '<span class="tag tag-blue">' +
      escapeHtml(course.subject || "未分类") +
      "</span>" +
      '<span class="tag tag-grey">' +
      escapeHtml(course.category || "课程") +
      "</span>" +
      (course.learningStatus === "in_progress"
        ? '<span class="tag tag-green">学习中</span>'
        : "") +
      "</div>" +
      "<h3>" +
      escapeHtml(course.title) +
      "</h3>" +
      "<p>" +
      escapeHtml(course.summary || "课程简介待补充。") +
      "</p>" +
      '<div style="display:flex;justify-content:space-between;gap:8px;' +
      'font-size:10px;color:#6d7f8c;margin-top:auto;padding-top:4px">' +
      "<span>" +
      course.lessonCount +
      " 课时</span>" +
      '<b style="color:#426278">' +
      progressLabel(course) +
      "</b></div>";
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

  function load() {
    window.TE_API.get("/api/courses", { limit: 100 })
      .then(function (data) {
        courses = data.items || [];
        render();
      })
      .catch(function (error) {
        grid.innerHTML =
          '<div class="panel empty" style="grid-column:1/-1">' +
          '<span class="material-symbols-outlined">cloud_off</span>' +
          "<p>课程加载失败</p><p>" +
          escapeHtml(error.message) +
          "</p></div>";
        grid.setAttribute("aria-busy", "false");
        if (countLabel) countLabel.textContent = "加载失败";
        window.TE_API.toastError(error, "课程加载失败");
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
    });
  }

  var clearBtn = document.getElementById("clearFilters");
  if (clearBtn) {
    clearBtn.addEventListener("click", function () {
      filters = { subject: "all", type: "all" };
      keyword = "";
      if (searchInput) searchInput.value = "";
      chips.forEach(function (chip) {
        setChipState(chip, chip.dataset.value === "all");
      });
      render();
    });
  }

  load();
})();
