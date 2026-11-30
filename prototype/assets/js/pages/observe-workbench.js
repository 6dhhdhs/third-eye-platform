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
  var citedIds = [];
  var editingAnnotationId = null;
  var currentSecond = 0;
  var playing = false;
  var savingAnnotation = false;

  var playBtn = document.getElementById("play-video-btn");
  var playIcon = playBtn
    ? playBtn.querySelector(".material-symbols-outlined")
    : null;
  var stageReplayBtn = document.getElementById("stageReplayBtn");
  var stagePlayToggleBtn = document.getElementById("stagePlayToggleBtn");
  var stagePlayToggleIcon = document.getElementById("stagePlayToggleIcon");
  var stageTrackBar = document.getElementById("stageTrackBar");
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
  var interpInput = document.getElementById("event-interp-input");
  var cancelEditBtn = document.getElementById("cancel-edit-btn");
  var saveEventLabel = document.getElementById("save-event-label");
  var editModeHint = document.getElementById("edit-mode-hint");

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
    if (stagePlayToggleIcon) {
      stagePlayToggleIcon.textContent = playing ? "pause_circle" : "play_circle";
    }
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

  function togglePlayback() {
    if (!task) return;
    setPlaying(!playing);
    if (!playing) return;
    window.TE.toast(
      "开始播放",
      "时间戳会跟随视频推进，可直接在下方打点。",
      "info",
    );
  }

  if (playBtn) {
    playBtn.addEventListener("click", togglePlayback);
  }
  if (stagePlayToggleBtn) {
    stagePlayToggleBtn.addEventListener("click", togglePlayback);
  }
  if (stageReplayBtn) {
    stageReplayBtn.addEventListener("click", function () {
      seekVideo(Math.max(0, currentSecond - 10));
    });
  }
  if (stageTrackBar) {
    stageTrackBar.addEventListener("click", function (event) {
      var rect = stageTrackBar.getBoundingClientRect();
      var duration = playerDuration();
      if (!rect.width || !duration) return;
      var ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
      seekVideo(ratio * duration);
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

  function isCited(id) {
    return citedIds.indexOf(Number(id)) !== -1;
  }

  function addCited(id) {
    var num = Number(id);
    if (citedIds.indexOf(num) === -1) {
      citedIds.push(num);
    }
  }

  function toggleCited(id) {
    var num = Number(id);
    var idx = citedIds.indexOf(num);
    if (idx === -1) citedIds.push(num);
    else citedIds.splice(idx, 1);
    renderAnnotations();
  }

  function pruneCited() {
    var valid = {};
    annotations.forEach(function (a) {
      valid[Number(a.id)] = true;
    });
    citedIds = citedIds.filter(function (id) {
      return Boolean(valid[id]);
    });
  }

  function selectCategory(tag) {
    selectedCategory = tag;
    pills.forEach(function (other) {
      var on = other.getAttribute("data-tag") === tag;
      other.classList.toggle("is-on", on);
      other.setAttribute("aria-pressed", String(on));
    });
  }

  function startEditAnnotation(annotation) {
    editingAnnotationId = annotation.id;
    selectCategory(annotation.eventType);
    seekVideo(annotation.videoSecond);
    if (descInput) {
      descInput.value = annotation.factText || "";
      if (charCounter) charCounter.textContent = String(descInput.value.length);
      descInput.focus();
      descInput.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    if (interpInput) interpInput.value = annotation.interpretation || "";
    if (cancelEditBtn) cancelEditBtn.hidden = false;
    if (saveEventLabel) saveEventLabel.textContent = "保存标注修改 #" + annotation.id;
    if (editModeHint) {
      editModeHint.textContent =
        "正在编辑标注 #" + annotation.id + "（时间点 " + clock(annotation.videoSecond) + "），修改后点击保存。";
    }
  }

  function resetAnnotationForm() {
    editingAnnotationId = null;
    if (descInput) descInput.value = "";
    if (interpInput) interpInput.value = "";
    if (charCounter) charCounter.textContent = "0";
    if (cancelEditBtn) cancelEditBtn.hidden = true;
    if (saveEventLabel) saveEventLabel.textContent = "保存至事件证据列表";
    if (editModeHint) {
      editModeHint.textContent = "保存后可引用到评课稿，也可随时编辑或删除重写。";
    }
  }

  function removeAnnotation(annotation) {
    window.TE.confirm({
      title: "删除这条观察标注？",
      message:
        "删除标注 #" +
        annotation.id +
        "（" +
        clock(annotation.videoSecond) +
        " · " +
        annotation.eventType +
        "）后不可恢复，草稿中的对应引用也会移除。",
      confirmText: "确认删除",
      danger: true,
    }).then(function (ok) {
      if (!ok) return;
      window.TE_API.del("/api/annotations/" + annotation.id)
        .then(function () {
          annotations = annotations.filter(function (item) {
            return item.id !== annotation.id;
          });
          if (editingAnnotationId === annotation.id) resetAnnotationForm();
          pruneCited();
          renderAnnotations();
          window.TE.toast("已删除标注", "标注 #" + annotation.id + " 已从服务器移除。", "info");
        })
        .catch(function (error) {
          window.TE_API.toastError(error, "删除标注失败");
        });
    });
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
      var cited = isCited(annotation.id);
      var button = document.createElement("button");
      button.type = "button";
      button.className = "cite tag " + (cited ? "tag-green" : "tag-blue");
      button.textContent =
        (cited ? "✓ 已引用 " : "+ 引用 ") + clock(annotation.videoSecond);
      button.addEventListener("click", function () {
        addCited(annotation.id);
        insertCitation(
          "[#" +
            clock(annotation.videoSecond) +
            " " +
            annotation.eventType +
            "]",
        );
        renderAnnotations();
        window.TE.toast(
          "已插入引用",
          "评课稿中已带上时间戳，并将该标注计入本次评课证据。",
          "success",
        );
      });
      citeChips.appendChild(button);
    });
  }

  function buildEvidenceCard(annotation, isFresh) {
    var cited = isCited(annotation.id);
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

    var headActions = document.createElement("div");
    headActions.style.display = "flex";
    headActions.style.alignItems = "center";
    headActions.style.gap = "6px";

    var citeToggle = document.createElement("button");
    citeToggle.type = "button";
    citeToggle.className = "tag " + (cited ? "tag-green" : "tag-grey");
    citeToggle.style.cursor = "pointer";
    citeToggle.style.border = "0";
    citeToggle.textContent = cited ? "✓ 已选为证据" : "选为证据";
    citeToggle.addEventListener("click", function () {
      toggleCited(annotation.id);
    });

    var editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "cite";
    editBtn.textContent = "编辑";
    editBtn.addEventListener("click", function () {
      startEditAnnotation(annotation);
    });

    var delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "cite";
    delBtn.style.color = "#b42318";
    delBtn.textContent = "删除";
    delBtn.addEventListener("click", function () {
      removeAnnotation(annotation);
    });

    headActions.appendChild(citeToggle);
    headActions.appendChild(editBtn);
    headActions.appendChild(delBtn);

    head.appendChild(tags);
    head.appendChild(headActions);

    var body = document.createElement("p");
    body.textContent = annotation.factText;

    var foot = document.createElement("div");
    foot.className = "evidence-foot";
    var hint = document.createElement("span");
    hint.textContent = annotation.interpretation
      ? "初步解释：" + annotation.interpretation
      : "标注 #" + annotation.id;
    var cite = document.createElement("button");
    cite.type = "button";
    cite.className = "cite";
    cite.textContent = cited ? "再次插入时间戳" : "引用到评课稿";
    cite.addEventListener("click", function (event) {
      event.stopPropagation();
      addCited(annotation.id);
      insertCitation(
        "[#" +
          clock(annotation.videoSecond) +
          " " +
          annotation.eventType +
          "]",
      );
      renderAnnotations();
      window.TE.toast(
        "已插入引用",
        "评课稿中已带上时间戳，并将该标注计入本次评课证据。",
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
    pruneCited();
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
    if (submitCount) {
      submitCount.textContent = citedIds.length + " / " + annotations.length;
    }
    refreshSubmitSummary();
    renderChips();
  }

  /* ---------------- 新增 / 编辑标注 ---------------- */

  var saveBtn = document.getElementById("save-event-btn");
  var clearBtn = document.getElementById("clear-input-btn");

  if (clearBtn && descInput) {
    clearBtn.addEventListener("click", function () {
      descInput.value = "";
      if (interpInput) interpInput.value = "";
      if (charCounter) charCounter.textContent = "0";
      descInput.focus();
    });
  }

  if (cancelEditBtn) {
    cancelEditBtn.addEventListener("click", resetAnnotationForm);
  }

  if (saveBtn && descInput) {
    saveBtn.addEventListener("click", function () {
      if (!task || savingAnnotation) return;
      var text = descInput.value.trim();
      var interpretation = interpInput ? interpInput.value.trim() : "";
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
      var payload = {
        videoSecond: Math.max(0, Math.round(currentSecond)),
        eventType: selectedCategory,
        factText: text,
        interpretation: interpretation,
      };

      var req = editingAnnotationId
        ? window.TE_API.patch("/api/annotations/" + editingAnnotationId, payload)
        : window.TE_API.post(
            "/api/observation-tasks/" + task.id + "/annotations",
            payload,
          );

      req
        .then(function (data) {
          var saved = data.annotation;
          if (editingAnnotationId) {
            annotations = annotations.map(function (item) {
              return item.id === saved.id ? saved : item;
            });
          } else {
            annotations.push(saved);
          }
          annotations.sort(function (a, b) {
            return a.videoSecond - b.videoSecond || a.id - b.id;
          });
          var wasEdit = Boolean(editingAnnotationId);
          resetAnnotationForm();
          renderAnnotations(saved.id);
          window.TE.toast(
            wasEdit ? "标注已更新" : "证据已入库",
            "标注 #" +
              saved.id +
              " 已保存；点击「引用到评课稿」即可关联到本次评课。",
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
    pruneCited();
    return {
      factText: factInput ? factInput.value.trim() : "",
      analysisText: analysisInput ? analysisInput.value.trim() : "",
      suggestionText: suggestionInput ? suggestionInput.value.trim() : "",
      annotationIds: citedIds.slice(),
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
        "尚未引用观察证据",
        "请在证据列表中点击「引用到评课稿」或「选为证据」，至少关联 1 条标注后再提交。",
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

  function resolveStageVideoUrl(rawUrl) {
    if (!rawUrl) return "../assets/video/demo-classroom-720p.mp4";
    if (window.TE_AUTH && window.TE_AUTH.resolveAssetUrl) {
      return window.TE_AUTH.resolveAssetUrl(rawUrl);
    }
    return rawUrl;
  }

  function inferStagePosterUrl(rawUrl) {
    if (!rawUrl) return "../assets/video/demo-poster.jpg";
    var match = /^\/uploads\/videos\/([^/]+)\.(mp4|webm)$/i.exec(rawUrl);
    if (match) {
      return resolveStageVideoUrl("/uploads/videos/posters/" + match[1] + ".jpg");
    }
    return "../assets/video/demo-poster.jpg";
  }

  var stageRateBtn = document.getElementById("stageRateBtn");
  var stageMuteBtn = document.getElementById("stageMuteBtn");
  var STAGE_RATES = [1, 1.25, 1.5, 0.75];
  var stageRateIdx = 0;

  if (stageRateBtn && stageVideo) {
    stageRateBtn.addEventListener("click", function () {
      stageRateIdx = (stageRateIdx + 1) % STAGE_RATES.length;
      stageVideo.playbackRate = STAGE_RATES[stageRateIdx];
      stageRateBtn.textContent =
        STAGE_RATES[stageRateIdx].toFixed(STAGE_RATES[stageRateIdx] === 1 ? 1 : 2).replace(/0$/, "") + "x";
    });
  }
  if (stageMuteBtn && stageVideo) {
    stageMuteBtn.addEventListener("click", function () {
      stageVideo.muted = !stageVideo.muted;
      var icon = stageMuteBtn.querySelector(".material-symbols-outlined");
      if (icon) icon.textContent = stageVideo.muted ? "volume_off" : "volume_up";
    });
  }

  function renderHeader() {
    document.getElementById("taskTitle").textContent = task.title;
    if (stageVideo) {
      var resolved = resolveStageVideoUrl(task.videoUrl);
      if (stageVideo.getAttribute("data-src") !== resolved) {
        stageVideo.setAttribute("data-src", resolved);
        stageVideo.poster = inferStagePosterUrl(task.videoUrl);
        stageVideo.src = resolved;
        stageVideo.load();
      }
      stageVideo.setAttribute(
        "aria-label",
        task.title + " · 真实课堂观察录像",
      );
    }
    var stagePill = document.getElementById("stageSourcePill");
    if (stagePill) {
      stagePill.textContent = task.videoUrl ? "真实课例录像 · 可播放" : "演示视频 · 可播放";
    }
    document.getElementById("taskSubject").textContent =
      task.subject + " · " + task.lessonTitle;
    document.getElementById("taskDuration").textContent =
      stageVideo && isFinite(stageVideo.duration) && stageVideo.duration > 0
        ? "课例 " + clock(stageVideo.duration)
        : clock(task.durationSeconds);
    document.getElementById("taskSource").textContent = task.videoUrl ? "教学视频素材库" : "演示片段";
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
    if (Array.isArray(review.annotationIds)) {
      citedIds = review.annotationIds.map(Number);
    }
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
        citedIds =
          data.review && Array.isArray(data.review.annotationIds)
            ? data.review.annotationIds.map(Number)
            : [];
        renderHeader();
        applyHash();
        renderClock();
        fillReview(data.review);
        renderAnnotations();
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
