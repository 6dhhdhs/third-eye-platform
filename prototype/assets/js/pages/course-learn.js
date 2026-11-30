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
  var playerBox = document.getElementById("coursePlayerBox");
  var videoProgress = document.getElementById("videoProgress");
  var progressTrack = document.getElementById("courseProgressTrack");
  var replayBtn = document.getElementById("courseReplayBtn");
  var forwardBtn = document.getElementById("courseForwardBtn");
  var rateBtn = document.getElementById("courseRateBtn");
  var muteBtn = document.getElementById("courseMuteBtn");
  var fullscreenBtn = document.getElementById("courseFullscreenBtn");
  var sourceLabel = document.getElementById("videoSourceLabel");
  var videoTime = document.getElementById("videoTime");
  var lessonProgress = document.getElementById("lessonProgress");
  var lessonProgressText = document.getElementById("lessonProgressText");
  var progressHint = document.getElementById("progressHint");
  var chapterList = document.getElementById("chapterList");
  var completeBtn = document.getElementById("completeLesson");
  var RATES = [1, 1.25, 1.5, 0.75];
  var rateIndex = 0;

  function resolveVideoUrl(rawUrl) {
    if (!rawUrl) return "../assets/video/demo-classroom-720p.mp4";
    if (window.TE_AUTH && window.TE_AUTH.resolveAssetUrl) {
      return window.TE_AUTH.resolveAssetUrl(rawUrl);
    }
    return rawUrl;
  }

  function inferPosterUrl(rawUrl) {
    if (!rawUrl) return "../assets/video/demo-poster.jpg";
    var match = /^\/uploads\/videos\/([^/]+)\.(mp4|webm)$/i.exec(rawUrl);
    if (match) {
      return resolveVideoUrl("/uploads/videos/posters/" + match[1] + ".jpg");
    }
    return "../assets/video/demo-poster.jpg";
  }

  function loadLessonMedia(lesson) {
    if (!video || !lesson) return;
    var resolved = resolveVideoUrl(lesson.videoUrl);
    if (video.getAttribute("data-src") !== resolved) {
      video.setAttribute("data-src", resolved);
      video.poster = inferPosterUrl(lesson.videoUrl);
      video.src = resolved;
      video.load();
    }
    video.setAttribute("aria-label", lesson.title + " · 课程教学视频");
    if (sourceLabel) {
      sourceLabel.textContent = lesson.videoUrl ? "真实教学视频" : "默认演示视频";
    }
  }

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

  /* ---------------- 互动随堂自测（按章节动态出题与即时判分） ---------------- */
  var QUIZ_BANK = [
    {
      q: "1. 在「实证课堂观察」的立场下，观察笔记最应该优先记录哪类信息？",
      options: [
        "这节课气氛非常活跃，老师讲得很精彩",
        "02:15 教师提出开放式追问后留白 4 秒，后排 3 名学生举手补充证据",
        "学生整体表现不错，达到了预期效果",
      ],
      answer: 1,
      explain: "实证观察强调「先记可核验的课堂事实（含时间点与行为），再做教学归因」，避免空泛的主观评价。",
    },
    {
      q: "2. 主动学习法（Active Learning）与翻转课堂最核心的课堂时间重构原则是？",
      options: [
        "把全部课堂时间用来播放长视频减少师生互动",
        "将基础概念讲授适度前置，把课堂面对面时间留给深度追问、同伴讨论与个别化指导",
        "取消教师引导，完全让学生自由讨论",
      ],
      answer: 1,
      explain: "翻转与主动学习的本质是提升课堂高阶思维密度，教师角色从单向灌输者转为脚手架搭建者与诊断者。",
    },
    {
      q: "3. 使用 FIAS 或时间戳标注分析师生言语互动时，为什么建议配合「候答时间」一起记录？",
      options: [
        "便于统计视频总长度",
        "充足的候答时间（3–5 秒）能显著提高学生回答的完整性与思维深度，是重要教学证据",
        "仅为了满足字数要求",
      ],
      answer: 1,
      explain: "大量课堂研究（Rowe 等）证实，教师将候答时间延长至 3 秒以上，学生高阶推理与主动追问比例会明显上升。",
    },
  ];

  function renderQuiz() {
    var host = document.getElementById("quizQuestions");
    var badge = document.getElementById("quizScoreBadge");
    var fb = document.getElementById("quizFeedback");
    var submitBtn = document.getElementById("submitQuizBtn");
    if (!host || !submitBtn) return;

    if (badge) {
      badge.textContent = "未作答";
      badge.className = "rounded-full bg-surface-container px-2.5 py-0.5 text-[11px] font-medium text-on-surface-variant";
    }
    if (fb) fb.textContent = "选完 3 题后点击提交，即可查看解析与掌握度。";

    host.innerHTML = QUIZ_BANK.map(function (item, idx) {
      return (
        '<div class="rounded-lg border border-outline-variant/60 bg-white p-3.5" data-quiz-idx="' + idx + '">' +
        '<p class="text-[13px] font-semibold text-primary">' + item.q + "</p>" +
        '<div class="mt-2 space-y-1.5">' +
        item.options
          .map(function (opt, oidx) {
            return (
              '<label class="flex cursor-pointer items-start gap-2 rounded-lg px-2 py-1.5 text-[12px] text-on-surface-variant transition-colors hover:bg-surface-container-low">' +
              '<input type="radio" name="te_quiz_' + idx + '" value="' + oidx + '" class="mt-0.5 accent-primary" />' +
              "<span>" + opt + "</span></label>"
            );
          })
          .join("") +
        '</div><p class="quiz-exp mt-2 rounded-md bg-surface-container-low px-2.5 py-1.5 text-[11px] text-on-surface-variant" hidden></p></div>'
      );
    }).join("");

    submitBtn.onclick = function () {
      var correct = 0;
      var answered = 0;
      QUIZ_BANK.forEach(function (item, idx) {
        var checked = host.querySelector('input[name="te_quiz_' + idx + '"]:checked');
        var card = host.querySelector('[data-quiz-idx="' + idx + '"]');
        var exp = card && card.querySelector(".quiz-exp");
        if (checked) answered += 1;
        var ok = checked && Number(checked.value) === item.answer;
        if (ok) correct += 1;
        if (exp) {
          exp.hidden = false;
          exp.textContent = (ok ? "✓ 回答正确：" : "✕ 建议再思考：") + item.explain;
          exp.className =
            "quiz-exp mt-2 rounded-md px-2.5 py-1.5 text-[11px] " +
            (ok ? "bg-tertiary-fixed/50 text-tertiary" : "bg-error-container/50 text-error");
        }
      });
      if (answered < QUIZ_BANK.length) {
        window.TE.toast("还有未作答题目", "请完成全部 3 道自测题后再提交。", "info");
        return;
      }
      var score = Math.round((correct / QUIZ_BANK.length) * 100);
      if (badge) {
        badge.textContent = correct + " / " + QUIZ_BANK.length + " 题正确 · " + score + " 分";
        badge.className =
          "rounded-full px-2.5 py-0.5 text-[11px] font-semibold " +
          (correct === QUIZ_BANK.length ? "bg-tertiary-fixed text-tertiary" : "bg-accent/15 text-accent");
        if (window.TE_FLUID && window.TE_FLUID.playAnimate) {
          window.TE_FLUID.playAnimate(badge, correct === QUIZ_BANK.length ? "tada" : "bounceIn");
        }
      }
      if (fb) {
        fb.textContent =
          correct === QUIZ_BANK.length
            ? "全部答对！你已掌握本节核心观察概念，可以点击右上角「完成本节学习」。"
            : "已判分，请结合上方解析复盘错题后继续学习。";
      }
      window.TE.toast("随堂自测完成", "得分 " + score + " 分（答对 " + correct + "/" + QUIZ_BANK.length + " 题）。", correct >= 2 ? "success" : "info");
    };
  }

  /* ---------------- 切换章节 ---------------- */

  function switchLesson(lessonId) {
    setPlaying(false);
    var lesson = lessons.filter(function (item) {
      return item.id === Number(lessonId);
    })[0];
    if (!lesson) return;
    current = lesson;
    loadLessonMedia(current);
    renderHeader();
    renderChapters();
    renderQuiz();
    if (playerBox && window.TE_FLUID && window.TE_FLUID.playAnimate) {
      window.TE_FLUID.playAnimate(playerBox, "fadeIn");
    }
    seekPlayer(lesson.progress.lastPositionSeconds || 0);
    renderProgress();
  }

  /* ---------------- 进度上报 ---------------- */

  function reportTick() {
    if (!current || !current.id || saving) return;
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
  if (rateBtn && video) {
    rateBtn.addEventListener("click", function (event) {
      event.stopPropagation();
      rateIndex = (rateIndex + 1) % RATES.length;
      video.playbackRate = RATES[rateIndex];
      rateBtn.textContent = RATES[rateIndex].toFixed(RATES[rateIndex] === 1 ? 1 : 2).replace(/0$/, "") + "x";
    });
  }
  if (muteBtn && video) {
    muteBtn.addEventListener("click", function (event) {
      event.stopPropagation();
      video.muted = !video.muted;
      var icon = muteBtn.querySelector(".material-symbols-outlined");
      if (icon) icon.textContent = video.muted ? "volume_off" : "volume_up";
    });
  }
  if (fullscreenBtn && playerBox) {
    fullscreenBtn.addEventListener("click", function (event) {
      event.stopPropagation();
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(function () {});
      } else if (playerBox.requestFullscreen) {
        playerBox.requestFullscreen().catch(function () {});
      } else if (video && video.requestFullscreen) {
        video.requestFullscreen().catch(function () {});
      }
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
      loadLessonMedia(current);
      renderHeader();
      renderChapters();
      renderQuiz();
      seekPlayer(current.progress.lastPositionSeconds || 0);
      renderProgress();
    });
  }

  function loadStandaloneVideo(videoId) {
    return window.TE_API.get("/api/videos/" + videoId).then(function (data) {
      var v = data.video;
      course = {
        id: 0,
        title: "精选教学视频课例",
        subject: v.subject || "教育通识",
        category: v.category || "教学视频",
      };
      current = {
        id: 0,
        title: v.title,
        sortOrder: 1,
        durationSeconds: Number(v.durationSeconds || 0),
        videoUrl: v.videoUrl,
        progress: { watchedSeconds: 0, lastPositionSeconds: 0, status: "in_progress" },
      };
      lessons = [current];
      loadLessonMedia(current);
      renderHeader();
      renderChapters();
      renderProgress();
      if (completeBtn) completeBtn.hidden = true;
      if (progressHint) {
        progressHint.textContent = v.description || "正在播放精选教学视频素材，可随时切回体系课程继续学习。";
      }
      window.TE_API.post("/api/videos/" + v.id + "/watch", {}).catch(function () {});
    });
  }

  function boot() {
    var videoId = Number(window.TE.param("video"));
    if (videoId) {
      loadStandaloneVideo(videoId).catch(function (error) {
        window.TE_API.toastError(error, "视频加载失败");
      });
      return;
    }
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
