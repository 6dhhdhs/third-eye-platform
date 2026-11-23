/* =========================================================
 * 课堂观察工作台（服务器版）
 * 数据：GET /api/observation-tasks/:id
 *       POST /api/observation-tasks/:id/annotations
 *       PUT  /api/observation-tasks/:id/review
 *       POST /api/observation-tasks/:id/review/submit
 *
 * 播放器使用本地演示视频：时间戳直接取 video.currentTime，
 * 新标注使用当前播放位置作为时间戳。
 * ========================================================= */
(function initClassroomWorkbench() {
  "use strict";

  var task = null;
  var annotations = [];
  var currentSecond = 0;
  var playing = false;
  var savingAnnotation = false;

  var playBtn = document.getElementById("play-video-btn");
  var playIcon = playBtn
    ? playBtn.querySelector(".material-symbols-outlined")
    : null;
  var stageVideo = document.getElementById("stageVideo");
  var clockLabel = document.getElementById("videoClock");
  var track = document.getElementById("videoTrack");
  var timeTag = document.getElementById("event-time-tag");
  var container = document.getElementById("evidence-container");
  var myCount = document.getElementById("my-count");
  var citeChips = document.getElementById("citeChips");
  var statusTag = document.getElementById("reviewStatusTag");
  var draftBtn = document.getElementById("save-draft-btn");
  var factInput = document.getElementById("critique-fact");
  var analysisInput = document.getElementById("critique-analysis");
  var suggestionInput = document.getElementById("critique-suggestion");
  var submitCount = document.getElementById("submitCount");
  var submitSections = document.getElementById("submitSections");

  /* ---------------- 工具 ---------------- */

  function pad(n) {
    return String(n).padStart(2, "0");
  }

  function clock(seconds) {
    var total = Math.max(0, Math.round(Number(seconds) || 0));
    return Math.floor(total / 60) + ":" + pad(total % 60);
  }

  function activeEditor() {
    var node = document.activeElement;
    if (
      node === factInput ||
      node === analysisInput ||
      node === suggestionInput
    ) {
      return node;
    }
    return analysisInput || factInput;
  }

  function insertCitation(citation) {
    var target = activeEditor();
    if (!target) return;
    var pos =
      typeof target.selectionStart === "number"
        ? target.selectionStart
        : target.value.length;
    var pre = target.value.substring(0, pos);
    var post = target.value.substring(pos);
    target.value = pre + " " + citation + " " + post;
    target.focus();
    target.selectionStart = target.selectionEnd = pos + citation.length + 2;
  }

  /* ---------------- 视频播放 ---------------- */

  function playerDuration() {
    if (
      stageVideo &&
      isFinite(stageVideo.duration) &&
      stageVideo.duration > 0
    ) {
      return stageVideo.duration;
    }
    return task ? task.durationSeconds : 0;
  }

  function renderClock() {
    if (!task) return;
    var duration = playerDuration();
    if (clockLabel)
      clockLabel.textContent =
        clock(currentSecond) + " / " + clock(duration);
    if (track) {
      track.style.width =
        (duration ? Math.min(100, (currentSecond / duration) * 100) : 0) + "%";
    }
    if (timeTag) timeTag.textContent = clock(currentSecond);
  }

  function seekVideo(second) {
    if (!stageVideo) return;
    var target = Math.max(0, Number(second) || 0);
    if (isFinite(stageVideo.duration)) {
      target = Math.min(target, stageVideo.duration);
    }
    try {
      stageVideo.currentTime = target;
    } catch (error) {
      /* 元数据未就绪时忽略，loadedmetadata 后会重新定位 */
    }
    currentSecond = target;
    renderClock();
  }

  function applyHash() {
    if (!task) return;
    var match = /^#t=(\d+)$/.exec(window.location.hash);
    if (match) {
      seekVideo(Number(match[1]));
    }
  }

  window.addEventListener("hashchange", applyHash);

  function setPlaying(next) {
    playing = next;
    if (playIcon) playIcon.textContent = playing ? "pause" : "play_arrow";
    if (!stageVideo) return;
    if (playing) {
      var promise = stageVideo.play();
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
      stageVideo.pause();
    }
  }

  if (stageVideo) {
    stageVideo.addEventListener("timeupdate", function () {
      currentSecond = stageVideo.currentTime;
      renderClock();
    });
    stageVideo.addEventListener("loadedmetadata", function () {
      renderClock();
      applyHash();
    });
    stageVideo.addEventListener("ended", function () {
      currentSecond = stageVideo.duration || currentSecond;
      renderClock();
      setPlaying(false);
    });
  }

  if (playBtn) {
    playBtn.addEventListener("click", function () {
      if (!task) return;
      setPlaying(!playing);
      if (!playing) return;
      window.TE.toast(
        "开始播放",
        "时间戳会跟随视频推进，可直接在下方打点。",
        "info",
      );
    });
  }

  /* ---------------- 事件类型 ---------------- */

  var pills = Array.prototype.slice.call(
    document.querySelectorAll("#category-chips-group .cat-pill"),
  );
  var selectedCategory = "师生互动";
  var initialPill = pills.filter(function (pill) {
    return pill.classList.contains("is-on");
  })[0];
  if (initialPill) selectedCategory = initialPill.getAttribute("data-tag");

  pills.forEach(function (pill) {
    pill.addEventListener("click", function () {
      pills.forEach(function (other) {
        other.classList.remove("is-on");
        other.setAttribute("aria-pressed", "false");
      });
      pill.classList.add("is-on");
      pill.setAttribute("aria-pressed", "true");
      selectedCategory = pill.getAttribute("data-tag");
    });
  });

  /* ---------------- 字数统计 ---------------- */

  var descInput = document.getElementById("event-desc-input");
  var charCounter = document.getElementById("char-count");
  if (descInput && charCounter) {
    descInput.addEventListener("input", function () {
      charCounter.textContent = descInput.value.length;
    });
  }

  /* ---------------- 标注渲染 ---------------- */

  function jumpTo(second) {
    seekVideo(second);
    window.TE.toast(
      "已定位到 " + clock(second),
      "播放器已跳到该时间点，可直接在此处新增标注。",
      "info",
    );
  }

  function renderChips() {
    if (!citeChips) return;
    citeChips.innerHTML = "";
    if (annotations.length === 0) {
      citeChips.innerHTML =
        '<span class="muted">添加标注后可点击引用</span>';
      return;
    }
    annotations.forEach(function (annotation) {
      var button = document.createElement("button");
      button.type = "button";
      button.className = "cite tag tag-blue";
      button.textContent = "+ 引用 " + clock(annotation.videoSecond);
      button.addEventListener("click", function () {
        insertCitation(
          "[#" +
            clock(annotation.videoSecond) +
            " " +
            annotation.eventType +
            "]",
        );
        window.TE.toast(
          "已插入引用",
          "评课稿中已带上时间戳，可回跳核对。",
          "success",
        );
      });
      citeChips.appendChild(button);
    });
  }

  function buildEvidenceCard(annotation, isFresh) {
    var card = document.createElement("article");
    card.className = "evidence" + (isFresh ? " is-fresh" : "");

    var head = document.createElement("div");
    head.className = "evidence-head";
    var tags = document.createElement("div");
    tags.className = "tags";

    var stamp = document.createElement("button");
    stamp.type = "button";
    stamp.className = "stamp " + (isFresh ? "red" : "ghost") + " timestamp-chip";
    stamp.setAttribute("data-time", clock(annotation.videoSecond));
    stamp.innerHTML =
      '<span class="material-symbols-outlined">play_circle</span>' +
      clock(annotation.videoSecond);
    stamp.addEventListener("click", function () {
      jumpTo(annotation.videoSecond);
    });

    var cat = document.createElement("span");
    cat.className = "tag tag-blue";
    cat.textContent = annotation.eventType;
    tags.appendChild(stamp);
    tags.appendChild(cat);

    var status = document.createElement("span");
    status.className = "tag tag-grey";
    status.textContent = "已保存 #" + annotation.id;
    head.appendChild(tags);
    head.appendChild(status);

    var body = document.createElement("p");
    body.textContent = annotation.factText;

    var foot = document.createElement("div");
    foot.className = "evidence-foot";
    var hint = document.createElement("span");
    hint.textContent = annotation.interpretation
      ? "初步解释：" + annotation.interpretation
      : "未填写初步解释";
    var cite = document.createElement("button");
    cite.type = "button";
    cite.className = "cite";
    cite.textContent = "引用到评课稿";
    cite.addEventListener("click", function (event) {
      event.stopPropagation();
      insertCitation(
        "[#" +
          clock(annotation.videoSecond) +
          " " +
          annotation.eventType +
          "]",
      );
      window.TE.toast(
        "已插入引用",
        "评课稿中已带上时间戳，可回跳核对。",
        "success",
      );
    });
    foot.appendChild(hint);
    foot.appendChild(cite);

    card.appendChild(head);
    card.appendChild(body);
    card.appendChild(foot);
    return card;
  }

  function renderAnnotations(freshId) {
    if (!container) return;
    container.innerHTML = "";
    annotations.forEach(function (annotation) {
      container.appendChild(
        buildEvidenceCard(annotation, annotation.id === freshId),
      );
    });
    if (annotations.length === 0) {
      container.innerHTML =
        '<p class="muted" style="padding:8px 4px">还没有标注。' +
        "先在下方填写一条观察事实并保存。</p>";
    }
    if (myCount) myCount.textContent = String(annotations.length);
    if (submitCount) submitCount.textContent = String(annotations.length);
    refreshSubmitSummary();
    renderChips();
  }

  /* ---------------- 新增标注 ---------------- */

  var saveBtn = document.getElementById("save-event-btn");
  var clearBtn = document.getElementById("clear-input-btn");

  if (clearBtn && descInput) {
    clearBtn.addEventListener("click", function () {
      descInput.value = "";
      if (charCounter) charCounter.textContent = "0";
      descInput.focus();
    });
  }

  if (saveBtn && descInput) {
    saveBtn.addEventListener("click", function () {
      if (!task || savingAnnotation) return;
      var text = descInput.value.trim();
      if (text.length < 10) {
        window.TE.toast(
          "观察事实太短",
          "标注正文需要 10—300 个字符，写清师生具体语言与行为。",
          "error",
        );
        descInput.focus();
        return;
      }
      if (text.length > 300) {
        window.TE.toast("观察事实过长", "标注正文不能超过 300 个字符。", "error");
        descInput.focus();
        return;
      }

      savingAnnotation = true;
      saveBtn.disabled = true;
      window.TE_API.post(
        "/api/observation-tasks/" + task.id + "/annotations",
        {
          videoSecond: Math.max(0, Math.round(currentSecond)),
          eventType: selectedCategory,
          factText: text,
          interpretation: "",
        },
      )
        .then(function (data) {
          annotations.push(data.annotation);
          annotations.sort(function (a, b) {
            return a.videoSecond - b.videoSecond || a.id - b.id;
          });
          renderAnnotations(data.annotation.id);
          descInput.value = "";
          if (charCounter) charCounter.textContent = "0";
          window.TE.toast(
            "证据已入库",
            "标注 #" +
              data.annotation.id +
              " 已保存；可引用到评课稿或继续打点。",
            "success",
          );
        })
        .catch(function (error) {
          window.TE_API.toastError(error, "标注保存失败");
        })
        .then(function () {
          savingAnnotation = false;
          saveBtn.disabled = false;
        });
    });
  }

  /* ---------------- 草稿与提交 ---------------- */

  function currentSections() {
    return {
      factText: factInput ? factInput.value.trim() : "",
      analysisText: analysisInput ? analysisInput.value.trim() : "",
      suggestionText: suggestionInput ? suggestionInput.value.trim() : "",
      annotationIds: annotations.map(function (item) {
        return item.id;
      }),
    };
  }

  function refreshSubmitSummary() {
    if (!submitSections) return;
    var filled = [factInput, analysisInput, suggestionInput].filter(
      function (input) {
        return input && input.value.trim().length >= 20;
      },
    ).length;
    submitSections.textContent =
      filled === 0 ? "待填写" : "已填写 " + filled + " / 3 节";
  }

  [factInput, analysisInput, suggestionInput].forEach(function (input) {
    if (!input) return;
    input.addEventListener("input", refreshSubmitSummary);
  });

  function setStatus(text, className) {
    if (!statusTag) return;
    statusTag.className = "tag " + (className || "tag-grey");
    statusTag.textContent = text;
  }

  if (draftBtn) {
    draftBtn.addEventListener("click", function () {
      if (!task) return;
      var original = draftBtn.innerHTML;
      draftBtn.disabled = true;
      window.TE_API.put("/api/observation-tasks/" + task.id + "/review", currentSections())
        .then(function (data) {
          draftBtn.innerHTML = "已保存草稿 ✓";
          setStatus(
            data.review.status === "submitted" ? "已提交" : "草稿已保存",
            data.review.status === "submitted" ? "tag-green" : "tag-sand",
          );
          window.TE.toast(
            "草稿已保存到服务器",
            "标注与三段评课正文已保存，刷新后可继续编辑。",
            "success",
          );
          window.setTimeout(function () {
            draftBtn.innerHTML = original;
            draftBtn.disabled = false;
          }, 1600);
        })
        .catch(function (error) {
          draftBtn.disabled = false;
          window.TE_API.toastError(error, "草稿保存失败");
        });
    });
  }

  function submitReview() {
    if (!task) return;
    var payload = currentSections();
    var missing = [];
    if (payload.factText.length < 20) missing.push("观察事实");
    if (payload.analysisText.length < 20) missing.push("教育学解释");
    if (payload.suggestionText.length < 20) missing.push("改进建议");
    if (missing.length > 0) {
      window.TE.toast(
        "评课正文不完整",
        missing.join("、") + " 至少各写 20 个字符。",
        "error",
      );
      return;
    }
    if (payload.annotationIds.length === 0) {
      window.TE.toast(
        "缺少证据",
        "请先保存至少一条观察标注，提交时会作为可回跳证据。",
        "error",
      );
      return;
    }

    window.TE.confirm({
      title: "提交评课报告？",
      message:
        "提交后系统按规则生成三维课堂观察报告（注意 / 推理 / 表述），可重复提交覆盖上一次报告。",
      confirmText: "提交报告",
    }).then(function (ok) {
      if (!ok) return;
      window.TE.toast("正在提交…", "服务端正在计算三维得分。", "info");
      window.TE_API.post(
        "/api/observation-tasks/" + task.id + "/review/submit",
        payload,
      )
        .then(function () {
          window.location.href = "observe-report.html?id=" + task.id;
        })
        .catch(function (error) {
          window.TE_API.toastError(error, "提交评课失败");
        });
    });
  }

  document.querySelectorAll("[data-submit-report]").forEach(function (button) {
    button.addEventListener("click", submitReview);
  });

  /* ---------------- 专家对照显隐 ---------------- */

  var toggleExpertBtn = document.getElementById("toggle-expert-btn");
  var expertCard = document.getElementById("expert-benchmark-card");
  var expertToggleText = document.getElementById("expert-toggle-text");
  var expertActive = true;

  if (toggleExpertBtn && expertCard) {
    toggleExpertBtn.addEventListener("click", function () {
      expertActive = !expertActive;
      expertCard.hidden = !expertActive;
      if (expertToggleText) {
        expertToggleText.textContent = expertActive
          ? "专家参考对照 (已开启)"
          : "专家参考对照 (已隐藏)";
      }
      toggleExpertBtn.setAttribute("aria-pressed", String(expertActive));
    });
  }

  /* ---------------- 我的标注 / 专家参考 ---------------- */

  var tabMyBtn = document.getElementById("tab-my-btn");
  var tabExpertBtn = document.getElementById("tab-expert-btn");
  var expertList = document.getElementById("expert-list");

  function setTab(isMine) {
    [tabMyBtn, tabExpertBtn].forEach(function (button) {
      var on = button === (isMine ? tabMyBtn : tabExpertBtn);
      button.classList.toggle("is-on", on);
      button.setAttribute("aria-selected", String(on));
    });
    if (container) container.hidden = !isMine;
    if (expertList) expertList.hidden = isMine;
  }
  if (tabMyBtn && tabExpertBtn) {
    tabMyBtn.addEventListener("click", function () {
      setTab(true);
    });
    tabExpertBtn.addEventListener("click", function () {
      setTab(false);
    });
  }

  /* ---------------- 加载 ---------------- */

  function renderHeader() {
    document.getElementById("taskTitle").textContent = task.title;
    if (stageVideo) {
      stageVideo.setAttribute(
        "aria-label",
        task.title + " · 模拟课堂演示视频",
      );
    }
    var stagePill = document.getElementById("stageSourcePill");
    if (stagePill) {
      stagePill.textContent = "演示视频 · 可播放";
    }
    document.getElementById("taskSubject").textContent =
      task.subject + " · " + task.lessonTitle;
    document.getElementById("taskDuration").textContent =
      stageVideo && isFinite(stageVideo.duration) && stageVideo.duration > 0
        ? "演示片 " + clock(stageVideo.duration)
        : Math.round(task.durationSeconds / 60) + " 分钟";
    document.getElementById("taskSource").textContent = "演示片段";
    if (task.instructions) {
      document.getElementById("taskInstructions").textContent =
        task.instructions;
    }
    document.getElementById("annotateHint").textContent =
      "时间戳自动取当前播放位置；请写可观察到的行为，不写主观评价。";
    document.title = task.title + " · 观察工作台 · 第三只眼";
  }

  function fillReview(review) {
    if (!review) return;
    if (factInput) factInput.value = review.factText || "";
    if (analysisInput) analysisInput.value = review.analysisText || "";
    if (suggestionInput) suggestionInput.value = review.suggestionText || "";
    setStatus(
      review.status === "submitted" ? "已提交" : "草稿已保存",
      review.status === "submitted" ? "tag-green" : "tag-sand",
    );
  }

  function loadTask(taskId) {
    window.TE_API.get("/api/observation-tasks/" + taskId)
      .then(function (data) {
        task = data.task;
        annotations = data.annotations || [];
        renderHeader();
        applyHash();
        renderClock();
        renderAnnotations();
        fillReview(data.review);
      })
      .catch(function (error) {
        window.TE_API.toastError(error, "观察任务加载失败");
        document.getElementById("taskTitle").textContent = "观察任务加载失败";
      });
  }

  function boot() {
    var wanted = Number(window.TE.param("id"));
    if (wanted) {
      loadTask(wanted);
      return;
    }
    window.TE_API.get("/api/observation-tasks")
      .then(function (data) {
        var first = (data.items || [])[0];
        if (!first) throw new Error("暂无已发布的观察任务。");
        loadTask(first.id);
      })
      .catch(function (error) {
        window.TE_API.toastError(error, "观察任务加载失败");
      });
  }

  boot();
})();
