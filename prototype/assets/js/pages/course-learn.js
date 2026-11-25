/* =========================================================
 * 课程学习页 · 章节切换、模拟播放与进度上报
 * 数据：GET /api/courses/:id、POST /api/lessons/:id/progress、
 *       POST /api/lessons/:id/complete
 *
 * 播放器使用本地演示视频并循环播放：点击播放后每 10 秒向服务器
 * 上报一次真实观看时长，用于演示打卡资格链路。
 * ========================================================= */
(function initCourseLearn() {
  "use strict";

  var playBtn = document.getElementById("playBtn");
  var playIcon = playBtn
    ? playBtn.querySelector(".material-symbols-outlined")
    : null;
  var video = document.getElementById("courseVideo");
  var videoProgress = document.getElementById("videoProgress");
  var progressTrack = document.getElementById("courseProgressTrack");
  var replayBtn = document.getElementById("courseReplayBtn");
  var forwardBtn = document.getElementById("courseForwardBtn");
  var videoTime = document.getElementById("videoTime");
  var lessonProgress = document.getElementById("lessonProgress");
  var lessonProgressText = document.getElementById("lessonProgressText");
  var progressHint = document.getElementById("progressHint");
  var chapterList = document.getElementById("chapterList");
  var completeBtn = document.getElementById("completeLesson");

  var course = null;
  var lessons = [];
  var current = null;
  var playing = false;
  var timer = null;
  var position = 0;
  var watched = 0;
  var saving = false;

  function pad(n) {
    return String(n).padStart(2, "0");
  }

  function clock(seconds) {
    var total = Math.max(0, Math.round(Number(seconds) || 0));
    return Math.floor(total / 60) + ":" + pad(total % 60);
  }

  function playerDuration() {
    if (video && isFinite(video.duration) && video.duration > 0) {
      return video.duration;
    }
    return current ? current.durationSeconds : 0;
  }

  function clientEventId() {
    if (window.crypto && window.crypto.randomUUID) {
      return window.crypto.randomUUID();
    }
    return (
      "evt-" +
      Date.now().toString(36) +
      "-" +
      Math.random().toString(36).slice(2, 12)
    );
  }

  function percentOf(lesson) {
    if (!lesson) return 0;
    if (lesson.progress.status === "completed") return 100;
    if (!lesson.durationSeconds) return 0;
    return Math.min(
      100,
      Math.round((lesson.progress.watchedSeconds / lesson.durationSeconds) * 100),
    );
  }

  /* ---------------- 渲染 ---------------- */

  function renderHeader() {
    if (!course || !current) return;
    document.getElementById("lessonCrumb").textContent = current.title;
    document.getElementById("courseSubject").textContent = course.subject;
    document.getElementById("courseCategory").textContent =
      course.category || "课程";
    document.getElementById("lessonTag").textContent =
      "第 " + current.sortOrder + " 节";
    document.getElementById("lessonTitle").textContent = current.title;
    document.getElementById("courseMeta").textContent =
      course.title +
      " · 共 " +
      lessons.length +
      " 节 · 学习进度自动同步到账号";
    var shownDuration = playerDuration();
    document.getElementById("videoDurationPill").textContent =
      "微课 · " + clock(shownDuration);
    document.getElementById("guideDuration").textContent =
      "约 " + Math.max(1, Math.round(current.durationSeconds / 60)) + " 分钟";
    if (playBtn) playBtn.setAttribute("aria-label", "播放 " + current.title);
    if (playLabel) playLabel.textContent = "播放本节微课 · " + clock(shownDuration);
  }

  var playLabel = document.getElementById("playLabel");

  function renderChapters() {
    if (!chapterList) return;
    chapterList.innerHTML = "";
    var completed = 0;

    lessons.forEach(function (lesson) {
      if (lesson.progress.status === "completed") completed += 1;
      var li = document.createElement("li");
      var button = document.createElement("button");
      button.type = "button";
      button.className = "chapter-btn" + (lesson.id === current.id ? " is-on" : "");
      button.dataset.chapter = lesson.title;
      if (lesson.id === current.id) button.setAttribute("aria-current", "true");

      var icon = document.createElement("span");
      icon.className = "material-symbols-outlined";
      icon.setAttribute("data-icon", "");
      icon.textContent =
        lesson.progress.status === "completed"
          ? "check_circle"
          : lesson.id === current.id
            ? "play_circle"
            : "radio_button_unchecked";

      var label = document.createElement("span");
      label.className = "chapter-label";
      label.textContent = lesson.title;

      button.appendChild(icon);
      button.appendChild(label);
      button.addEventListener("click", function () {
        if (lesson.id === current.id) return;
        switchLesson(lesson.id);
      });
      li.appendChild(button);
      chapterList.appendChild(li);
    });

    document.getElementById("chapters-title").textContent =
      course.title.length > 14 ? course.title.slice(0, 14) + "…" : course.title;
    document.getElementById("chaptersMeta").textContent =
      completed + " / " + lessons.length + " 节完成";
  }

  function renderProgress() {
    if (!current) return;
    var percent = percentOf(current);
    if (lessonProgress) lessonProgress.style.width = percent + "%";
    if (lessonProgressText) lessonProgressText.textContent = percent + "%";
    renderPlayer();
    if (completeBtn) {
      var done = current.progress.status === "completed";
      completeBtn.disabled = done;
      completeBtn.textContent = done ? "本节已完成 ✓" : "完成本节学习";
    }
    if (progressHint) {
      progressHint.textContent =
        "服务器累计有效观看 " +
        clock(current.progress.watchedSeconds) +
        " · 今日满 5 分钟可获得打卡资格";
    }
    // 本地累计值跟随服务器返回值
    watched = current.progress.watchedSeconds;
  }

  function renderPlayer() {
    var total = playerDuration();
    if (videoProgress) {
      var videoPercent = total
        ? Math.min(100, Math.round((position / total) * 100))
        : 0;
      videoProgress.style.width = videoPercent + "%";
    }
    if (videoTime) {
      videoTime.textContent = clock(position) + " / " + clock(total);
    }
  }

  function seekPlayer(second) {
    var target = Math.max(0, Number(second) || 0);
    if (video && isFinite(video.duration) && video.duration > 0) {
      target = Math.min(target, Math.max(0, video.duration - 0.5));
    }
    position = target;
    if (video) {
      try {
        video.currentTime = target;
      } catch (error) {
        /* 元数据未就绪时忽略，loadedmetadata 后会重新定位 */
      }
    }
    renderPlayer();
  }

  function setPlaying(next) {
    playing = next;
    if (playIcon) playIcon.textContent = playing ? "pause" : "play_arrow";
    if (playLabel) {
      playLabel.textContent = playing ? "正在播放 · 点击暂停" : "继续播放本节微课";
    }
    if (!playing && timer) {
      window.clearInterval(timer);
      timer = null;
    }
    if (!video) return;
    if (playing) {
      var promise = video.play();
      if (promise && typeof promise.catch === "function") {
        promise.catch(function () {
          setPlaying(false);
          window.TE.toast(
            "无法播放",
            "请再次点击播放，或确认视频文件可访问。",
            "error",
          );
        });
      }
    } else {
      video.pause();
    }
    if (playBtn) {
      playBtn.style.opacity = playing ? "0" : "1";
      playBtn.style.pointerEvents = "auto";
      playBtn.style.transition = "opacity .25s ease";
    }
  }

  /* ---------------- 切换章节 ---------------- */

  function switchLesson(lessonId) {
    setPlaying(false);
    var lesson = lessons.filter(function (item) {
      return item.id === Number(lessonId);
    })[0];
    if (!lesson) return;
    current = lesson;
    renderHeader();
    renderChapters();
    seekPlayer(lesson.progress.lastPositionSeconds || 0);
    renderProgress();
  }

  /* ---------------- 进度上报 ---------------- */

  function reportTick() {
    if (!current || saving) return;
    var remaining = current.durationSeconds - current.progress.watchedSeconds;
    if (remaining <= 0) {
      setPlaying(false);
      return;
    }
    var chunk = Math.min(10, remaining);
    var nextPosition = Math.min(
      current.durationSeconds,
      Math.max(0, Math.round(video ? video.currentTime : position)),
    );
    saving = true;

    window.TE_API.post("/api/lessons/" + current.id + "/progress", {
      position: nextPosition,
      watchedSeconds: chunk,
      clientEventId: clientEventId(),
    })
      .then(function (data) {
        current.progress = {
          watchedSeconds: data.progress.watchedSeconds,
          lastPositionSeconds: data.progress.lastPositionSeconds,
          status: data.progress.status,
        };
        renderProgress();
      })
      .catch(function (error) {
        setPlaying(false);
        window.TE_API.toastError(error, "学习进度上报失败");
      })
      .then(function () {
        saving = false;
      });
  }

  if (video) {
    video.addEventListener("timeupdate", function () {
      position = video.currentTime;
      renderPlayer();
    });
    video.addEventListener("loadedmetadata", function () {
      renderHeader();
      if (current) {
        seekPlayer(current.progress.lastPositionSeconds || 0);
        renderProgress();
      }
    });
    video.addEventListener("ended", function () {
      setPlaying(false);
    });
  }

  if (replayBtn) {
    replayBtn.addEventListener("click", function (event) {
      event.stopPropagation();
      seekPlayer(Math.max(0, position - 10));
    });
  }
  if (forwardBtn) {
    forwardBtn.addEventListener("click", function (event) {
      event.stopPropagation();
      seekPlayer(Math.min(playerDuration(), position + 10));
    });
  }
  if (progressTrack) {
    progressTrack.addEventListener("click", function (event) {
      event.stopPropagation();
      var rect = progressTrack.getBoundingClientRect();
      var total = playerDuration();
      if (!rect.width || !total) return;
      var ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
      seekPlayer(ratio * total);
    });
  }

  if (playBtn) {
    playBtn.addEventListener("click", function () {
      if (!current) return;
      var completed = current.progress.status === "completed";
      if (!playing && completed && position >= playerDuration() - 0.5) {
        seekPlayer(0);
      }
      setPlaying(!playing);
      if (playing) {
        window.TE.toast(
          "开始播放",
          "每连续播放满 10 秒自动上报有效观看时长（拖拽进度条不计入）。",
          "info",
        );
        timer = window.setInterval(reportTick, 10000);
      }
    });
  }

  /* ---------------- 完成本节 ---------------- */

  if (completeBtn) {
    completeBtn.addEventListener("click", function () {
      if (!current) return;
      completeBtn.disabled = true;
      completeBtn.textContent = "正在保存…";
      window.TE_API.post("/api/lessons/" + current.id + "/complete", {
        position: current.durationSeconds,
        clientEventId: clientEventId(),
      })
        .then(function () {
          current.progress.status = "completed";
          position = current.durationSeconds;
          setPlaying(false);
          renderProgress();
          renderChapters();
          window.TE.toast(
            "本节学习完成",
            "完成记录已写入服务器；今日观看满 5 分钟即可在首页打卡。",
            "success",
          );
        })
        .catch(function (error) {
          window.TE_API.toastError(error, "完成学习失败");
          renderProgress();
        });
    });
  }

  /* ---------------- 加载 ---------------- */

  function pickLesson() {
    var wanted = Number(window.TE.param("lesson"));
    if (wanted) {
      var hit = lessons.filter(function (item) {
        return item.id === wanted;
      })[0];
      if (hit) return hit;
    }
    var inProgress = lessons.filter(function (item) {
      return item.progress.status === "in_progress";
    })[0];
    return inProgress || lessons[0];
  }

  function loadCourse(courseId) {
    return window.TE_API.get("/api/courses/" + courseId).then(function (data) {
      course = data.course;
      lessons = course.lessons || [];
      if (!lessons.length) throw new Error("该课程还没有发布章节。");
      current = pickLesson();
      renderHeader();
      renderChapters();
      seekPlayer(current.progress.lastPositionSeconds || 0);
      renderProgress();
    });
  }

  function boot() {
    var courseId = Number(window.TE.param("course"));
    if (courseId) {
      loadCourse(courseId).catch(function (error) {
        window.TE_API.toastError(error, "课程加载失败");
      });
      return;
    }
    // 没带课程参数时：优先首页「继续学习」，否则取列表第一门课
    window.TE_API.get("/api/home")
      .then(function (home) {
        if (home.continueLearning) {
          return loadCourse(home.continueLearning.courseId).then(function () {
            switchLesson(home.continueLearning.lessonId);
          });
        }
        return window.TE_API.get("/api/courses", { limit: 1 }).then(function (data) {
          var first = (data.items || [])[0];
          if (!first) throw new Error("暂无已发布课程。");
          return loadCourse(first.id);
        });
      })
      .catch(function (error) {
        window.TE_API.toastError(error, "课程加载失败");
      });
  }

  boot();
})();
