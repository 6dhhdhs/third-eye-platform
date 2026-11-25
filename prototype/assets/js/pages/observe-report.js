/* =========================================================
 * 观察能力报告（服务器版）
 * 数据：GET /api/observation-tasks/:id/report
 *       GET /api/observation-tasks/:id （任务信息与评课正文）
 * ========================================================= */
(function initObservationReport() {
  "use strict";

  var taskId = null;
  var task = null;
  var review = null;
  var report = null;
  var consistency = null;
  var annotations = [];
  var referencedIds = [];

  function pad(n) {
    return String(n).padStart(2, "0");
  }

  function clock(seconds) {
    var total = Math.max(0, Math.round(Number(seconds) || 0));
    return Math.floor(total / 60) + ":" + pad(total % 60);
  }

  function text(value) {
    return value == null ? "" : String(value);
  }

  function setText(id, value) {
    var node = document.getElementById(id);
    if (node) node.textContent = value;
  }

  function setScore(prefix, value) {
    setText(prefix + "Value", value == null ? "—" : String(value));
    var bar = document.getElementById(prefix + "Bar");
    if (bar) bar.style.width = (value == null ? 0 : value) + "%";
  }

  function levelOf(score) {
    if (score == null) return "证据不足，暂不评分";
    if (score >= 85) return "优秀档";
    if (score >= 70) return "良好档";
    if (score >= 60) return "合格档";
    return "待加强档";
  }

  function average(values) {
    var list = values.filter(function (item) {
      return typeof item === "number" && !Number.isNaN(item);
    });
    if (!list.length) return null;
    var sum = list.reduce(function (a, b) {
      return a + b;
    }, 0);
    return Math.round(sum / list.length);
  }

  function emptyRow(message) {
    var p = document.createElement("p");
    p.className = "muted";
    p.style.padding = "6px 0";
    p.textContent = message;
    return p;
  }

  function renderHeader() {
    var title = task ? task.title : "课堂观察能力报告";
    setText("reportTitle", "课堂观察能力报告");
    document.title = title + " · 观察能力报告 · 第三只眼";
    setText(
      "reportTaskSubject",
      task
        ? task.subject + " · " + title
        : "任务 #" + (taskId || "—"),
    );
    setText(
      "reportSubmittedAt",
      report && report.generatedAt
        ? "生成于 " + text(report.generatedAt)
        : "规则生成报告",
    );
    setText("rubricTag", report ? report.rubricVersion || "规则引擎" : "规则引擎");

    var parts = [];
    if (annotations.length)
      parts.push("基于 " + annotations.length + " 项时间戳标注");
    if (report && report.evidence && report.evidence.referencedCount)
      parts.push("引用 " + report.evidence.referencedCount + " 条证据");
    parts.push("理论框架：Professional Vision（注意 / 推理 / 表述）");
    setText("reportSummary", parts.join(" · "));

    var retry = document.getElementById("retryLink");
    if (retry && taskId)
      retry.href = "observe-workbench.html?id=" + taskId;
    var nextRetry = document.getElementById("nextRetryLink");
    if (nextRetry && taskId)
      nextRetry.href = "observe-workbench.html?id=" + taskId;
  }

  function renderStats() {
    if (!report) return;
    var overall = average([
      report.noticingScore,
      report.reasoningScore,
      report.expressingScore,
    ]);
    setText("overallScore", overall == null ? "—" : String(overall));
    setText("overallLevel", levelOf(overall));

    var evidence = report.evidence || {};
    setText("annotationCount", String(annotations.length));
    setText(
      "annotationTypeNote",
      evidence.typeCount
        ? "覆盖 " + evidence.typeCount + " 类教学事件"
        : "暂无标注",
    );
    setText(
      "referencedCount",
      String(evidence.referencedCount == null ? referencedIds.length : evidence.referencedCount),
    );
    var advice = Array.isArray(report.improvements) ? report.improvements.length : 0;
    setText("adviceCount", String(advice));
    setText(
      "adviceNote",
      advice === 0 ? "未发现明显短板" : "来自当前提交内容",
    );
  }

  function renderDimensions() {
    if (!report) return;
    var evidence = report.evidence || {};
    setScore("noticing", report.noticingScore);
    setScore("reasoning", report.reasoningScore);
    setScore("expressing", report.expressingScore);

    setText(
      "noticingHint",
      report.noticingScore == null
        ? "标注数量不足，无法评估课堂注意；建议至少记录 1 条可复核事件。"
        : "记录了 " +
            annotations.length +
            " 条标注，覆盖 " +
            (evidence.typeCount || 0) +
            " 类教学事件。标注越多、类型越全，注意维度越稳。",
    );

    var stamps = Array.isArray(evidence.timestamps) ? evidence.timestamps.length : 0;
    setText(
      "reasoningHint",
      report.reasoningScore == null
        ? "评课未引用标注，推理维度暂不评分；把判断落到具体时间点后再提交。"
        : "评课引用了 " +
            text(evidence.referencedCount || 0) +
            " 条标注，正文出现 " +
            stamps +
            " 个 mm:ss 时间戳。",
    );

    var lengths = review
      ? [review.factText, review.analysisText, review.suggestionText].map(
          function (value) {
            return [...text(value)].length;
          },
        )
      : [];
    setText(
      "expressingHint",
      review
        ? "事实 / 解释 / 建议三段篇幅为 " + lengths.join(" / ") + " 字。"
        : "未能读取评课正文，表述维度按提交时的快照计分。",
    );
  }

  function renderConsistency() {
    var data = consistency || {};
    var levelTag = document.getElementById("kappaLevelTag");
    if (levelTag) {
      levelTag.textContent = data.level || "待多人协作";
      levelTag.className =
        "tag " +
        (data.available && data.averageKappa >= 0.61
          ? "tag-green"
          : data.available
            ? "tag-blue"
            : "tag-grey");
    }
    setText(
      "kappaValue",
      data.averageKappa == null ? "—" : String(data.averageKappa),
    );
    setText("kappaLevelText", data.level || "Landis & Koch 标准");
    setText(
      "kappaPo",
      data.averageObservedAgreement == null
        ? "—"
        : Math.round(data.averageObservedAgreement * 100) + "%",
    );
    setText(
      "kappaPe",
      data.averageExpectedAgreement == null
        ? "—"
        : Math.round(data.averageExpectedAgreement * 100) + "%",
    );
    setText("kappaPeers", String(data.peerCount || 0));
    setText(
      "kappaSummary",
      data.summary ||
        "同课例多名观察者完成打点后，将自动展示 Cohen's Kappa 一致性系数。",
    );

    var host = document.getElementById("kappaPairs");
    if (!host) return;
    host.innerHTML = "";
    var pairs = Array.isArray(data.pairs) ? data.pairs : [];
    pairs.forEach(function (pair) {
      var row = document.createElement("div");
      row.className = "row";
      var main = document.createElement("div");
      main.className = "row-main";
      var h3 = document.createElement("h3");
      h3.textContent =
        pair.label +
        " · κ = " +
        (pair.kappa == null ? "—" : pair.kappa) +
        "（" +
        pair.level +
        "）";
      var p = document.createElement("p");
      var detail =
        "活跃时间窗对齐 " +
        pair.matchedWindows +
        " / " +
        pair.totalWindows +
        " 个（Po " +
        (pair.observedAgreement == null
          ? "—"
          : Math.round(pair.observedAgreement * 100) + "%") +
        "）";
      if (Array.isArray(pair.disagreements) && pair.disagreements.length > 0) {
        var firstDiff = pair.disagreements[0];
        detail +=
          " · 主要分歧示例：" +
          firstDiff.time +
          "（本人：" +
          firstDiff.mine +
          " / 同伴：" +
          firstDiff.peer +
          "）";
      }
      p.textContent = detail;
      main.appendChild(h3);
      main.appendChild(p);
      row.appendChild(main);
      host.appendChild(row);
    });
  }

  function renderEvidence() {
    var host = document.getElementById("evidenceList");
    if (!host) return;
    host.innerHTML = "";
    setText("evidenceCount", "共 " + annotations.length + " 项");

    if (annotations.length === 0) {
      host.appendChild(emptyRow("本次提交没有标注记录。"));
      return;
    }

    var referenced = referencedIds.map(Number);
    annotations.forEach(function (annotation) {
      var isCited = referenced.indexOf(Number(annotation.id)) >= 0;

      var card = document.createElement("article");
      card.className = "evidence";

      var head = document.createElement("div");
      head.className = "evidence-head";
      var tags = document.createElement("div");
      tags.className = "tags";

      var stamp = document.createElement("a");
      stamp.className = "stamp " + (isCited ? "red" : "ghost");
      stamp.href = "observe-workbench.html?id=" + taskId + "#t=" + annotation.videoSecond;
      stamp.innerHTML =
        '<span class="material-symbols-outlined">play_circle</span>' +
        clock(annotation.videoSecond);

      var cat = document.createElement("span");
      cat.className = "tag tag-blue";
      cat.textContent = annotation.eventType;
      tags.appendChild(stamp);
      tags.appendChild(cat);

      var state = document.createElement("span");
      state.className = isCited ? "tag tag-green" : "tag tag-grey";
      state.textContent = isCited ? "已引用到评课稿" : "未引用";

      head.appendChild(tags);
      head.appendChild(state);

      var body = document.createElement("p");
      body.textContent = annotation.factText;

      var foot = document.createElement("div");
      foot.className = "evidence-foot";
      var note = document.createElement("span");
      note.textContent = annotation.interpretation
        ? "初步解释：" + annotation.interpretation
        : "标注 #" + annotation.id;
      foot.appendChild(note);

      card.appendChild(head);
      card.appendChild(body);
      card.appendChild(foot);
      host.appendChild(card);
    });
  }

  function renderList(hostId, items, emptyMessage) {
    var host = document.getElementById(hostId);
    if (!host) return;
    host.innerHTML = "";
    if (!Array.isArray(items) || items.length === 0) {
      host.appendChild(emptyRow(emptyMessage));
      return;
    }
    items.forEach(function (item) {
      var row = document.createElement("div");
      row.className = "row";
      var main = document.createElement("div");
      main.className = "row-main";
      var p = document.createElement("p");
      p.style.fontSize = "12px";
      p.style.color = "#2c4352";
      p.textContent = item;
      main.appendChild(p);
      row.appendChild(main);
      host.appendChild(row);
    });
  }

  function renderAdvice() {
    var host = document.getElementById("adviceList");
    if (!host) return;
    host.innerHTML = "";
    var list = report && Array.isArray(report.improvements) ? report.improvements : [];
    var marks = ["①", "②", "③", "④", "⑤"];
    if (list.length === 0) {
      host.appendChild(
        emptyRow("当前提交没有触发明显短板，可继续增加标注类型或补足篇幅。"),
      );
      return;
    }
    list.slice(0, 5).forEach(function (item, index) {
      var card = document.createElement("article");
      card.className = "advice priority-3";
      var h3 = document.createElement("h3");
      h3.textContent = (marks[index] || index + 1 + ".") + " " + item;
      card.appendChild(h3);
      host.appendChild(card);
    });
  }

  function showError(message) {
    var content = document.getElementById("reportContent");
    var errorBox = document.getElementById("reportError");
    if (content) content.hidden = true;
    if (errorBox) errorBox.hidden = false;
    setText("reportErrorText", message);
    var action = document.getElementById("reportErrorAction");
    if (action && taskId) {
      action.href = "observe-workbench.html?id=" + taskId;
      action.textContent = "回到观察工作台";
    }
  }

  function loadReport(id) {
    taskId = id;
    return Promise.all([
      window.TE_API.get("/api/observation-tasks/" + id + "/report"),
      window.TE_API.get("/api/observation-tasks/" + id),
    ])
      .then(function (results) {
        var reportData = results[0];
        var detail = results[1];
        report = reportData.report || null;
        consistency = reportData.consistency || null;
        annotations = reportData.annotations || [];
        referencedIds = (reportData.annotationIds || []).map(Number);
        task = detail.task || null;
        review = detail.review || null;

        var sourceTag = document.getElementById("reportSourceTag");
        if (sourceTag && report) {
          sourceTag.textContent =
            report.generatedFrom === "ai"
              ? "AI 模型诊断"
              : "规则生成 · 演示结果";
          sourceTag.className =
            "tag " + (report.generatedFrom === "ai" ? "tag-green" : "tag-sand");
        }

        document.getElementById("reportBody").setAttribute("aria-busy", "false");
        renderHeader();
        renderStats();
        renderDimensions();
        renderConsistency();
        renderEvidence();
        renderList(
          "strengthList",
          report && report.strengths,
          "本次未触发优势项，可继续积累标注与引用。",
        );
        renderList(
          "improvementList",
          report && report.improvements,
          "本次没有明显短板。",
        );
        renderAdvice();
      })
      .catch(function (error) {
        document.getElementById("reportBody").setAttribute("aria-busy", "false");
        showError(
          error && error.message
            ? error.message
            : "报告加载失败，请稍后重试。",
        );
        if (!window.TE_API.isNetworkError(error)) {
          window.TE_API.toastError(error, "报告加载失败");
        }
      });
  }

  function boot() {
    var wanted = Number(window.TE.param("id"));
    if (wanted) {
      loadReport(wanted);
      return;
    }
    window.TE_API.get("/api/observation-tasks")
      .then(function (data) {
        var items = data.items || [];
        var submitted = items.filter(function (item) {
          return item.reviewStatus === "submitted";
        })[0];
        var first = submitted || items[0];
        if (!first) {
          showError("暂无观察任务。请先完成一次课堂观察并提交评课。");
          return;
        }
        loadReport(first.id);
      })
      .catch(function (error) {
        showError("观察任务加载失败，请检查后端服务是否启动。");
        window.TE_API.toastError(error, "观察任务加载失败");
      });
  }

  boot();
})();
