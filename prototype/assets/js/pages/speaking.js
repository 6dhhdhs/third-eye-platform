/* =========================================================
 * AI 说课实训 · 服务器入库版
 * 数据：GET  /api/speaking-submissions
 *       POST /api/speaking-submissions
 * ========================================================= */
(function initSpeaking() {
  "use strict";

  var SAMPLE_SPEAKING = [
    "各位评委老师好，今天我说课的课题是统编版高中语文必修上册第七单元《赤壁赋》。",
    "一、教材与学情分析：本单元聚焦自然情怀与哲理抒写。高一学生已具备基础文言阅读经验，但在把握主客问答的情感转折与宇宙观认知上仍有困难。",
    "二、教学目标与重难点：落实课标核心素养要求，确立梳理景—情—理脉络为教学重点，通过文本细读支架突破“变与不变”哲理思辨这一难点。",
    "三、教学过程与方法：采用情境导入、问题链驱动与小组探究合作相结合的教法学法，共设四个递进环节，兼顾师生互动与表达训练。",
    "四、学习评价与反思：设计课堂量规即时反馈与课后 200 字短评作业检测目标达成，配以结构化板书呈现思维路径，并预设教学反思。",
    "五、说课节奏与时间安排：全课预计 45 分钟，本次说课 8 分钟完成过渡与总结。",
  ].join("\n");

  var form = document.getElementById("speakingForm");
  var topic = document.getElementById("topic");
  var subject = document.getElementById("subject");
  var mentor = document.getElementById("mentor");
  var transcriptInput = document.getElementById("transcriptText");
  var fillBtn = document.getElementById("fillSpeakingSample");
  var fileInput = document.getElementById("videoFile");
  var dropZone = document.getElementById("dropZone");
  var fileInfo = document.getElementById("fileInfo");
  var fileName = document.getElementById("fileName");
  var fileSize = document.getElementById("fileSize");
  var removeBtn = document.getElementById("removeFile");
  var privacy = document.getElementById("privacy");
  var historyHost = document.getElementById("speakingHistory");
  var countNode = document.getElementById("speakingCount");

  var selectedFile = null;
  var videoDurationSeconds = 0;
  var busy = false;

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatSize(bytes) {
    return (bytes / 1024 / 1024).toFixed(1) + " MB";
  }

  function clock(seconds) {
    var total = Math.max(0, Math.round(Number(seconds) || 0));
    if (!total) return "未录视频";
    return (
      String(Math.floor(total / 60)).padStart(2, "0") +
      ":" +
      String(total % 60).padStart(2, "0")
    );
  }

  function probeDuration(file) {
    videoDurationSeconds = 0;
    try {
      var probe = document.createElement("video");
      probe.preload = "metadata";
      var objectUrl = URL.createObjectURL(file);
      probe.onloadedmetadata = function () {
        if (isFinite(probe.duration) && probe.duration > 0) {
          videoDurationSeconds = Math.round(probe.duration);
          if (fileSize) {
            fileSize.textContent =
              formatSize(file.size) +
              " · 时长 " +
              clock(videoDurationSeconds) +
              "（已读取元信息）";
          }
        }
        URL.revokeObjectURL(objectUrl);
      };
      probe.onerror = function () {
        URL.revokeObjectURL(objectUrl);
      };
      probe.src = objectUrl;
    } catch (e) {
      /* 忽略探测失败 */
    }
  }

  function showFile(file) {
    if (!file) return;
    selectedFile = file;
    fileName.textContent = file.name;
    fileSize.textContent = formatSize(file.size) + " · 正在读取视频时长…";
    fileInfo.classList.remove("hidden");
    fileInfo.classList.add("flex");
    dropZone.classList.add("border-tertiary", "bg-tertiary/5");
    probeDuration(file);
  }

  function clearFile() {
    selectedFile = null;
    videoDurationSeconds = 0;
    fileInput.value = "";
    fileInfo.classList.add("hidden");
    fileInfo.classList.remove("flex");
    dropZone.classList.remove("border-tertiary", "bg-tertiary/5");
  }

  if (fillBtn && transcriptInput) {
    fillBtn.addEventListener("click", function () {
      transcriptInput.value = SAMPLE_SPEAKING;
      if (privacy) privacy.checked = true;
      window.TE.toast("已填入示例说课稿", "可直接点击「开始评价」入库并生成五维报告。", "info");
    });
  }

  fileInput.addEventListener("change", function () {
    if (fileInput.files && fileInput.files[0]) {
      var file = fileInput.files[0];
      if (file.size > 500 * 1024 * 1024) {
        window.TE.toast(
          "文件超过 500MB",
          "请压缩或截取 5–20 分钟的核心说课片段后重试。",
          "error",
        );
        clearFile();
        return;
      }
      showFile(file);
    }
  });

  ["dragenter", "dragover"].forEach(function (evt) {
    dropZone.addEventListener(evt, function (e) {
      e.preventDefault();
      dropZone.classList.add("border-primary", "bg-surface-container");
    });
  });

  ["dragleave", "drop"].forEach(function (evt) {
    dropZone.addEventListener(evt, function (e) {
      e.preventDefault();
      dropZone.classList.remove("border-primary", "bg-surface-container");
    });
  });

  dropZone.addEventListener("drop", function (e) {
    var file = e.dataTransfer.files && e.dataTransfer.files[0];
    if (file) showFile(file);
  });

  removeBtn.addEventListener("click", function (e) {
    e.preventDefault();
    clearFile();
  });

  function renderHistory(items) {
    if (!historyHost) return;
    if (countNode) countNode.textContent = "共 " + items.length + " 次提交";
    if (items.length === 0) {
      historyHost.innerHTML =
        '<div class="col-span-full rounded-2xl border border-dashed border-outline-variant bg-surface-container-lowest p-6 text-center font-body-sm text-on-surface-variant">' +
        "还没有说课提交记录。填写上方说课主题与提纲（或点击「填入示例说课稿」）即可生成第一份五维诊断报告。" +
        "</div>";
      return;
    }

    historyHost.innerHTML = items
      .map(function (item) {
        var dateText = String(item.createdAt || "").slice(0, 10) || "—";
        var scoreText =
          item.totalScore == null ? "待评分" : "综合 " + item.totalScore + " 分";
        return (
          '<a href="speaking-report.html?id=' +
          item.id +
          '" class="group flex min-w-0 gap-space-md rounded-2xl border border-outline-variant/50 bg-surface-container-lowest p-space-md shadow-card transition-shadow hover:shadow-floating">' +
          '<img src="../assets/img/poster-speaking.svg" alt="说课视频封面" class="h-24 w-36 shrink-0 rounded-xl object-cover" />' +
          '<div class="flex min-w-0 flex-col gap-1">' +
          '<div class="flex flex-wrap items-center gap-2">' +
          '<span class="chip-success">诊断完成</span>' +
          '<span class="chip">' +
          esc(dateText) +
          "</span></div>" +
          '<h3 class="truncate font-headline-sm text-headline-sm font-bold text-on-surface group-hover:text-primary">' +
          esc(item.topic) +
          "</h3>" +
          '<p class="tabular font-label-sm text-label-sm text-on-surface-variant">' +
          esc(clock(item.durationSeconds)) +
          " · " +
          esc(scoreText) +
          (item.level ? " · " + esc(item.level) : "") +
          "</p>" +
          '<p class="mt-auto font-label-md text-label-md font-semibold text-primary">查看诊断报告 →</p>' +
          "</div></a>"
        );
      })
      .join("");
  }

  function loadHistory() {
    if (!window.TE_API) return;
    window.TE_API.get("/api/speaking-submissions")
      .then(function (data) {
        renderHistory((data && data.items) || []);
      })
      .catch(function (error) {
        if (historyHost) {
          historyHost.innerHTML =
            '<p class="font-body-sm text-error">说课记录加载失败：' +
            esc(error.message) +
            "</p>";
        }
      });
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (busy) return;

    var topicText = topic.value.trim();
    var transcript = transcriptInput ? transcriptInput.value.trim() : "";

    if (!topicText) {
      window.TE.toast("请填写说课主题", "主题将用于生成诊断报告上下文。", "error");
      topic.focus();
      return;
    }
    if (!selectedFile && transcript.length < 20) {
      window.TE.toast(
        "请补充说课内容",
        "请选择说课视频，或至少输入 20 字的说课提纲（可点右上角「填入示例说课稿」）。",
        "error",
      );
      if (transcriptInput) transcriptInput.focus();
      return;
    }
    if (!privacy.checked) {
      window.TE.toast(
        "请先确认隐私说明",
        "视频与说课记录仅用于生成个人诊断报告，不会公开展示。",
        "error",
      );
      privacy.focus();
      return;
    }

    busy = true;
    var submitBtn = form.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;

    var reqPromise;
    if (selectedFile) {
      var fd = new FormData();
      fd.append("video", selectedFile);
      fd.append("topic", topicText);
      fd.append("subject", subject ? subject.value : "高中语文");
      fd.append("mentor", mentor ? mentor.value.trim() : "");
      fd.append("transcriptText", transcript);
      fd.append("videoName", selectedFile.name);
      fd.append("videoSizeBytes", String(selectedFile.size || 0));
      fd.append("durationSeconds", String(videoDurationSeconds || 0));
      reqPromise = window.TE_API.upload("/api/speaking-submissions", fd);
    } else {
      reqPromise = window.TE_API.post("/api/speaking-submissions", {
        topic: topicText,
        subject: subject ? subject.value : "高中语文",
        mentor: mentor ? mentor.value.trim() : "",
        transcriptText: transcript,
        videoName: "",
        videoSizeBytes: 0,
        durationSeconds: 0,
      });
    }

    reqPromise
      .then(function (data) {
        window.TE.toast(
          selectedFile ? "说课视频已上传并完成五维评价" : "说课已入库并完成五维评价",
          "正在打开诊断报告页。",
          "success",
        );
        setTimeout(function () {
          window.location.href = "speaking-report.html?id=" + data.submission.id;
        }, 500);
      })
      .catch(function (error) {
        busy = false;
        if (submitBtn) submitBtn.disabled = false;
        window.TE_API.toastError(error, "说课提交失败");
      });
  });

  loadHistory();
})();
