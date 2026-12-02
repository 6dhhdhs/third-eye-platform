(function initSpeakingReport() {
  "use strict";
  var id = window.TE.param("id");

  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function render(data) {
    var sub = data.submission;
    var rep = data.report;
    var fb = data.teacherFeedback;

    document.getElementById("reportTopic").textContent = sub.topic;
    document.getElementById("reportMeta").textContent =
      sub.subject + " · " + (sub.mode === "structured" ? "结构化问答" : "10 分钟无生试讲") + " · " + String(sub.createdAt || "").slice(0, 16);

    document.getElementById("totalScore").textContent = rep.totalScore == null ? "—" : rep.totalScore + " 分";
    document.getElementById("levelTag").textContent = rep.level || "—";

    var dur = Number(sub.durationSeconds || 0);
    if (dur > 0) {
      document.getElementById("durationText").textContent = Math.floor(dur / 60) + " 分 " + (dur % 60) + " 秒";
      if (sub.mode !== "structured" && dur > 600) {
        document.getElementById("timingNote").innerHTML = '<span class="font-semibold text-error">⚠ 已超 10 分钟考场超时红线</span>';
      } else if (sub.mode !== "structured" && dur >= 420 && dur <= 600) {
        document.getElementById("timingNote").innerHTML = '<span class="font-semibold text-tertiary">✓ 命中 7–10 分钟黄金节奏</span>';
      }
    } else {
      document.getElementById("durationText").textContent = "仅文字讲稿";
    }

    document.getElementById("sugCount").textContent = (rep.suggestions || []).length + " 条";
    document.getElementById("disclaimerBox").textContent = rep.disclaimer || "";

    if (sub.videoUrl) {
      var vUrl = sub.videoUrl.indexOf("/uploads/") === 0 ? window.TE_AUTH.API_BASE + sub.videoUrl : sub.videoUrl;
      document.getElementById("videoCard").hidden = false;
      document.getElementById("replayVideo").src = vUrl;
    }

    if (fb) {
      document.getElementById("teacherFbCard").hidden = false;
      document.getElementById("teacherFbTitle").textContent = (fb.teacherName || "指导教师") + " · 考官人工复核";
      document.getElementById("teacherFbScore").textContent = fb.score != null ? "复核 " + fb.score + " 分" : "已点评";
      document.getElementById("teacherFbComment").textContent = fb.comment || "";
    }

    document.getElementById("dimList").innerHTML = (rep.dimensions || []).map(function (d) {
      var barColor = d.score >= 85 ? "bg-tertiary" : "bg-accent";
      return (
        '<div class="rounded-2xl bg-[#F8F9FB] p-4">' +
        '<div class="flex items-center justify-between text-[13.5px]">' +
        '<span class="font-semibold text-primary">' + esc(d.label) + ' <span class="font-normal text-outline">(' + d.weight + '%)</span></span>' +
        '<span class="tabular font-bold text-primary">' + d.score + " 分</span></div>" +
        '<div class="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/70"><div class="h-full rounded-full ' + barColor + '" style="width:' + d.score + '%"></div></div>' +
        '<p class="mt-2.5 text-[12.5px] leading-relaxed text-on-surface-variant">' + esc(d.note || "") + "</p></div>"
      );
    }).join("");

    var sugs = rep.suggestions || [];
    document.getElementById("adviceList").innerHTML = sugs.length
      ? sugs.map(function (s) {
          var badge = s.priority === "P0" ? "bg-error-container text-error" : "bg-accent-soft text-accent";
          return (
            '<div class="rounded-2xl bg-[#F8F9FB] p-4 text-[13px]">' +
            '<div class="flex items-center justify-between gap-2"><span class="font-semibold text-primary">' + esc(s.dimension) + '</span>' +
            '<span class="rounded-full px-2.5 py-0.5 text-[11px] font-semibold ' + badge + '">' + (s.priority === "P0" ? "优先改进" : "建议优化") + "</span></div>" +
            '<p class="mt-2 leading-relaxed text-slate-700">' + esc(s.advice) + "</p></div>"
          );
        }).join("")
      : '<p class="py-4 text-[13.5px] font-semibold text-tertiary">试讲结构与时长控制都很出色，继续保持考场状态！</p>';
  }

  if (!id) {
    window.TE_API.get("/api/speaking-submissions").then(function (list) {
      if (list.items && list.items[0]) {
        return window.TE_API.get("/api/speaking-submissions/" + list.items[0].id).then(render);
      }
    });
  } else {
    window.TE_API.get("/api/speaking-submissions/" + id).then(render).catch(function (err) {
      window.TE.toast("加载报告失败", err.message, "error");
    });
  }
})();
