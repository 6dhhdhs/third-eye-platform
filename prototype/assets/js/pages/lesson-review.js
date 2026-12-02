(function initLessonReview() {
  "use strict";

  var inputMode = "paste";
  var selectedFile = null;
  var prevSubmissionId = window.TE.param("revise") ? Number(window.TE.param("revise")) : null;

  var SAMPLE_TEXT =
    "一、教材内容与学情分析\n本课选自普通高中《信息技术》必修1《数据与计算》，学生已掌握变量与 if 分支结构，但对循环变量迭代及 range() 边界存在认知困难。\n\n" +
    "二、核心素养与教学目标\n1. 信息意识与计算思维：能抽象重复计算问题，绘制流程图分析循环逻辑；\n2. 数字化学习与创新：能在 Python 环境中编写 for 循环程序计算 1–100 偶数之和并调试运行；\n3. 信息社会责任：养成规范代码缩进、添加注释的编程习惯。\n\n" +
    "三、教学重难点与突破策略\n教学重点：for 循环语法结构与 range() 参数。教学难点：累加变量动态追踪。突破策略：结合变量追踪表动画逐步演示迭代过程。\n\n" +
    "四、教学过程与上机任务设计（45分钟）\n1. 情境导入（5分钟）：对比手动写 100 行 print 的痛点引出循环。\n2. 新知讲授（10分钟）：精讲语法、冒号与缩进规则。\n3. 分层上机任务驱动（22分钟）：基础任务实现 1–100 累加；进阶任务结合 if 计算 3 的倍数之和，教师机房巡视并引导学生读报错提示自主调试。\n4. 评价展示与总结（8分钟）：投屏代码开展自评与同伴互评，对照评价量规打分，梳理板书。\n\n" +
    "五、学习评价、作业与教学反思\n采用代码运行检测与同伴互评量规；课后作业为用循环绘制正多边形。教学反思：关注机房分层支架设计。";

  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function setMode(m) {
    inputMode = m;
    var p = document.getElementById("pastePanel");
    var u = document.getElementById("uploadPanel");
    p.hidden = m !== "paste";
    u.hidden = m !== "upload";
    document.getElementById("modePaste").className = "it-seg-btn px-4 py-1 text-[12.5px]" + (m === "paste" ? " is-active" : "");
    document.getElementById("modeUpload").className = "it-seg-btn px-4 py-1 text-[12.5px]" + (m === "upload" ? " is-active" : "");
    if (window.TE_FLUID && window.TE_FLUID.playAnimate) {
      window.TE_FLUID.playAnimate(m === "paste" ? p : u, "fadeIn");
    }
  }

  document.getElementById("modePaste").addEventListener("click", function () { setMode("paste"); });
  document.getElementById("modeUpload").addEventListener("click", function () { setMode("upload"); });

  var planText = document.getElementById("planText");
  function updateWordFeedback() {
    var len = planText.value.trim().length;
    var hint =
      len === 0
        ? "0 字"
        : len < 150
          ? len + " 字 · 内容偏简略，建议补全上机任务与板书"
          : len < 360
            ? len + " 字 · 结构较清晰，可补充评价量规"
            : len + " 字 · 考场高分教案篇幅 ✓";
    var el = document.getElementById("textCount");
    el.textContent = hint;
    el.className = "tabular text-[12px] " + (len >= 360 ? "font-semibold text-tertiary" : len >= 150 ? "text-accent" : "text-outline");
  }
  planText.addEventListener("input", updateWordFeedback);

  document.getElementById("fillSample").addEventListener("click", function () {
    setMode("paste");
    planText.value = SAMPLE_TEXT;
    updateWordFeedback();
  });

  var stageLoader =
    window.XX_UI && window.XX_UI.createStageLoader
      ? window.XX_UI.createStageLoader(document.getElementById("analyzeStageLoader"), [
          "提取教案文本结构与教学环节",
          "执行信息技术四大核心素养六维评估",
          "生成原文依据摘录与优先修订建议",
        ])
      : null;

  document.getElementById("planFile").addEventListener("change", function (e) {
    selectedFile = (e.target.files && e.target.files[0]) || null;
    var info = document.getElementById("fileInfo");
    if (selectedFile) {
      info.hidden = false;
      info.textContent = "已选文件：" + selectedFile.name + "（" + Math.round(selectedFile.size / 1024) + " KB）";
    } else {
      info.hidden = true;
    }
  });

  function loadHistory() {
    window.TE_API.get("/api/lesson-plans?limit=6").then(function (data) {
      var items = data.items || [];
      var host = document.getElementById("historyList");
      if (!items.length) {
        host.innerHTML = '<p class="py-4 text-center text-[12.5px] text-outline">还没有教案记录，提交第一份体验秒批吧。</p>';
        return;
      }
      host.innerHTML = items.map(function (p) {
        var score = p.totalScore == null ? "—" : Math.round(p.totalScore) + " 分";
        return (
          '<a href="lesson-review-report.html?id=' + p.id + '" class="block rounded-2xl bg-[#F8F9FB] p-3.5 transition hover:bg-accent-soft/60">' +
          '<div class="flex items-center justify-between gap-2"><span class="truncate font-semibold text-primary">' + esc(p.planTitle) + '</span>' +
          '<span class="tabular shrink-0 font-bold text-accent">' + esc(score) + '</span></div>' +
          '<div class="mt-1 text-[11.5px] text-outline">' + esc(p.grade) + " · v" + p.version + " · " + esc(String(p.createdAt || "").slice(0, 10)) + "</div></a>"
        );
      }).join("");
    }).catch(function () {});
  }

  document.getElementById("lessonReviewForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var errEl = document.getElementById("formError");
    errEl.hidden = true;

    var payload = {
      grade: document.getElementById("grade").value,
      subject: document.getElementById("subject").value.trim() || "信息技术",
      planTitle: document.getElementById("planTitle").value.trim(),
      lessonTitle: document.getElementById("lessonTitle").value.trim(),
      concern: document.getElementById("concern").value.trim(),
      textContent: inputMode === "paste" ? planText.value.trim() : "",
      prevSubmissionId: prevSubmissionId || undefined,
    };

    if (!payload.planTitle || !payload.lessonTitle) {
      errEl.textContent = "请填写教案名称和对应课题。";
      errEl.hidden = false;
      return;
    }
    if (inputMode === "paste" && payload.textContent.length < 10) {
      errEl.textContent = "请粘贴至少 10 字教案正文，或点击右侧一键填入示范教案。";
      errEl.hidden = false;
      return;
    }
    if (inputMode === "upload" && !selectedFile) {
      errEl.textContent = "请先选择要上传的教案文档。";
      errEl.hidden = false;
      return;
    }

    var btn = document.getElementById("submitPlanBtn");
    btn.disabled = true;
    btn.textContent = "正在解析并执行六维批改…";
    if (stageLoader) stageLoader.setStep(0);

    window.TE_API.post("/api/lesson-plan-submissions", payload)
      .then(function (created) {
        var id = created.submission.id;
        if (inputMode === "upload" && selectedFile) {
          var fd = new FormData();
          fd.append("file", selectedFile);
          return window.TE_API.upload("/api/lesson-plan-submissions/" + id + "/file", fd).then(function () { return id; });
        }
        return id;
      })
      .then(function (id) {
        if (stageLoader) stageLoader.setStep(1);
        return window.TE_API.post("/api/lesson-plan-submissions/" + id + "/analyze", {}).then(function () { return id; });
      })
      .then(function (id) {
        if (stageLoader) stageLoader.setStep(2);
        return new Promise(function (resolve) {
          window.setTimeout(function () {
            if (stageLoader) stageLoader.finish();
            window.setTimeout(function () { resolve(id); }, 280);
          }, 260);
        });
      })
      .then(function (id) {
        window.location.href = "lesson-review-report.html?id=" + id;
      })
      .catch(function (err) {
        if (stageLoader) stageLoader.reset();
        errEl.textContent = err.message || "提交或分析失败，请检查输入。";
        errEl.hidden = false;
        btn.disabled = false;
        btn.textContent = "立即批改并生成六维报告";
      });
  });

  loadHistory();
})();
