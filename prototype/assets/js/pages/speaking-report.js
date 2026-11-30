/* =========================================================
 * AI 说课评价报告 · 服务器真实数据优先 + 示例视图兼容
 * 数据：GET /api/speaking-submissions/:id
 * ========================================================= */
(function initSpeakingReport() {
  "use strict";

  var liveData = null;

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderLiveBanner(data) {
    var host = document.getElementById("speakingLiveSummary");
    if (!host || !data || !data.submission || !data.report) return;
    liveData = data;
    var sub = data.submission;
    var rep = data.report;

    var dimsHtml = (rep.dimensions || [])
      .map(function (dim) {
        return (
          '<div class="rounded-xl border border-outline-variant/60 bg-surface-container-low p-3">' +
          '<div class="flex items-center justify-between font-label-sm">' +
          '<span class="font-medium text-on-surface">' +
          esc(dim.label) +
          ' <small class="text-outline">(' +
          Number(dim.weight) +
          "%)</small></span>" +
          '<b class="text-primary">' +
          Number(dim.score) +
          " 分</b></div>" +
          '<div class="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-container-high">' +
          '<div class="h-full rounded-full bg-primary" style="width:' +
          Math.min(100, Number(dim.score)) +
          '%"></div></div>' +
          '<p class="mt-1.5 font-label-sm text-on-surface-variant">' +
          esc(dim.note || "") +
          "</p></div>"
        );
      })
      .join("");

    var advHtml = (rep.suggestions || [])
      .map(function (s) {
        return (
          '<li class="font-body-sm text-on-surface-variant">• <b class="text-primary">[' +
          esc(s.dimension) +
          "]</b> " +
          esc(s.advice) +
          "</li>"
        );
      })
      .join("");

    var videoBlock = sub.videoUrl
      ? '<div class="mt-4 overflow-hidden rounded-xl border border-outline-variant/60 bg-[#0F1C24]">' +
        '<div class="flex items-center justify-between border-b border-white/10 px-4 py-2 text-[12px] text-white/80">' +
        '<span>本人上传说课实录回放 · ' + esc(sub.videoName || "说课视频") + '</span>' +
        '<span class="tabular">' + Math.floor((sub.durationSeconds || 0) / 60) + ":" + String((sub.durationSeconds || 0) % 60).padStart(2, "0") + "</span></div>" +
        '<video controls playsinline preload="metadata" class="aspect-video w-full max-h-[380px] bg-black object-contain" src="' +
        esc(window.TE_AUTH && window.TE_AUTH.resolveAssetUrl ? window.TE_AUTH.resolveAssetUrl(sub.videoUrl) : sub.videoUrl) +
        '"></video></div>'
      : "";

    host.hidden = false;
    host.innerHTML =
      '<section class="mb-4 rounded-2xl border border-primary/25 bg-surface-container-lowest p-6 shadow-card">' +
      '<div class="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant/60 pb-4">' +
      "<div>" +
      '<span class="inline-flex items-center gap-1 rounded-full bg-tertiary-fixed/70 px-2.5 py-0.5 font-label-sm font-medium text-tertiary">真实服务器入库记录 #' +
      sub.id +
      "</span>" +
      '<h2 class="mt-1.5 font-headline-md text-headline-md font-bold text-primary">' +
      esc(sub.topic) +
      "</h2>" +
      '<p class="mt-1 font-label-sm text-on-surface-variant">' +
      esc(sub.subject) +
      (sub.mentor ? " · 指导教师：" + esc(sub.mentor) : "") +
      " · 提交于 " +
      esc(String(sub.createdAt || "").slice(0, 16)) +
      "</p></div>" +
      '<div class="text-right">' +
      '<div class="font-headline-lg text-headline-lg font-bold text-accent">' +
      esc(rep.totalScore) +
      ' <small class="text-sm font-normal text-outline">/ 100</small></div>' +
      '<span class="font-label-sm font-semibold text-primary">' +
      esc(rep.level) +
      "</span></div></div>" +
      videoBlock +
      '<div class="mt-4 grid gap-3 md:grid-cols-5">' +
      dimsHtml +
      "</div>" +
      (advHtml
        ? '<div class="mt-4 rounded-xl bg-surface-container-low p-4"><p class="mb-1.5 font-label-md font-semibold text-primary">优先改进建议</p><ul class="flex flex-col gap-1">' +
          advHtml +
          "</ul></div>"
        : "") +
      '<p class="mt-3 font-label-sm text-outline">' +
      esc(rep.disclaimer || "") +
      "</p></section>";
  }

  /* 1. 说课结构分段：点击跳转对应片段 */
  window.updateCurrentSegment = function (range) {
    window.TE.toast(
      "已定位到片段 " + range,
      "播放器与转写文本将同步跳转。",
      "info",
    );
  };

  /* 2. 下载报告（已接入真实 JSON 导出） */
  var downloadBtn = document.querySelector("[data-download-report]");
  if (downloadBtn) {
    downloadBtn.addEventListener("click", function () {
      if (liveData) {
        var blob = new Blob([JSON.stringify(liveData, null, 2)], {
          type: "application/json",
        });
        var url = URL.createObjectURL(blob);
        var a = document.createElement("a");
        a.href = url;
        a.download = "speaking-report-" + liveData.submission.id + ".json";
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        window.TE.toast("报告已导出", "已下载本次说课五维诊断 JSON 报告。", "success");
        return;
      }
      window.TE.toast(
        "当前为示例报告",
        "提交一次真实说课后即可导出个人诊断报告文件。",
        "info",
      );
    });
  }

  /* 3. 同侪互评 */
  document.querySelectorAll('[data-feature="peer"]').forEach(function (link) {
    link.addEventListener("click", function (e) {
      e.preventDefault();
      window.TE.toast(
        "同侪互评属 P1 规划",
        "首期仅提供本人与指导教师可见的诊断报告。",
        "info",
      );
    });
  });

  /* 4. 加载服务器说课报告 */
  function boot() {
    if (!window.TE_API || !window.TE_AUTH || !window.TE_AUTH.getToken()) return;
    var wanted = Number(window.TE.param("id"));
    if (wanted) {
      window.TE_API.get("/api/speaking-submissions/" + wanted)
        .then(renderLiveBanner)
        .catch(function (error) {
          window.TE_API.toastError(error, "说课报告加载失败");
        });
      return;
    }
    window.TE_API.get("/api/speaking-submissions")
      .then(function (data) {
        var latest = data && data.items && data.items[0];
        if (!latest) return;
        return window.TE_API.get("/api/speaking-submissions/" + latest.id).then(
          renderLiveBanner,
        );
      })
      .catch(function () {
        /* 保持示例视图 */
      });
  }

  boot();
})();
