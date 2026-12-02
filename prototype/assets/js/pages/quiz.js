(function initQuizPage() {
  "use strict";

  var DEFAULT_CATALOG = [
    {
      code: "科一",
      label: "科一 · 综合素质",
      fullName: "综合素质（中学）",
      modules: ["职业理念", "教育法律法规", "教师职业道德", "文化素养", "基本能力"],
      qTypes: ["single", "case", "essay"],
    },
    {
      code: "科二",
      label: "科二 · 教育知识与能力",
      fullName: "教育知识与能力（中学）",
      modules: ["教育基础知识", "中学课程与教学", "中学生学习心理", "中学生发展心理", "中学德育与班级管理"],
      qTypes: ["single", "judge", "short", "case"],
    },
    {
      code: "科三",
      label: "科三 · 高中信息技术",
      fullName: "信息技术学科知识与教学能力（高级中学）",
      modules: ["学科知识", "教学设计", "教学实施", "教学评价"],
      qTypes: ["single", "short", "case"],
    },
  ];

  var TYPE_LABELS = {
    single: "单选题",
    judge: "辨析题",
    short: "简答题",
    case: "材料 / 案例分析",
    essay: "写作立意题",
  };

  var catalog = DEFAULT_CATALOG;
  var latestStats = null;
  var activeSubject = "科三";
  var activeWrongSubject = "全部";
  var questions = [];
  var userAnswers = {};
  var gradedResults = null;

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/\n/g, "<br/>");
  }

  function getSubjectMeta(code) {
    return catalog.find(function (c) { return c.code === code; }) || catalog[2] || DEFAULT_CATALOG[2];
  }

  function syncSubjectControls(keepModule) {
    var meta = getSubjectMeta(activeSubject);
    var chip = document.getElementById("activeSubjectChip");
    if (chip) chip.textContent = meta.label;

    var modSelect = document.getElementById("filterModule");
    if (modSelect) {
      var prev = keepModule ? modSelect.value : "全部";
      modSelect.innerHTML =
        '<option value="全部">全部模块</option>' +
        meta.modules.map(function (m) {
          return '<option value="' + esc(m) + '">' + esc(m) + "</option>";
        }).join("");
      modSelect.value = meta.modules.indexOf(prev) >= 0 ? prev : "全部";
    }

    var typeSelect = document.getElementById("filterType");
    if (typeSelect) {
      var prevT = typeSelect.value;
      typeSelect.innerHTML =
        '<option value="全部">全部题型</option>' +
        meta.qTypes.map(function (t) {
          return '<option value="' + t + '">' + (TYPE_LABELS[t] || t) + "</option>";
        }).join("");
      typeSelect.value = meta.qTypes.indexOf(prevT) >= 0 ? prevT : "全部";
    }
  }

  function renderSubjectTabs() {
    var host = document.getElementById("subjectTabsGrid");
    if (!host) return;
    var subStats = (latestStats && latestStats.subjects) || catalog.map(function (c) {
      return { subject: c.code, label: c.label, fullName: c.fullName, bankCount: 0, answered: 0, accuracy: null, wrongCount: 0 };
    });

    host.innerHTML = subStats.map(function (s) {
      var isOn = s.subject === activeSubject;
      var acc = s.accuracy == null ? "未开刷" : s.accuracy + "%";
      var borderCls = isOn
        ? "border-accent/60 bg-accent-soft/50 ring-2 ring-accent/25"
        : "border-slate-900/[0.06] hover:border-accent/35";
      return (
        '<button type="button" role="tab" aria-selected="' + (isOn ? "true" : "false") + '" data-switch-sub="' + s.subject + '" ' +
        'class="it-card it-card-hover p-5 text-left transition ' + borderCls + '">' +
        '<div class="flex items-center justify-between gap-2">' +
        '<span class="text-[15px] font-bold ' + (isOn ? "text-accent" : "text-primary") + '">' + esc(s.label) + "</span>" +
        '<span class="rounded-full ' + (isOn ? "bg-accent text-white" : "bg-slate-100 text-slate-600") + ' px-2.5 py-0.5 text-[11px] font-semibold">题库 ' + (s.bankCount || 0) + " 题</span>" +
        "</div>" +
        '<div class="mt-1 text-[12px] text-outline">' + esc(s.fullName) + "</div>" +
        '<div class="mt-3.5 flex items-end justify-between">' +
        '<div class="tabular text-[22px] font-bold leading-none ' + (isOn ? "text-accent" : "text-primary") + '">' + acc + "</div>" +
        '<span class="text-[11.5px] text-on-surface-variant">已刷 ' + (s.answered || 0) + " 题 · 错题 " + (s.wrongCount || 0) + "</span>" +
        "</div></button>"
      );
    }).join("");

    host.querySelectorAll("[data-switch-sub]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var nextSub = btn.getAttribute("data-switch-sub");
        if (!nextSub) return;
        activeSubject = nextSub;
        syncSubjectControls(false);
        renderSubjectTabs();
        renderModuleCards();
        switchTab("practice");
        loadQuestions();
      });
    });
  }

  function renderModuleCards() {
    var host = document.getElementById("moduleStatsGrid");
    if (!host) return;
    var list = (latestStats && latestStats.modulesBySubject && latestStats.modulesBySubject[activeSubject]) ||
      getSubjectMeta(activeSubject).modules.map(function (m) {
        return { subject: activeSubject, module: m, answered: 0, correct: 0, accuracy: null };
      });

    // 动态调整列数并确保呼吸间距（科一/科二 5 列，科三 4 列）
    host.className = "it-enter it-enter-d1 grid grid-cols-2 gap-4 " + (list.length >= 5 ? "lg:grid-cols-5" : "lg:grid-cols-4");
    host.style.gap = "16px";

    host.innerHTML = list.map(function (m) {
      var acc = m.accuracy == null ? "—" : m.accuracy + "%";
      var tone = m.accuracy == null ? "text-slate-400" : m.accuracy >= 80 ? "text-tertiary" : m.accuracy >= 60 ? "text-primary" : "text-warning";
      return (
        '<button type="button" data-quick-mod="' + esc(m.module) + '" class="it-card it-card-hover p-4 text-left">' +
        '<div class="flex items-center justify-between gap-1 text-[11.5px] text-outline"><span class="truncate font-medium text-slate-600">' + esc(m.module) + "</span><span>" + m.answered + " 题</span></div>" +
        '<div class="mt-2 tabular text-[22px] font-bold leading-none ' + tone + '">' + acc + "</div>" +
        '<div class="mt-2 text-[11px] font-medium text-accent">专项练习 →</div></button>'
      );
    }).join("");

    host.querySelectorAll("[data-quick-mod]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        document.getElementById("filterModule").value = btn.getAttribute("data-quick-mod");
        switchTab("practice");
        loadQuestions();
      });
    });
  }

  function loadStats() {
    return window.TE_API.get("/api/quiz/stats").then(function (st) {
      latestStats = st;
      if (Array.isArray(st.examCatalog) && st.examCatalog.length) {
        catalog = st.examCatalog;
      }
      document.getElementById("wrongBadgeCount").textContent = String(st.wrongCount || 0);
      syncSubjectControls(true);
      renderSubjectTabs();
      renderModuleCards();
    }).catch(function () {
      syncSubjectControls(true);
      renderSubjectTabs();
      renderModuleCards();
    });
  }

  function updateAnsweredHint() {
    var filled = Object.keys(userAnswers).filter(function (k) { return String(userAnswers[k] || "").trim().length > 0; }).length;
    var total = questions.length;
    document.getElementById("answeredHint").textContent = "已作答 " + filled + " / " + total + " 题";
    var pct = total > 0 ? Math.round((filled / total) * 100) : 0;
    var pctEl = document.getElementById("quizProgressPct");
    if (pctEl) pctEl.textContent = pct + "% · " + filled + " / " + total + " 题";
    for (var s = 0; s < 3; s += 1) {
      var seg = document.getElementById("qProgSeg" + s);
      if (!seg) continue;
      var low = (s * 100) / 3;
      var high = ((s + 1) * 100) / 3;
      var segPct = pct <= low ? 0 : pct >= high ? 100 : Math.round(((pct - low) / (high - low)) * 100);
      seg.style.width = segPct + "%";
    }
  }

  function renderQuestions() {
    var host = document.getElementById("questionList");
    var submitBar = document.getElementById("submitBar");
    var banner = document.getElementById("resultBanner");

    if (!questions.length) {
      host.innerHTML = '<div class="it-card py-16 text-center text-[14px] text-outline">当前筛选条件下暂无题目，请切换「全部模块」或「全部题型」试试。</div>';
      submitBar.hidden = true;
      banner.hidden = true;
      return;
    }

    var resultMap = {};
    if (gradedResults) {
      gradedResults.results.forEach(function (r) { resultMap[r.questionId] = r; });
      banner.hidden = false;
      document.getElementById("resultSummary").textContent =
        "答对 " + gradedResults.correctCount + " / " + gradedResults.totalCount + " 题 · 正确率 " + Math.round(gradedResults.accuracy) + "%";
      submitBar.hidden = true;
    } else {
      banner.hidden = true;
      submitBar.hidden = false;
    }

    host.innerHTML = questions.map(function (q, idx) {
      var res = resultMap[q.id];
      var chosen = userAnswers[q.id] || "";
      var bodyHtml = "";

      if (q.qType === "single" && Array.isArray(q.options)) {
        bodyHtml = '<div class="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">' + q.options.map(function (opt) {
          var letter = String(opt).trim().slice(0, 1).toUpperCase();
          var isSelected = chosen === letter;
          var cls = "border-slate-900/[0.07] bg-[#F8F9FB] text-slate-700 hover:border-accent/40 hover:bg-white";
          if (res) {
            if (letter === String(res.correctAnswer).toUpperCase()) cls = "border-tertiary/50 bg-tertiary-soft text-tertiary font-semibold";
            else if (isSelected && !res.isCorrect) cls = "border-error/40 bg-error-container text-error";
          } else if (isSelected) {
            cls = "border-accent bg-accent-soft text-accent font-semibold shadow-sm";
          }
          return (
            '<button type="button" data-qid="' + q.id + '" data-opt="' + letter + '"' + (res ? " disabled" : "") +
            ' class="rounded-2xl border px-4 py-3 text-left text-[13.5px] leading-snug transition ' + cls + '">' + esc(opt) + "</button>"
          );
        }).join("") + "</div>";
      } else {
        var placeholder = q.qType === "judge"
          ? "先写判断结论（正确 / 错误），再分点写明辨析理由（交卷后对照标准要点）…"
          : q.qType === "essay"
            ? "写下你的中心论点与分论点提纲（交卷后对照范文立意要点）…"
            : "在此输入你的作答要点（交卷后将展开标准评分要点对照）…";
        bodyHtml =
          '<textarea data-text-qid="' + q.id + '"' + (res ? " readonly" : "") +
          ' rows="3" placeholder="' + placeholder + '" class="it-input mt-4 leading-relaxed">' +
          String(chosen).replace(/</g, "&lt;") + "</textarea>";
      }

      var analysisHtml = "";
      if (res) {
        var badge = res.isCorrect
          ? '<span class="rounded-full bg-tertiary-soft px-3 py-0.5 text-[11.5px] font-semibold text-tertiary">✓ 回答正确</span>'
          : '<span class="rounded-full bg-error-container px-3 py-0.5 text-[11.5px] font-semibold text-error">已加入错题本</span>';
        var selfBtn = q.qType !== "single"
          ? '<button type="button" data-master-qid="' + q.id + '" class="rounded-full border border-accent/30 bg-white px-3 py-1 text-[11.5px] font-semibold text-accent hover:bg-accent-soft">对照要点已掌握，移出错题本</button>'
          : "";
        analysisHtml =
          '<div class="mt-5 rounded-2xl bg-[#F8F9FB] p-5 text-[13px]">' +
          '<div class="flex flex-wrap items-center justify-between gap-2">' +
          '<div class="font-semibold text-primary">标准答案 / 得分要点：' + (q.qType === "single" ? esc(res.correctAnswer) : "") + "</div>" +
          '<div class="flex items-center gap-2">' + badge + selfBtn + "</div></div>" +
          (q.qType !== "single" ? '<p class="mt-2.5 leading-relaxed text-slate-700">' + esc(res.correctAnswer) + "</p>" : "") +
          '<p class="mt-3 border-t border-slate-200/70 pt-3 text-[12.5px] leading-relaxed text-on-surface-variant"><b class="text-primary">考点解析：</b>' + esc(res.analysis) + "</p></div>";
      }

      return (
        '<article class="it-card p-6 sm:p-7">' +
        '<div class="flex flex-wrap items-center gap-2 text-[11.5px]">' +
        '<span class="rounded-full bg-primary px-2.5 py-0.5 font-semibold text-white">第 ' + (idx + 1) + " 题</span>" +
        '<span class="rounded-full bg-slate-100 px-2.5 py-0.5 text-slate-600">' + esc(q.subject || activeSubject) + " · " + esc(q.module) + "</span>" +
        '<span class="rounded-full bg-accent-soft px-2.5 py-0.5 font-medium text-accent">' + (TYPE_LABELS[q.qType] || q.qType) + "</span></div>" +
        '<div class="mt-3.5 text-[15px] font-semibold leading-[1.7] text-primary">' + esc(q.stem) + "</div>" +
        bodyHtml + analysisHtml + "</article>"
      );
    }).join("");

    host.querySelectorAll("[data-opt]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        userAnswers[btn.getAttribute("data-qid")] = btn.getAttribute("data-opt");
        renderQuestions();
      });
    });
    host.querySelectorAll("[data-text-qid]").forEach(function (ta) {
      ta.addEventListener("input", function () {
        userAnswers[ta.getAttribute("data-text-qid")] = ta.value;
        updateAnsweredHint();
      });
    });
    host.querySelectorAll("[data-master-qid]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var qid = btn.getAttribute("data-master-qid");
        window.TE_API.patch("/api/quiz/wrong-book/" + qid, { mastered: true }).then(function () {
          btn.textContent = "✓ 已移出错题本";
          btn.disabled = true;
          loadStats();
        });
      });
    });

    updateAnsweredHint();
  }

  function loadQuestions() {
    gradedResults = null;
    userAnswers = {};
    var mod = document.getElementById("filterModule").value;
    var qType = document.getElementById("filterType").value;
    var qs = "?limit=6&subject=" + encodeURIComponent(activeSubject) + "&module=" + encodeURIComponent(mod) + "&qType=" + encodeURIComponent(qType);
    window.TE_API.get("/api/quiz/questions" + qs).then(function (data) {
      questions = data.items || [];
      renderQuestions();
    }).catch(function (err) {
      window.TE.toast("加载题库失败", err.message, "error");
    });
  }

  var wrongSwapCtrl = null;
  var wrongAnswerRevealed = false;

  function loadWrongBook() {
    var qs = activeWrongSubject && activeWrongSubject !== "全部" ? "?subject=" + encodeURIComponent(activeWrongSubject) : "";
    window.TE_API.get("/api/quiz/wrong-book" + qs).then(function (data) {
      var items = data.items || [];
      var host = document.getElementById("wrongList");
      var flashWrap = document.getElementById("wrongFlashcardWrap");
      var summaryEl = document.getElementById("wrongFilterSummary");
      if (summaryEl) summaryEl.textContent = "当前展示 " + items.length + " 道待攻克错题";

      if (!items.length) {
        if (flashWrap) flashWrap.hidden = true;
        host.innerHTML = '<div class="it-card py-16 text-center text-[14px] text-outline">当前筛选下错题本已清空，继续去刷一组新真题吧。</div>';
        return;
      }

      if (flashWrap && window.XX_UI && window.XX_UI.mountCardSwap) {
        flashWrap.hidden = false;
        wrongAnswerRevealed = false;
        var swapHost = document.getElementById("wrongCardSwapHost");
        wrongSwapCtrl = window.XX_UI.mountCardSwap(swapHost, items, {
          renderCard: function (q, idx, total) {
            return (
              '<div class="flex items-center justify-between gap-2 text-[11.5px]">' +
              '<span class="rounded-full bg-error-container px-2.5 py-0.5 font-semibold text-error">错题 ' + (idx + 1) + " / " + total + " · 累计错 " + q.wrongCount + " 次</span>" +
              '<span class="rounded-full bg-accent-soft px-2.5 py-0.5 font-medium text-accent">' + esc(q.subject || "科三") + " · " + esc(q.module) + "</span></div>" +
              '<div class="mt-3 text-[14.5px] font-semibold leading-relaxed text-primary">' + esc(q.stem) + "</div>" +
              '<div class="xx-wrong-reveal mt-3 rounded-xl bg-accent-soft/60 px-3.5 py-2.5 text-[12.5px]" hidden>' +
              '<div class="font-semibold text-tertiary">参考答案：' + esc(q.answer) + "</div>" +
              '<div class="mt-1 text-on-surface-variant">' + esc(q.analysis) + "</div></div>"
            );
          },
          onChange: function () {
            wrongAnswerRevealed = false;
          },
        });
        swapHost.onclick = function () {
          var front = swapHost.querySelector('.xx-swap-card[data-depth="0"] .xx-wrong-reveal');
          if (front) {
            wrongAnswerRevealed = !wrongAnswerRevealed;
            front.hidden = !wrongAnswerRevealed;
          }
        };
      }

      host.innerHTML = items.map(function (q) {
        return (
          '<article class="it-card p-6 sm:p-7">' +
          '<div class="flex flex-wrap items-center justify-between gap-2">' +
          '<div class="flex items-center gap-2 text-[11.5px]">' +
          '<span class="rounded-full bg-error-container px-3 py-0.5 font-semibold text-error">累计错 ' + q.wrongCount + " 次</span>" +
          '<span class="rounded-full bg-slate-100 px-3 py-0.5 text-slate-600">' + esc(q.subject || "科三") + " · " + esc(q.module) + " · " + (TYPE_LABELS[q.qType] || q.qType) + "</span></div>" +
          '<button type="button" data-remove-wrong="' + q.id + '" class="it-btn-ghost px-3.5 py-1.5 text-[12px]">标记已掌握</button></div>' +
          '<div class="mt-3.5 text-[15px] font-semibold leading-[1.7] text-primary">' + esc(q.stem) + "</div>" +
          (Array.isArray(q.options) ? '<div class="mt-2.5 text-[13px] leading-relaxed text-on-surface-variant">' + q.options.map(esc).join(" &nbsp;·&nbsp; ") + "</div>" : "") +
          '<div class="mt-4 rounded-2xl bg-[#F8F9FB] p-4 text-[13px]">' +
          '<div class="font-semibold text-tertiary">正确答案：' + esc(q.answer) + "</div>" +
          '<div class="mt-1.5 leading-relaxed text-on-surface-variant"><b class="text-primary">解析：</b>' + esc(q.analysis) + "</div></div></article>"
        );
      }).join("");

      host.querySelectorAll("[data-remove-wrong]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          window.TE_API.patch("/api/quiz/wrong-book/" + btn.getAttribute("data-remove-wrong"), { mastered: true }).then(function () {
            window.TE.toast("已移出错题本", "", "success");
            loadStats();
            loadWrongBook();
          });
        });
      });
    });
  }

  function switchTab(name) {
    var isPrac = name === "practice";
    var pPanel = document.getElementById("practicePanel");
    var wPanel = document.getElementById("wrongPanel");
    pPanel.hidden = !isPrac;
    pPanel.style.display = isPrac ? "" : "none";
    wPanel.hidden = isPrac;
    wPanel.style.display = isPrac ? "none" : "";
    document.getElementById("tabPractice").className = isPrac ? "it-seg-btn is-active" : "it-seg-btn";
    document.getElementById("tabWrongBook").className = !isPrac ? "it-seg-btn is-active" : "it-seg-btn";
    var h1 = document.querySelector("main h1");
    if (h1) {
      h1.textContent = isPrac ? "全科真题刷题" : "我的全科错题本";
      if (window.TE_FLUID && window.TE_FLUID.playAnimate) {
        window.TE_FLUID.playAnimate(h1, isPrac ? "fadeInLeft" : "fadeInRight");
        window.TE_FLUID.playAnimate(isPrac ? pPanel : wPanel, "fadeIn");
      }
    }
    if (!isPrac) loadWrongBook();
  }

  document.getElementById("tabPractice").addEventListener("click", function () { switchTab("practice"); });
  document.getElementById("tabWrongBook").addEventListener("click", function () { switchTab("wrong"); });

  document.querySelectorAll("[data-wrong-sub]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      activeWrongSubject = btn.getAttribute("data-wrong-sub") || "全部";
      document.querySelectorAll("[data-wrong-sub]").forEach(function (b) {
        b.className = b === btn
          ? "rounded-full bg-primary px-3.5 py-1 font-semibold text-white"
          : "rounded-full bg-slate-100 px-3.5 py-1 font-medium text-slate-600 hover:bg-slate-200";
      });
      loadWrongBook();
    });
  });

  var wrongSwapBtn = document.getElementById("wrongSwapBtn");
  if (wrongSwapBtn) {
    wrongSwapBtn.addEventListener("click", function () {
      if (wrongSwapCtrl) wrongSwapCtrl.next();
    });
  }
  var wrongFlipBtn = document.getElementById("wrongFlipBtn");
  if (wrongFlipBtn) {
    wrongFlipBtn.addEventListener("click", function () {
      var front = document.querySelector('#wrongCardSwapHost .xx-swap-card[data-depth="0"] .xx-wrong-reveal');
      if (front) {
        wrongAnswerRevealed = !wrongAnswerRevealed;
        front.hidden = !wrongAnswerRevealed;
      }
    });
  }
  document.getElementById("reloadQuizBtn").addEventListener("click", loadQuestions);
  document.getElementById("retryQuizBtn").addEventListener("click", loadQuestions);
  document.getElementById("filterModule").addEventListener("change", loadQuestions);
  document.getElementById("filterType").addEventListener("change", loadQuestions);

  document.getElementById("submitQuizBtn").addEventListener("click", function () {
    var payload = {
      subject: activeSubject,
      module: document.getElementById("filterModule").value,
      answers: questions.map(function (q) {
        return { questionId: q.id, answer: userAnswers[q.id] || "", selfMastered: false };
      }),
    };
    window.TE_API.post("/api/quiz/submit", payload).then(function (res) {
      gradedResults = res;
      renderQuestions();
      loadStats();
      window.TE.toast("交卷成功！", activeSubject + " 正确率 " + Math.round(res.accuracy) + "%，解析已展开", "success");
      window.scrollTo({ top: 0, behavior: "smooth" });
    }).catch(function (err) {
      window.TE.toast("提交失败", err.message, "error");
    });
  });

  var initSub = window.TE.param("subject");
  if (initSub && ["科一", "科二", "科三"].indexOf(initSub) >= 0) {
    activeSubject = initSub;
  }
  syncSubjectControls(false);
  var initMod = window.TE.param("module");
  if (initMod) {
    var modEl = document.getElementById("filterModule");
    if (modEl) modEl.value = initMod;
  }

  loadStats().then(loadQuestions);
})();
