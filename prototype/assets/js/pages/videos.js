/* =========================================================
 * 第三只眼 · 教学视频素材库（学习端）
 * 数据：GET /api/videos · POST /api/videos/:id/watch
 * ========================================================= */
(function initVideoLibrary() {
  "use strict";

  var player = document.getElementById("libVideoPlayer");
  var activeTitle = document.getElementById("activeVideoTitle");
  var activeDesc = document.getElementById("activeVideoDesc");
  var activeTags = document.getElementById("activeVideoTags");
  var activeDuration = document.getElementById("activeVideoDuration");
  var activeCredit = document.getElementById("activeVideoCredit");
  var subjectChips = document.getElementById("subjectChips");
  var categoryChips = document.getElementById("categoryChips");
  var videoGrid = document.getElementById("videoGrid");
  var videoCountLabel = document.getElementById("videoCountLabel");
  var searchInput = document.getElementById("videoSearchInput");

  var state = {
    items: [],
    activeId: null,
    subject: "",
    category: "",
    q: "",
    watchedSent: {},
  };

  function esc(v) {
    return String(v == null ? "" : v)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatDuration(sec) {
    var total = Math.max(0, Math.round(Number(sec) || 0));
    var m = Math.floor(total / 60);
    var s = String(total % 60).padStart(2, "0");
    return m + ":" + s;
  }

  function mediaUrl(raw) {
    if (!raw) return "";
    if (window.TE_AUTH && window.TE_AUTH.resolveAssetUrl) {
      return window.TE_AUTH.resolveAssetUrl(raw);
    }
    return raw;
  }

  function renderChipBar(host, values, current, onSelect, prefix) {
    if (!host) return;
    var all = [""].concat(values || []);
    host.innerHTML = all
      .map(function (val) {
        var active = val === current;
        var label = val || (prefix === "cat" ? "全部类型" : "全部学科");
        return (
          '<button type="button" data-val="' + esc(val) + '" class="rounded-full px-3.5 py-1.5 text-[12px] font-medium transition-colors ' +
          (active
            ? "bg-primary text-white shadow-sm"
            : "border border-outline-variant bg-white text-on-surface-variant hover:bg-surface-container-low") +
          '">' + esc(label) + "</button>"
        );
      })
      .join("");
    host.querySelectorAll("button").forEach(function (btn) {
      btn.addEventListener("click", function () {
        onSelect(btn.getAttribute("data-val") || "");
      });
    });
  }

  function selectVideo(video, autoplay) {
    if (!video) return;
    state.activeId = video.id;
    activeTitle.textContent = video.title;
    activeDesc.textContent = video.description || "精选师范生教学研习视频素材。";
    activeDuration.textContent = formatDuration(video.durationSeconds);
    activeCredit.textContent = "素材来源：" + (video.sourceCredit || "平台教学素材库");
    activeTags.innerHTML =
      '<span class="rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary">' + esc(video.category) + "</span>" +
      '<span class="rounded-full bg-accent/15 px-2.5 py-0.5 text-[11px] font-semibold text-accent">' + esc(video.subject) + "</span>" +
      '<span class="rounded-full bg-surface-container px-2.5 py-0.5 text-[11px] font-medium text-on-surface-variant">' + esc(video.gradeLevel) + "</span>";

    if (player) {
      var src = mediaUrl(video.videoUrl);
      var poster = mediaUrl(video.posterUrl) || "../assets/video/demo-poster.jpg";
      if (player.getAttribute("data-src") !== src) {
        player.setAttribute("data-src", src);
        player.poster = poster;
        player.src = src;
        player.load();
      }
      if (autoplay) {
        var p = player.play();
        if (p && p.catch) p.catch(function () {});
        document.getElementById("videoPlayerSection").scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    }

    renderGrid();
  }

  if (player) {
    player.addEventListener("play", function () {
      if (!state.activeId || state.watchedSent[state.activeId]) return;
      state.watchedSent[state.activeId] = true;
      window.TE_API.post("/api/videos/" + state.activeId + "/watch", {}).catch(function () {});
    });
  }

  document.querySelectorAll(".lib-rate").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var rate = Number(btn.getAttribute("data-rate") || 1);
      if (player) player.playbackRate = rate;
      document.querySelectorAll(".lib-rate").forEach(function (b) {
        var on = b === btn;
        b.className = "lib-rate rounded px-1.5 py-0.5 text-[11px] " + (on ? "bg-primary font-medium text-white" : "hover:bg-surface-container");
      });
    });
  });

  function renderGrid() {
    videoCountLabel.textContent = "共 " + state.items.length + " 部真实教学视频";
    if (!state.items.length) {
      videoGrid.innerHTML =
        '<div class="col-span-full rounded-2xl border border-dashed border-outline-variant bg-white p-10 text-center text-[14px] text-outline">没有找到匹配的教学视频素材，试试切换学科或清空搜索词。</div>';
      return;
    }

    videoGrid.innerHTML = state.items
      .map(function (v) {
        var active = v.id === state.activeId;
        var poster = mediaUrl(v.posterUrl) || "../assets/video/demo-poster.jpg";
        return (
          '<article data-video-id="' + v.id + '" class="group cursor-pointer overflow-hidden rounded-2xl border bg-white transition-all hover:shadow-floating ' +
          (active ? "border-primary ring-2 ring-primary/20 shadow-card" : "border-outline-variant/80 shadow-card") +
          '">' +
          '<div class="relative aspect-video overflow-hidden bg-[#13232E]">' +
          '<img src="' + esc(poster) + '" alt="' + esc(v.title) + '" class="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />' +
          '<div class="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent"></div>' +
          '<span class="absolute left-3 top-3 rounded-md bg-black/60 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur-sm">' + esc(v.category) + "</span>" +
          '<span class="tabular absolute bottom-2.5 right-3 rounded-md bg-black/75 px-2 py-0.5 text-[11px] font-semibold text-white">' + formatDuration(v.durationSeconds) + "</span>" +
          (active
            ? '<span class="absolute bottom-2.5 left-3 inline-flex items-center gap-1 rounded-full bg-accent px-2.5 py-0.5 text-[11px] font-semibold text-white">当前播放</span>'
            : '<span class="absolute inset-0 flex items-center justify-center opacity-0 transition-opacity group-hover:opacity-100"><span class="flex h-11 w-11 items-center justify-center rounded-full bg-white/95 text-primary shadow-floating"><span class="material-symbols-outlined notranslate text-[26px]" translate="no">play_arrow</span></span></span>') +
          "</div>" +
          '<div class="space-y-2 p-4">' +
          '<div class="flex items-center gap-2 text-[11px] text-outline">' +
          '<span class="font-semibold text-primary">' + esc(v.subject) + "</span><span>·</span><span>" + esc(v.gradeLevel) + "</span></div>" +
          '<h4 class="line-clamp-2 text-[15px] font-bold leading-snug text-primary">' + esc(v.title) + "</h4>" +
          '<p class="line-clamp-2 text-[12px] leading-relaxed text-on-surface-variant">' + esc(v.description || "") + "</p>" +
          "</div></article>"
        );
      })
      .join("");

    videoGrid.querySelectorAll("[data-video-id]").forEach(function (card) {
      card.addEventListener("click", function () {
        var id = Number(card.getAttribute("data-video-id"));
        var found = state.items.find(function (x) { return x.id === id; });
        if (found) selectVideo(found, true);
      });
    });
  }

  function loadVideos() {
    window.TE_API.get("/api/videos", {
      q: state.q,
      subject: state.subject,
      category: state.category,
      limit: 48,
    })
      .then(function (data) {
        state.items = data.items || [];
        renderChipBar(subjectChips, data.facets && data.facets.subjects, state.subject, function (val) {
          state.subject = val;
          loadVideos();
        }, "sub");
        renderChipBar(categoryChips, data.facets && data.facets.categories, state.category, function (val) {
          state.category = val;
          loadVideos();
        }, "cat");

        if (state.items.length) {
          var wanted = Number(window.TE.param("id"));
          var target =
            state.items.find(function (x) { return x.id === (state.activeId || wanted); }) ||
            state.items[0];
          selectVideo(target, false);
        } else {
          renderGrid();
        }
      })
      .catch(function (err) {
        window.TE_API.toastError(err, "教学视频素材加载失败");
      });
  }

  var searchTimer = null;
  if (searchInput) {
    searchInput.addEventListener("input", function () {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(function () {
        state.q = searchInput.value.trim();
        loadVideos();
      }, 250);
    });
  }

  loadVideos();
})();
