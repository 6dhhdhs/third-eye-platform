/* =========================================================
 * 教案评价报告页（P-13）
 * 数据：GET  /api/lesson-plan-submissions/:id/report
 *       POST /api/lesson-plan-submissions/:id/reflection
 * ========================================================= */
(function initReviewReport() {
  "use strict";

  var submissionId = null;
  var submission = null;
  var report = null;

  function setText(id, value) {
    var node = document.getElementById(id);
    if (node) node.textContent = value;
  }

  function text(value) {
    return value == null ? "" : String(value);
  }

  var PRIORITY = {
    P0: { label: "优先修改", cls: "tag-red" },
    P1: { label: "建议优化", cls: "tag-sand" },
    P2: { label: "可选完善", cls: "tag-blue" },
  };

  function renderHeader() {
    var title = text(submission.planTitle).replace(/教学设计$/, "");
    setText("reportTitle", "教学设计评价报告：" + (title || "未命名教案"));
    document.title =
      (submission.planTitle || "教案评价报告") + " · 第三只眼";

    var dims = Array.isArray(report.dimensionResults)
      ? report.dimensionResults
      : [];
    var evidence = Array.isArray(report.textEvidence)
      ? report.textEvidence.length
      : 0;
    setText(
      "reportMeta",
      (submission.grade || "未选择") +
        "学段 · " +
        (submission.subject || "未填写") +
        " · 量表 " +
        (report.rubricVersion || "rule-v0") +
        " · " +
        dims.length +
        " 个维度 · 引用 " +
        evidence +
        " 处原文",
    );
    setText("reportDisclaimer", report.disclaimer || "");
    setText("rubricTag", "量表 " + (report.rubricVersion || "rule-v0"));
    setText("infoGrade", (submission.grade || "—") + " · " + (submission.subject || "—"));
    setText("infoTopic", submission.lessonTitle || "—");
    setText("infoTime", submission.createdAt || "—");
    setText(
      "infoVersion",
      "v" + (submission.version || 1) + " · " + (submission.charCount || 0) + " 字",
    );
    setText("infoRubric", report.rubricVersion || "rule-v0");
    setText(
      "infoMethod",
      report.simulated ? "规则引擎 · 未调用外部 AI" : "AI 模型辅助诊断",
    );

    var reviseHref = "lesson-review.html?revise=" + submission.id;
    var reviseTop = document.getElementById("reviseBtnTop");
    var reviseSide = document.getElementById("reviseBtnSide");
    if (reviseTop) reviseTop.href = reviseHref;
    if (reviseSide) reviseSide.href = reviseHref;
  }

  function renderStats() {
    var dims = Array.isArray(report.dimensionResults)
      ? report.dimensionResults
      : [];
    var covered = dims.filter(function (item) {
      return item.score != null;
    }).length;
    var total = report.totalScore;

    setText("totalScore", total == null ? "—" : String(total));
    setText(
      "totalScoreNote",
      total == null ? "关键维度缺少证据，暂不给总分" : "按六维加权计算",
    );
    setText("dimsCovered", String(covered));
    setText(
      "dimsCoveredNote",
      covered === dims.length ? "全部维度均有证据" : "部分维度信息不足",
    );
    setText(
      "evidenceCount",
      String(Array.isArray(report.textEvidence) ? report.textEvidence.length : 0),
    );
    var suggestions = Array.isArray(report.suggestions) ? report.suggestions : [];
    setText("suggestionCount", String(suggestions.length));
    setText("adviceCountTag", suggestions.length + " 条建议");
    setText(
      "suggestionNote",
      suggestions.length ? "按优先级排序" : "未发现需要修改的项",
    );
  }

  function renderDimensions() {
    var host = document.getElementById("dimList");
    if (!host) return;
    host.innerHTML = "";
    var dims = Array.isArray(report.dimensionResults)
      ? report.dimensionResults
      : [];
    if (dims.length === 0) {
      host.innerHTML = '<p class="muted">没有维度结果。</p>';
      return;
    }

    dims.forEach(function (dim) {
      var block = document.createElement("div");
      block.className = "dim";

      var row = document.createElement("div");
      row.className = "dim-row";
      var label = document.createElement("span");
      label.innerHTML =
        text(dim.label) + "<small>权重 " + text(dim.weight) + "%</small>";
      var score = document.createElement("b");
      score.textContent = dim.score == null ? "信息不足" : String(dim.score);
      if (dim.score == null) score.style.fontSize = "12px";
      row.appendChild(label);
      row.appendChild(score);

      var meter = document.createElement("div");
      meter.className = "meter";
      var bar = document.createElement("span");
      bar.style.width = (dim.score == null ? 0 : dim.score) + "%";
      meter.appendChild(bar);

      var hint = document.createElement("p");
      hint.className = "hint";
      hint.style.marginTop = "6px";
      if (dim.score == null) {
        hint.textContent =
          "未在正文中找到「" + dim.label + "」相关表述，本维度不计分，也不作为能力判断依据。";
      } else {
        var hits = Array.isArray(dim.hitKeywords) ? dim.hitKeywords : [];
        hint.textContent =
          "命中 " + hits.length + " 个要点：" + hits.join("、") + "。";
        if (dim.evidence) hint.textContent += " 原文：" + dim.evidence;
      }

      block.appendChild(row);
      block.appendChild(meter);
      block.appendChild(hint);
      host.appendChild(block);
    });
  }

  function feedback(message, tone) {
    window.TE.toast(
      tone === "success" ? "已记录反馈" : "已标记",
      message,
      tone || "info",
    );
  }

  function renderAdvice() {
    var host = document.getElementById("adviceList");
    if (!host) return;
    host.innerHTML = "";
    var suggestions = Array.isArray(report.suggestions) ? report.suggestions : [];
    if (suggestions.length === 0) {
      host.innerHTML =
        '<p class="muted" style="padding:6px 0">本次没有需要修改的建议，六个维度都已命中足够要点。</p>';
      return;
    }

    var marks = ["①", "②", "③", "④", "⑤", "⑥", "⑦", "⑧"];
    suggestions.forEach(function (item, index) {
      var priority = PRIORITY[item.priority] || PRIORITY.P2;

      var card = document.createElement("article");
      card.className =
        "advice " +
        (item.priority === "P0"
          ? "priority-1"
          : item.priority === "P1"
            ? "priority-2"
            : "priority-3");

      var meta = document.createElement("div");
      meta.className = "advice-meta";
      var pTag = document.createElement("span");
      pTag.className = "tag " + priority.cls;
      pTag.textContent = priority.label;
      var dTag = document.createElement("span");
      dTag.className = "tag tag-blue";
      dTag.textContent = item.dimension;
      meta.appendChild(pTag);
      meta.appendChild(dTag);

      var h3 = document.createElement("h3");
      h3.textContent = (marks[index] || index + 1 + ".") + " " + item.advice;

      var quote = document.createElement("p");
      quote.className = "quote";
      quote.textContent = item.evidence || "未在正文中找到对应原句。";
      var cite = document.createElement("cite");
      cite.textContent = "位置：全文检索 · " + item.dimension;
      quote.appendChild(cite);

      var actions = document.createElement("div");
      actions.style.display = "flex";
      actions.style.gap = "6px";
      actions.style.flexWrap = "wrap";

      var accurate = document.createElement("button");
      accurate.type = "button";
      accurate.className = "btn-ghost btn-sm";
      accurate.textContent = "准确";
      accurate.addEventListener("click", function () {
        feedback("感谢确认，反馈只用于改进评价质量。", "success");
      });

      var inaccurate = document.createElement("button");
      inaccurate.type = "button";
      inaccurate.className = "btn-ghost btn-sm";
      inaccurate.textContent = "不准确";
      inaccurate.addEventListener("click", function () {
        feedback("已记录反馈，请在教师复核时说明：引用不匹配 / 学科要求不适用 / 建议不可操作。");
      });

      actions.appendChild(accurate);
      actions.appendChild(inaccurate);

      card.appendChild(meta);
      card.appendChild(h3);
      card.appendChild(quote);
      card.appendChild(actions);
      host.appendChild(card);
    });
  }

  function renderMissing() {
    var host = document.getElementById("missingList");
    if (!host) return;
    host.innerHTML = "";
    var missing = Array.isArray(report.missingItems) ? report.missingItems : [];
    if (missing.length === 0) {
      var ok = document.createElement("div");
      ok.className = "row";
      var main = document.createElement("div");
      main.className = "row-main";
      var h3 = document.createElement("h3");
      h3.textContent = "六个维度都有可用证据";
      var p = document.createElement("p");
      p.textContent = "仍建议结合教材版本与课标要求人工核对。";
      main.appendChild(h3);
      main.appendChild(p);
      ok.appendChild(main);
      host.appendChild(ok);
      return;
    }
    missing.forEach(function (label) {
      var row = document.createElement("div");
      row.className = "row";
      var main = document.createElement("div");
      main.className = "row-main";
      var h3 = document.createElement("h3");
      h3.textContent = "缺少「" + label + "」相关表述";
      var p = document.createElement("p");
      p.textContent = "未在正文中找到关键词所在句子，本维度不计分，需教师人工确认。";
      var tag = document.createElement("span");
      tag.className = "tag tag-sand";
      tag.textContent = "信息不足";
      main.appendChild(h3);
      main.appendChild(p);
      main.appendChild(tag);
      row.appendChild(main);
      host.appendChild(row);
    });
  }

  function updateReflectionCount() {
    var input = document.getElementById("reflectionText");
    var count = document.getElementById("reflectionCount");
    if (input && count) count.textContent = String(input.value.length);
  }

  function bindReflection() {
    var input = document.getElementById("reflectionText");
    var status = document.getElementById("reflectionStatus");
    var button = document.getElementById("saveReflection");
    if (!input || !button) return;

    if (submission.selfReflection) {
      input.value = submission.selfReflection;
      if (status) {
        status.className = "tag tag-green";
        status.textContent = "已保存";
      }
    }
    updateReflectionCount();
    input.addEventListener("input", updateReflectionCount);

    button.addEventListener("click", function () {
      var content = input.value.trim();
      if (content.length < 10) {
        window.TE.toast(
          "反思太短",
          "请至少写 10 个字，说明你准备如何修改。",
          "error",
        );
        input.focus();
        return;
      }
      button.disabled = true;
      window.TE_API.post(
        "/api/lesson-plan-submissions/" + submissionId + "/reflection",
        { text: content },
      )
        .then(function (data) {
          submission = data.submission;
          if (status) {
            status.className = "tag tag-green";
            status.textContent = "已保存";
          }
          window.TE.toast("反思已保存", "已与本次报告关联。", "success");
        })
        .catch(function (error) {
          window.TE_API.toastError(error, "反思保存失败");
        })
        .then(function () {
          button.disabled = false;
        });
    });
  }

  function bindActions() {
    document.getElementById("exportBtn").addEventListener("click", function () {
      var payload = {
        submission: submission,
        report: report,
      };
      var blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = "lesson-plan-report-" + submissionId + ".json";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      window.TE.toast("已导出 JSON", "包含提交信息与本次报告。", "success");
    });

    var requestReview = document.getElementById("requestReview");
    if (requestReview) {
      requestReview.addEventListener("click", function () {
        window.TE.confirm({
          title: "申请教师复核？",
          message:
            "申请后，经你授权的指导教师可查看这份教案与本报告，并补充人工意见；可随时撤回授权。",
          confirmText: "发送申请",
        }).then(function (ok) {
          if (!ok) return;
          window.TE.toast(
            "已提交复核申请（演示）",
            "教师意见会单独展示，不会改写规则建议原文。",
            "success",
          );
        });
      });
    }
  }

  function apply(data) {
    submission = data.submission;
    report = data.report;
    if (!submission || !report) throw new Error("报告不存在。");
    renderHeader();
    renderStats();
    renderDimensions();
    renderAdvice();
    renderMissing();
    bindReflection();
    bindActions();
  }

  function load(id) {
    submissionId = id;
    window.TE_API.get("/api/lesson-plan-submissions/" + id + "/report")
      .then(apply)
      .catch(function (error) {
        setText("reportTitle", "报告加载失败");
        setText("reportMeta", "请返回历史版本，确认该教案已完成分析。");
        window.TE_API.toastError(error, "报告加载失败");
      });
  }

  function boot() {
    var wanted = Number(window.TE.param("id"));
    if (wanted) {
      load(wanted);
      return;
    }
    window.TE_API.get("/api/lesson-plans", { page: 1, limit: 10 })
      .then(function (data) {
        var items = data.items || [];
        var completed = items.filter(function (item) {
          return item.status === "completed";
        })[0];
        var target = completed || items[0];
        if (!target) {
          setText("reportTitle", "还没有评价报告");
          setText("reportMeta", "先去提交一份教案。");
          return;
        }
        load(target.id);
      })
      .catch(function (error) {
        window.TE_API.toastError(error, "报告加载失败");
      });
  }

  boot();
})();
