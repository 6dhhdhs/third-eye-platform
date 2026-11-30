/* =========================================================
 * AI 评教案 · 提交页（PRD 5.7.2 / P-10、P-11）
 * 数据：POST /api/lesson-plan-submissions
 *       PUT  /api/lesson-plan-submissions/:id     （保存草稿）
 *       POST /api/lesson-plan-submissions/:id/file（上传 txt）
 *       GET  /api/lesson-plans?page=1&limit=5     （历史版本）
 * ========================================================= */
(function initLessonReview() {
  "use strict";

  var SAMPLE_TEXT = [
    "《赤壁赋》教学设计（第二课时）",
    "",
    "一、教材内容与学情分析",
    "《赤壁赋》是统编版高中语文必修上册第七单元的自读课文，单元主题为“自然情怀”。本文以主客问答展开，由眼前之景转入人生之思，是理解“以景结情、以理入文”的重要样本。",
    "授课班级为高一（3）班。学生已能借助注释疏通文意，但对“变与不变”的哲理讨论容易停留在结论记忆，缺少从文本语句回到情感逻辑的推理过程；部分学生在文言表达上仍有障碍，需要提供注释支架。",
    "",
    "二、教学目标",
    "1. 能圈画“清风徐来”“白露横江”等写景语句，说明景物描写如何烘托人物心境。",
    "2. 能梳理主客问答的三次转折，用自己的话解释“变与不变”的内涵。",
    "3. 能结合具体语句，评价作者在困境中的自我开解方式，并联系自身经验写出 200 字短评。",
    "",
    "三、教学重难点",
    "重点：通过主客问答梳理情感变化线索。",
    "难点：理解哲理讨论与景物描写之间的关系，避免把结论当作标签记忆。",
    "",
    "四、教学过程",
    "环节一（5 分钟）情境导入：播放赤壁江月夜景音频，请学生用三个形容词描述感受，教师板书学生词语。",
    "环节二（12 分钟）初读感知：学生自由朗读，圈画写景句，同桌互说“这句景语让你想到怎样的心情”。",
    "环节三（15 分钟）细读主客问答：教师出示三层追问，小组合作完成表格，梳理“乐—悲—喜”的情感变化及对应语句。",
    "环节四（8 分钟）哲思讨论：围绕“逝者如斯，而未尝往也”展开辩论，教师提供两种解读支架，要求学生必须引用原文佐证。",
    "环节五（5 分钟）小结与作业：学生用一句话概括“苏子的回答解决了什么问题”，教师总结并以齐读收束。",
    "",
    "五、学习评价",
    "课堂中通过小组表格与追问回答即时检查目标 1、2 的达成情况；课后完成 200 字短评，按“引用原文—解释情感—联系自身”三项要求自评与互评。",
    "",
    "六、板书设计",
    "景：清风 明月 江水 → 情：乐—悲—喜 → 理：变与不变",
    "",
    "七、教学反思（预设）",
    "辩论环节可能出现脱离文本的空谈，需要提前规定“每一条观点必须带一处原文”。学生对“变与不变”的理解是否真正发生，还需通过短评中的解释质量来验证。",
  ].join("\n");

  var form = document.getElementById("lessonReviewForm");
  var grade = document.getElementById("grade");
  var subject = document.getElementById("subject");
  var planTitle = document.getElementById("planTitle");
  var lessonTitle = document.getElementById("lessonTitle");
  var concern = document.getElementById("concern");
  var planText = document.getElementById("planText");
  var textCount = document.getElementById("textCount");
  var errorBox = document.getElementById("formError");
  var privacy = document.getElementById("privacy");
  var modePaste = document.getElementById("modePaste");
  var modeUpload = document.getElementById("modeUpload");
  var pastePanel = document.getElementById("pastePanel");
  var uploadPanel = document.getElementById("uploadPanel");
  var dropZone = document.getElementById("dropZone");
  var fileInput = document.getElementById("planFile");
  var fileInfo = document.getElementById("fileInfo");
  var fileName = document.getElementById("fileName");
  var fileMeta = document.getElementById("fileMeta");
  var fallback = document.getElementById("planTextFallback");
  var selectedFile = null;

  var DRAFT_ID_KEY = "te.lesson-review.draftId";
  var draftId = null;
  var prevSubmissionId = null;
  var busy = false;

  function countText(value) {
    return value.replace(/\s/g, "").length;
  }

  function updateCount() {
    var n = countText(planText.value);
    textCount.textContent =
      n + " 字 · " + (n >= 600 ? "长度充足" : "建议至少 600 字");
  }

  planText.addEventListener("input", updateCount);
  updateCount();

  document.getElementById("fillSample").addEventListener("click", function () {
    planText.value = SAMPLE_TEXT;
    updateCount();
    window.TE.toast(
      "已填入示例教案",
      "示例文本会真实提交给规则引擎分析。",
      "info",
    );
  });

  document.getElementById("fillAll").addEventListener("click", function () {
    planText.value = SAMPLE_TEXT;
    updateCount();
    privacy.checked = true;
    errorBox.hidden = true;
    window.TE.toast(
      "示例内容已就绪",
      "可直接点击“校验并提交评价”生成报告。",
      "success",
    );
  });

  /* ---------- 输入方式切换 ---------- */
  function setMode(mode) {
    var paste = mode === "paste";
    modePaste.classList.toggle("is-on", paste);
    modePaste.setAttribute("aria-pressed", String(paste));
    modeUpload.classList.toggle("is-on", !paste);
    modeUpload.setAttribute("aria-pressed", String(!paste));
    pastePanel.hidden = !paste;
    uploadPanel.hidden = paste;
    var activePanel = paste ? pastePanel : uploadPanel;
    if (activePanel && window.TE_FLUID && window.TE_FLUID.playAnimate) {
      window.TE_FLUID.playAnimate(activePanel, "fadeIn");
    }
  }

  modePaste.addEventListener("click", function () {
    setMode("paste");
  });
  modeUpload.addEventListener("click", function () {
    setMode("upload");
  });

  /* ---------- 文件校验（支持 DOCX / PDF / TXT / MD 自动解析正文） ---------- */
  function humanSize(bytes) {
    if (bytes < 1024 * 1024) return Math.round(bytes / 1024) + " KB";
    return (bytes / 1024 / 1024).toFixed(1) + " MB";
  }

  function acceptFile(file) {
    if (!file) return;
    if (!/\.(docx|pdf|txt|md)$/i.test(file.name)) {
      window.TE.toast(
        "文件类型不支持",
        "支持上传 Word（.docx）、PDF（.pdf）、Markdown（.md）与纯文本（.txt）教案。",
        "error",
      );
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      window.TE.toast("文件过大", "单个文件不超过 10MB。", "error");
      return;
    }
    selectedFile = file;
    fileName.textContent = file.name;
    fileMeta.textContent = " · " + humanSize(file.size);
    fileInfo.hidden = false;
  }

  dropZone.addEventListener("click", function () {
    fileInput.click();
  });
  dropZone.addEventListener("keydown", function (e) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      fileInput.click();
    }
  });
  fileInput.addEventListener("change", function () {
    acceptFile(fileInput.files && fileInput.files[0]);
  });
  ["dragenter", "dragover"].forEach(function (type) {
    dropZone.addEventListener(type, function (e) {
      e.preventDefault();
      dropZone.style.borderColor = "#8fafc8";
      dropZone.style.background = "#eef5fa";
    });
  });
  ["dragleave", "drop"].forEach(function (type) {
    dropZone.addEventListener(type, function (e) {
      e.preventDefault();
      dropZone.style.borderColor = "#cfdde7";
      dropZone.style.background = "#f8fbfd";
    });
  });
  dropZone.addEventListener("drop", function (e) {
    acceptFile(e.dataTransfer && e.dataTransfer.files[0]);
  });

  /* ---------- 错误提示 ---------- */
  function showError(message, field) {
    errorBox.textContent = message;
    errorBox.hidden = false;
    if (field) {
      field.focus();
      field.scrollIntoView({ block: "center", behavior: "smooth" });
    }
  }

  /* ---------- 基本信息与草稿 ---------- */
  function basicPayload(textContent) {
    var payload = {
      grade: grade.value,
      subject: subject.value.trim(),
      planTitle: planTitle.value.trim(),
      lessonTitle: lessonTitle.value.trim(),
      concern: concern.value.trim(),
      textContent: textContent || "",
    };
    if (prevSubmissionId) payload.prevSubmissionId = prevSubmissionId;
    return payload;
  }

  function rememberDraftId(id) {
    draftId = id;
    try {
      if (id) window.localStorage.setItem(DRAFT_ID_KEY, String(id));
      else window.localStorage.removeItem(DRAFT_ID_KEY);
    } catch (err) {
      /* 忽略存储失败 */
    }
  }

  function validateBasic() {
    if (!grade.value) {
      showError("请选择学段。", grade);
      return false;
    }
    if (!subject.value.trim()) {
      showError("请填写学科。", subject);
      return false;
    }
    if (!planTitle.value.trim()) {
      showError("请填写教案主题，便于生成历史记录。", planTitle);
      return false;
    }
    if (!lessonTitle.value.trim()) {
      showError("请填写教学课题。", lessonTitle);
      return false;
    }
    return true;
  }

  function saveRemote(textContent) {
    if (draftId) {
      return window.TE_API.put(
        "/api/lesson-plan-submissions/" + draftId,
        basicPayload(textContent),
      ).catch(function (error) {
        if (error && error.code === "INVALID_STATE") {
          rememberDraftId(null);
          return window.TE_API.post(
            "/api/lesson-plan-submissions",
            basicPayload(textContent),
          );
        }
        throw error;
      });
    }
    return window.TE_API.post(
      "/api/lesson-plan-submissions",
      basicPayload(textContent),
    );
  }

  document.getElementById("saveDraft").addEventListener("click", function () {
    if (busy) return;
    errorBox.hidden = true;
    if (!validateBasic()) return;

    busy = true;
    var button = document.getElementById("saveDraft");
    button.disabled = true;
    saveRemote(planText.value)
      .then(function (data) {
        rememberDraftId(data.submission.id);
        window.TE.toast(
          "草稿已保存到服务器",
          "提交编号 #" + data.submission.id + "，换设备登录也能继续编辑。",
          "success",
        );
      })
      .catch(function (error) {
        window.TE_API.toastError(error, "草稿保存失败");
      })
      .then(function () {
        busy = false;
        button.disabled = false;
      });
  });

  function restoreDraft() {
    var reviseId = Number(window.TE.param("revise"));
    if (reviseId) {
      window.TE_API.get("/api/lesson-plan-submissions/" + reviseId)
        .then(function (data) {
          var prev = data.submission;
          if (!prev) return;
          prevSubmissionId = prev.id;
          rememberDraftId(null);
          grade.value = prev.grade || grade.value;
          subject.value = prev.subject || subject.value;
          planTitle.value = prev.planTitle || planTitle.value;
          lessonTitle.value = prev.lessonTitle || lessonTitle.value;
          concern.value = prev.concern || "";
          window.TE.toast(
            "正在基于 v" + (prev.version || 1) + " 修订",
            "本次提交将自动生成 v" + ((prev.version || 1) + 1) + " 新版本，旧报告保持只读。",
            "info",
          );
        })
        .catch(function () {
          prevSubmissionId = null;
        });
      return;
    }

    var fromUrl = Number(window.TE.param("id"));
    var raw = null;
    if (!fromUrl) {
      try {
        raw = window.localStorage.getItem(DRAFT_ID_KEY);
      } catch (err) {
        return;
      }
    }
    var id = fromUrl || Number(raw);
    if (!id) return;

    window.TE_API.get("/api/lesson-plan-submissions/" + id)
      .then(function (data) {
        var submission = data.submission;
        if (!submission) throw new Error("草稿不存在。");
        if (submission.status !== "pending" && submission.status !== "failed") {
          rememberDraftId(null);
          return;
        }
        rememberDraftId(submission.id);
        grade.value = submission.grade || grade.value;
        subject.value = submission.subject || subject.value;
        planTitle.value = submission.planTitle || planTitle.value;
        lessonTitle.value = submission.lessonTitle || lessonTitle.value;
        concern.value = submission.concern || "";
        if (submission.draftText) {
          planText.value = submission.draftText;
          updateCount();
        }
        window.TE.toast(
          "已恢复服务器草稿",
          "提交编号 #" + submission.id + "，保存于 " + submission.updatedAt + "。",
          "info",
        );
      })
      .catch(function () {
        rememberDraftId(null);
      });
  }

  /* ---------- 提交 ---------- */
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    errorBox.hidden = true;
    if (busy) return;
    if (!validateBasic()) return;

    var uploading = !uploadPanel.hidden;
    var text = uploading
      ? fallback.value.trim()
      : planText.value.trim();

    if (uploading && !selectedFile && countText(text) < 100) {
      return showError(
        "请选择 TXT 教案文档，或在下方补充至少 100 字的教案文本。",
        dropZone,
      );
    }
    if (!uploading && countText(text) < 100) {
      return showError(
        "教案正文过短，至少 100 字；内容不足会只得到“信息不足”提示。",
        planText,
      );
    }
    if (!privacy.checked) {
      return showError("请先确认隐私与用途说明。", privacy);
    }

    busy = true;
    var submitBtn = form.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;

    saveRemote(uploading && selectedFile ? "" : text)
      .then(function (data) {
        var id = data.submission.id;
        rememberDraftId(id);
        if (uploading && selectedFile) {
          var formData = new FormData();
          formData.append("file", selectedFile);
          return window.TE_API.upload(
            "/api/lesson-plan-submissions/" + id + "/file",
            formData,
          ).then(function () {
            return id;
          });
        }
        return id;
      })
      .then(function (id) {
        rememberDraftId(null);
        window.TE.toast("提交成功", "正在进入分析进度页。", "success");
        window.setTimeout(function () {
          window.location.href = "lesson-review-status.html?id=" + id;
        }, 400);
      })
      .catch(function (error) {
        busy = false;
        if (submitBtn) submitBtn.disabled = false;
        window.TE_API.toastError(error, "提交失败");
      });
  });

  /* ---------- 历史版本 ---------- */
  function formatTime(value) {
    if (!value) return "—";
    var d = new Date(String(value).replace(" ", "T") + "Z");
    if (Number.isNaN(d.getTime())) return value;
    var pad = function (n) {
      return String(n).padStart(2, "0");
    };
    return (
      d.getFullYear() +
      "-" +
      pad(d.getMonth() + 1) +
      "-" +
      pad(d.getDate()) +
      " " +
      pad(d.getHours()) +
      ":" +
      pad(d.getMinutes())
    );
  }

  function statusTag(status) {
    if (status === "completed") return ["已评价", "tag-green"];
    if (status === "analyzing") return ["分析中", "tag-sand"];
    if (status === "failed") return ["分析失败", "tag-red"];
    return ["待分析", "tag-grey"];
  }

  function renderHistory(data) {
    var host = document.getElementById("historyList");
    if (!host) return;
    host.innerHTML = "";
    var items = data.items || [];
    if (items.length === 0) {
      host.innerHTML =
        '<p class="muted" style="padding:6px 0">还没有提交记录，先完成一次评价吧。</p>';
      return;
    }
    items.forEach(function (item) {
      var a = document.createElement("a");
      a.className = "row";
      a.href =
        item.status === "completed"
          ? "lesson-review-report.html?id=" + item.id
          : "lesson-review-status.html?id=" + item.id;

      var main = document.createElement("div");
      main.className = "row-main";
      var h3 = document.createElement("h3");
      h3.textContent = item.planTitle;
      var p = document.createElement("p");
      p.textContent =
        item.grade + " · " + item.subject + " · " + formatTime(item.createdAt);
      var tags = document.createElement("div");
      tags.className = "tags";
      var tagInfo = statusTag(item.status);
      var tag = document.createElement("span");
      tag.className = "tag " + tagInfo[1];
      tag.textContent =
        tagInfo[0] + (item.totalScore == null ? "" : " " + item.totalScore);
      var ver = document.createElement("span");
      ver.className = "tag tag-grey";
      ver.textContent = "v" + item.version;
      tags.appendChild(tag);
      tags.appendChild(ver);
      main.appendChild(h3);
      main.appendChild(p);
      main.appendChild(tags);

      var side = document.createElement("div");
      side.className = "row-side";
      var icon = document.createElement("span");
      icon.className = "material-symbols-outlined";
      icon.textContent = "chevron_right";
      side.appendChild(icon);

      a.appendChild(main);
      a.appendChild(side);
      host.appendChild(a);
    });
  }

  window.TE_API.get("/api/lesson-plans", { page: 1, limit: 5 })
    .then(renderHistory)
    .catch(function (error) {
      window.TE_API.toastError(error, "历史版本加载失败");
    });

  restoreDraft();
})();
