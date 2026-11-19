/* =========================================================
 * 教案分析进度页（P-12）
 * 数据：GET  /api/lesson-plans?page=1&limit=1
 *       GET  /api/lesson-plan-submissions/:id
 *       POST /api/lesson-plan-submissions/:id/analyze
 * ========================================================= */
(function initReviewStatus() {
  "use strict";

  var pendingStep = document.getElementById("stepPending");
  var analyzingStep = document.getElementById("stepAnalyzing");
  var doneStep = document.getElementById("stepDone");
  var statusTag = document.getElementById("statusTag");
  var statusIcon = document.getElementById("statusIcon");
  var statusHeadline = document.getElementById("statusHeadline");
  var statusDesc = document.getElementById("statusDesc");
  var statusProgress = document.getElementById("statusProgress");
  var statusPercent = document.getElementById("statusPercent");
  var viewReport = document.getElementById("viewReport");
  var retryBtn = document.getElementById("retryBtn");
  var failPanel = document.getElementById("failPanel");
  var donePanel = document.getElementById("donePanel");
  var failReason = document.getElementById("failReason");
  var taskRows = Array.prototype.slice.call(
    document.querySelectorAll("#taskList [data-task]"),
  );

  var submissionId = null;
  var timer = null;
  var pollCount = 0;
  var state = "idle";

  function setText(id, value) {
    var node = document.getElementById(id);
    if (node) node.textContent = value;
  }

  function setStep(el, cls) {
    el.classList.remove("done", "active");
    if (cls) el.classList.add(cls);
    if (cls === "active") el.setAttribute("aria-current", "step");
    else el.removeAttribute("aria-current");
  }

  function setTask(index, status) {
    var row = taskRows[index];
    if (!row) return;
    var tag = row.querySelector("[data-task-tag]");
    tag.className = "tag";
    if (status === "running") {
      tag.classList.add("tag-sand");
      tag.textContent = "进行中";
    } else if (status === "done") {
      tag.classList.add("tag-green");
      tag.textContent = "已完成";
    } else if (status === "failed") {
      tag.classList.add("tag-red");
      tag.textContent = "未完成";
    } else {
      tag.classList.add("tag-grey");
      tag.textContent = "等待中";
    }
  }

  function setProgress(percent, label) {
    statusProgress.style.width = percent + "%";
    statusPercent.textContent = percent + "% · " + label;
  }

  function disableReport(disabled) {
    viewReport.setAttribute("aria-disabled", String(disabled));
    viewReport.style.pointerEvents = disabled ? "none" : "";
    viewReport.style.opacity = disabled ? "0.5" : "";
  }

  function renderSubmission(submission) {
    if (!submission) return;
    setText("submissionTitle", submission.planTitle);
    setText("submissionTopic", submission.lessonTitle || "未填写教学课题");
    setText(
      "submissionGrade",
      (submission.grade || "未选择") + " · " + (submission.subject || "未填写"),
    );
    setText("submissionTime", submission.createdAt || "—");
    setText(
      "submissionChars",
      (submission.charCount || 0) + " 字" +
        (submission.fileName ? " · 含文档" : ""),
    );
    setText("submissionVersion", "v" + (submission.version || 1));
  }

  function renderPending() {
    state = "pending";
    statusTag.className = "tag tag-sand";
    statusTag.textContent = "待分析";
    statusIcon.textContent = "schedule";
    statusHeadline.textContent = "已收到提交";
    statusDesc.textContent = "正在发起规则引擎检查，通常几秒内完成。";
    setProgress(10, "排队等待");
    setStep(pendingStep, "active");
    setStep(analyzingStep, null);
    setStep(doneStep, null);
    taskRows.forEach(function (row, i) {
      setTask(i, "waiting");
    });
    disableReport(true);
    retryBtn.hidden = true;
    failPanel.hidden = true;
    donePanel.hidden = true;
  }

  function renderAnalyzing() {
    state = "analyzing";
    statusTag.className = "tag tag-sand";
    statusTag.textContent = "分析中";
    statusIcon.textContent = "hourglass_top";
    statusHeadline.textContent = "正在按六个维度检查教案";
    statusDesc.textContent =
      "解析文本结构 → 逐维匹配证据 → 生成缺项与修改建议。";
    setStep(pendingStep, "done");
    setStep(analyzingStep, "active");
    setStep(doneStep, null);
    disableReport(true);
    retryBtn.hidden = true;
    failPanel.hidden = true;
    donePanel.hidden = true;
    setTask(0, "done");
    setTask(1, "running");
    setTask(2, "waiting");
    setProgress(55, "按六维量表检查");
  }

  function renderDone(submission) {
    state = "done";
    clearTimer();
    statusTag.className = "tag tag-green";
    statusTag.textContent = "已完成";
    statusIcon.textContent = "task_alt";
    statusHeadline.textContent = "报告已生成";
    statusDesc.textContent =
      "报告包含六维结果、原文依据、缺项提醒与带优先级的修改建议。";
    setProgress(100, "完成");
    setStep(pendingStep, "done");
    setStep(analyzingStep, "done");
    setStep(doneStep, "active");
    taskRows.forEach(function (row, i) {
      setTask(i, "done");
    });
    donePanel.hidden = false;
    failPanel.hidden = true;
    retryBtn.hidden = true;
    disableReport(false);
    if (submissionId) {
      viewReport.href = "lesson-review-report.html?id=" + submissionId;
    }
    if (submission) renderSubmission(submission);
  }

  function renderFailed(message) {
    state = "failed";
    clearTimer();
    statusTag.className = "tag tag-red";
    statusTag.textContent = "失败";
    statusIcon.textContent = "error";
    statusHeadline.textContent = "分析失败，可重试";
    statusDesc.textContent = "没有生成任何评价结论，可重试或返回修改后重新提交。";
    setProgress(0, "已中止");
    setStep(pendingStep, "done");
    setStep(analyzingStep, null);
    setStep(doneStep, null);
    taskRows.forEach(function (row, i) {
      setTask(i, i === 0 ? "failed" : "waiting");
    });
    failPanel.hidden = false;
    donePanel.hidden = true;
    retryBtn.hidden = false;
    disableReport(true);
    if (message) {
      failReason.textContent =
        message + " 失败不会生成评价结论，也不会扣减打卡或成绩。";
    }
  }

  function clearTimer() {
    if (timer) {
      window.clearInterval(timer);
      timer = null;
    }
  }

  function applyDetail(data) {
    var submission = data.submission;
    if (!submission) return;
    renderSubmission(submission);
    var status = submission.status;
    if (status === "completed") {
      renderDone(submission);
    } else if (status === "analyzing") {
      renderAnalyzing();
      startPolling();
    } else if (status === "failed") {
      renderFailed(submission.errorMessage);
    } else {
      renderPending();
      runAnalyze();
    }
  }

  function startPolling() {
    clearTimer();
    pollCount = 0;
    timer = window.setInterval(function () {
      pollCount += 1;
      window.TE_API.get("/api/lesson-plan-submissions/" + submissionId)
        .then(function (data) {
          if (data.submission.status !== "analyzing") {
            clearTimer();
            applyDetail(data);
          } else if (pollCount > 40) {
            clearTimer();
            renderFailed("分析超时，请稍后重试。");
          }
        })
        .catch(function () {
          clearTimer();
          renderFailed("无法读取分析状态，请检查网络后重试。");
        });
    }, 1500);
  }

  function runAnalyze() {
    renderAnalyzing();
    window.TE_API.post(
      "/api/lesson-plan-submissions/" + submissionId + "/analyze",
    )
      .then(function (data) {
        applyDetail(data);
      })
      .catch(function (error) {
        renderFailed(error && error.message ? error.message : "分析失败。");
      });
  }

  function load(id) {
    submissionId = id;
    window.TE_API.get("/api/lesson-plan-submissions/" + id)
      .then(applyDetail)
      .catch(function (error) {
        window.TE_API.toastError(error, "提交记录加载失败");
        setTimeout(function () {
          window.location.href = "lesson-review.html";
        }, 1200);
      });
  }

  retryBtn.addEventListener("click", function () {
    if (!submissionId) return;
    retryBtn.disabled = true;
    runAnalyze();
    window.setTimeout(function () {
      retryBtn.disabled = false;
    }, 1200);
  });

  viewReport.addEventListener("click", function (e) {
    if (state !== "done") e.preventDefault();
  });

  function boot() {
    var wanted = Number(window.TE.param("id"));
    if (wanted) {
      load(wanted);
      return;
    }
    window.TE_API.get("/api/lesson-plans", { page: 1, limit: 1 })
      .then(function (data) {
        var latest = (data.items || [])[0];
        if (!latest) {
          window.TE.toast(
            "还没有提交记录",
            "先填写一份教案再查看分析进度。",
            "info",
          );
          window.location.href = "lesson-review.html";
          return;
        }
        load(latest.id);
      })
      .catch(function (error) {
        window.TE_API.toastError(error, "提交记录加载失败");
      });
  }

  boot();
})();
