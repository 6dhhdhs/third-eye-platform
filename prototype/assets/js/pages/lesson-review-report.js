(function initPlanReport() {
  "use strict";
  var subId = window.TE.param("id");

  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function render(data) {
    var sub = data.submission;
    var rep = data.report;
    var fb = data.teacherFeedback;

    document.getElementById("reportTitle").textContent = sub.planTitle;
    document.getElementById("reportMeta").textContent =
      sub.grade + sub.subject + " · v" + sub.version + " · " + sub.charCount + " 字 · " +
      (rep.simulated ? "规则引擎参考估算" : "AI 模型辅助诊断");
    document.getElementById("reviseBtn").href = "lesson-review.html?revise=" + sub.id;

    document.getElementById("totalScore").textContent = rep.totalScore == null ? "信息不足" : rep.totalScore + " 分";
    document.getElementById("ntceScore").textContent = rep.ntceScore35 == null ? "—" : rep.ntceScore35 + " / 35";
    var dims = rep.dimensionResults || [];
    var covered = dims.filter(function (d) { return d.score != null; }).length;
    document.getElementById("dimsCovered").textContent = covered + " / " + dims.length;
    document.getElementById("sugCount").textContent = String((rep.suggestions || []).length) + " 条";
    document.getElementById("disclaimerBox").textContent = rep.disclaimer || "";

    if (fb) {
      document.getElementById("teacherFbCard").hidden = false;
      document.getElementById("teacherFbTitle").textContent = (fb.teacherName || "指导教师") + " · 人工复核评语";
      document.getElementById("teacherFbScore").textContent = fb.score != null ? "复核 " + fb.score + " 分" : "已复核";
      document.getElementById("teacherFbComment").textContent = fb.comment || "";
    }

    document.getElementById("dimList").innerHTML = dims.map(function (d) {
      var pct = d.score == null ? 0 : d.score;
      var scoreText = d.score == null ? "信息不足" : d.score + " 分";
      var barColor = d.score == null ? "bg-slate-300" : pct >= 80 ? "bg-tertiary" : "bg-accent";
      return (
        '<div class="rounded-2xl bg-[#F8F9FB] p-4">' +
        '<div class="flex items-center justify-between text-[13.5px]">' +
        '<span class="font-semibold text-primary">' + esc(d.label) + ' <span class="font-normal text-outline">(' + d.weight + '%)</span></span>' +
        '<span class="tabular font-bold ' + (d.score == null ? "text-error" : "text-primary") + '">' + esc(scoreText) + "</span></div>" +
        '<div class="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/70"><div class="h-full rounded-full ' + barColor + '" style="width:' + pct + '%"></div></div>' +
        '<div class="mt-2.5 text-[12.5px] leading-relaxed text-on-surface-variant">' +
        (d.evidence ? '<b class="text-primary">原文依据：</b>“' + esc(d.evidence) + '”' : '<span class="text-error">未检索到对应段落，建议补充具体设计。</span>') +
        "</div></div>"
      );
    }).join("");

    var sugs = rep.suggestions || [];
    document.getElementById("adviceList").innerHTML = sugs.length
      ? sugs.map(function (s) {
          var badge = s.priority === "P0" ? "bg-error-container text-error" : "bg-accent-soft text-accent";
          return (
            '<div class="rounded-2xl bg-[#F8F9FB] p-4 text-[13px]">' +
            '<div class="flex items-center justify-between gap-2"><span class="font-semibold text-primary">' + esc(s.dimension) + '</span>' +
            '<span class="rounded-full px-2.5 py-0.5 text-[11px] font-semibold ' + badge + '">' + (s.priority === "P0" ? "优先修改" : "建议优化") + "</span></div>" +
            '<p class="mt-2 leading-relaxed text-slate-700">' + esc(s.advice) + "</p>" +
            (s.evidence ? '<p class="mt-1.5 text-[11.5px] text-outline">依据：' + esc(s.evidence) + "</p>" : "") +
            "</div>"
          );
        }).join("")
      : '<p class="py-4 text-[13.5px] font-semibold text-tertiary">各维度表现都很完整，可以直接用于考场演练！</p>';

    if (sub.selfReflection) {
      document.getElementById("reflectionText").value = sub.selfReflection;
      document.getElementById("refStatus").textContent = "已保存";
    }

    // 挂载前后对比滑杆（07-rm09-04）
    var cmpSec = document.getElementById("compareSection");
    var cmpHost = document.getElementById("compareSliderHost");
    if (cmpSec && cmpHost && dims.length && window.XX_UI && window.XX_UI.mountCompareSlider) {
      cmpSec.hidden = false;
      var curScore = rep.totalScore == null ? 68 : Math.round(rep.totalScore);
      var targetScore = Math.min(96, Math.max(curScore + 8, 88));
      var top4 = dims.slice(0, 4);
      window.XX_UI.mountCompareSlider(
        cmpHost,
        {
          badge: "当前版本 · v" + sub.version,
          score: rep.totalScore == null ? "信息不足" : String(curScore),
          scoreUnit: rep.totalScore == null ? "" : "分（折合 " + (rep.ntceScore35 || "—") + " / 35）",
          summary: "当前已识别 " + covered + " / " + dims.length + " 个核心维度，共有 " + sugs.length + " 项待优化细节。",
          dims: top4.map(function (d) {
            var p = d.score == null ? 30 : Math.round(d.score);
            return { label: d.label, val: d.score == null ? "缺项" : p + " 分", pct: p };
          }),
        },
        {
          badge: "修订后预期 · v" + (Number(sub.version || 1) + 1),
          score: String(targetScore),
          scoreUnit: "分（预计 " + ((targetScore * 35) / 100).toFixed(1) + " / 35）",
          summary: "按右侧优先建议补全素养目标、分层上机任务与评价量规后的考场高分预期。",
          dims: top4.map(function (d) {
            var base = d.score == null ? 55 : Math.round(d.score);
            var boosted = Math.min(96, Math.max(base + 10, 88));
            return { label: d.label, val: boosted + " 分 ↑", pct: boosted };
          }),
        }
      );
    }
  }

  function load() {
    if (!subId) {
      window.TE_API.get("/api/lesson-plans?limit=1").then(function (list) {
        if (list.items && list.items[0]) {
          subId = list.items[0].id;
          return window.TE_API.get("/api/lesson-plan-submissions/" + subId + "/report").then(render);
        }
      });
      return;
    }
    window.TE_API.get("/api/lesson-plan-submissions/" + subId + "/report").then(render).catch(function (err) {
      window.TE.toast("加载报告失败", err.message, "error");
    });
  }

  document.getElementById("saveReflectionBtn").addEventListener("click", function () {
    var text = document.getElementById("reflectionText").value.trim();
    if (text.length < 10) {
      window.TE.toast("反思字数不足", "请至少写 10 个字说明你的修改计划。", "info");
      return;
    }
    window.TE_API.post("/api/lesson-plan-submissions/" + subId + "/reflection", { text: text })
      .then(function () {
        document.getElementById("refStatus").textContent = "已保存 ✓";
        window.TE.toast("反思已保存", "今日打卡资格已解锁！", "success");
      })
      .catch(function (err) { window.TE.toast("保存失败", err.message, "error"); });
  });

  load();
})();
