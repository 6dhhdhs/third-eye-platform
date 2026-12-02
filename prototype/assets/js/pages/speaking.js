(function initSpeakingPage() {
  "use strict";

  var mode = "trial";
  var timerSec = 600;
  var timerId = null;

  var TRIAL_TOPICS = [
    { subject: "高中信息技术", topic: "高中信息技术《Python for 循环结构》10 分钟无生试讲" },
    { subject: "高中信息技术", topic: "高中信息技术《二分查找算法原理与实现》10 分钟无生试讲" },
    { subject: "高中信息技术", topic: "高中信息技术《IPv4 地址分类与子网掩码》10 分钟无生试讲" },
    { subject: "高中信息技术", topic: "高中信息技术《数据编码、加密与信息安全》10 分钟无生试讲" },
    { subject: "高中信息技术", topic: "高中信息技术《栈与队列的数据结构特性》10 分钟无生试讲" },
    { subject: "高中信息技术", topic: "高中信息技术《关系数据库表与主键设计》10 分钟无生试讲" },
  ];

  var STRUCT_TOPICS = [
    { subject: "高中信息技术", topic: "【结构化】高中机房上机课时突然全班断网，学生开始吵闹，作为信息技术老师你怎么办？" },
    { subject: "高中信息技术", topic: "【结构化】你在高一讲 Python 编程时，发现后排有 3 名学生偷偷切屏打网页小游戏，怎么处理？" },
    { subject: "高中信息技术", topic: "【结构化】高一新生信息素养差异很大，有人会写代码有人打字都慢，你如何组织分层课堂？" },
  ];

  var SAMPLE_SCRIPT =
    "各位评委老师好！今天我试讲的课题是高中信息技术《Python for 循环结构》。\n" +
    "【导入与目标】同学们，如果要输出 100 遍加油，写 100 行 print 太繁琐了，今天一起学习用 for 循环和 range() 函数解决重复计算问题，提升计算思维。\n" +
    "【学科讲解】请看黑板板书和流程图：for 变量 in 序列: 冒号不能省，下一行缩进 4 个空格。range(1, 6, 2) 左闭右开，依次取 1、3、5。\n" +
    "【上机任务与互动】请大家打开电脑完成分层上机任务：基础任务求 1–100 累加和，进阶任务求偶数和。老师巡视看到有同学缩进报错，大家一起看英文提示自主调试。\n" +
    "【评价与总结】请两组同学投屏互评代码，我们对照黑板回顾语法要点，课后思考打印九九乘法表。我的试讲结束，谢谢评委老师！";

  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  var dialCtrl = null;
  var swapCtrl = null;

  if (window.XX_UI && window.XX_UI.mountFocusDial) {
    dialCtrl = window.XX_UI.mountFocusDial(document.getElementById("focusDialHost"), {
      totalSeconds: 600,
    });
  }

  function applyPickedTopic(picked, silent) {
    if (!picked) return;
    var topicEl = document.getElementById("topic");
    topicEl.value = picked.topic;
    document.getElementById("subject").value = picked.subject;
    if (!silent) {
      if (window.TE_FLUID && window.TE_FLUID.playAnimate) {
        window.TE_FLUID.playAnimate(topicEl, "pulse");
      }
      window.TE.toast("已抽取面试真题", picked.topic, "info");
    }
  }

  function mountTopicDeck() {
    var host = document.getElementById("topicSwapHost");
    if (!host || !window.XX_UI || !window.XX_UI.mountCardSwap) return;
    var pool = mode === "trial" ? TRIAL_TOPICS : STRUCT_TOPICS;
    swapCtrl = window.XX_UI.mountCardSwap(host, pool, {
      renderCard: function (item, idx, total) {
        return (
          '<div class="flex items-center justify-between text-[11px]">' +
          '<span class="rounded-full bg-accent-soft px-2.5 py-0.5 font-semibold text-accent">' + esc(item.subject) + "</span>" +
          '<span class="tabular text-outline">题卡 ' + (idx + 1) + " / " + total + "</span></div>" +
          '<div class="mt-2.5 text-[13.5px] font-bold leading-snug text-primary">' + esc(item.topic) + "</div>" +
          '<div class="mt-2.5 text-[11px] text-slate-400">点击卡片切换下一道真题 ↻</div>'
        );
      },
      onChange: function (item) {
        applyPickedTopic(item, false);
      },
    });
    host.onclick = function () {
      if (swapCtrl) swapCtrl.next();
    };
  }

  function renderTimer() {
    var total = mode === "trial" ? 600 : 300;
    var m = Math.floor(timerSec / 60);
    var s = timerSec % 60;
    document.getElementById("timerDisplay").textContent = String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
    if (dialCtrl) dialCtrl.update(timerSec, total, !!timerId);
  }

  function stopTimer() {
    if (timerId) { clearInterval(timerId); timerId = null; }
    document.getElementById("timerToggleBtn").textContent = "开始";
    renderTimer();
  }

  function setMode(next) {
    var changed = mode !== next;
    mode = next;
    stopTimer();
    timerSec = mode === "trial" ? 600 : 300;
    renderTimer();
    document.getElementById("modeTrialBtn").className = mode === "trial" ? "it-seg-btn is-active" : "it-seg-btn";
    document.getElementById("modeStructBtn").className = mode === "structured" ? "it-seg-btn is-active" : "it-seg-btn";
    document.getElementById("durationInput").value = mode === "trial" ? "520" : "180";
    mountTopicDeck();
    if (changed) {
      var pool = mode === "trial" ? TRIAL_TOPICS : STRUCT_TOPICS;
      applyPickedTopic(pool[0], true);
      if (window.TE_FLUID && window.TE_FLUID.playAnimate) {
        var h1 = document.querySelector("main h1");
        if (h1) {
          h1.textContent = mode === "trial" ? "AI 模拟试讲" : "教资结构化问答";
          window.TE_FLUID.playAnimate(h1, mode === "trial" ? "fadeInLeft" : "fadeInRight");
        }
      }
    }
  }

  document.getElementById("modeTrialBtn").addEventListener("click", function () { setMode("trial"); });
  document.getElementById("modeStructBtn").addEventListener("click", function () { setMode("structured"); });

  document.getElementById("drawTopicBtn").addEventListener("click", function () {
    if (swapCtrl) {
      swapCtrl.random();
    } else {
      var pool = mode === "trial" ? TRIAL_TOPICS : STRUCT_TOPICS;
      applyPickedTopic(pool[Math.floor(Math.random() * pool.length)], false);
    }
  });

  function toggleTimer() {
    if (timerId) {
      stopTimer();
    } else {
      document.getElementById("timerToggleBtn").textContent = "暂停";
      renderTimer();
      timerId = setInterval(function () {
        if (timerSec > 0) {
          timerSec -= 1;
          renderTimer();
          var total = mode === "trial" ? 600 : 300;
          document.getElementById("durationInput").value = String(total - timerSec);
        } else {
          stopTimer();
          window.TE.toast("时间到！", "已达到考场时间上限，请立即收尾结束试讲。", "error");
        }
      }, 1000);
    }
  }

  function resetTimer() {
    stopTimer();
    timerSec = mode === "trial" ? 600 : 300;
    renderTimer();
  }

  document.getElementById("timerToggleBtn").addEventListener("click", toggleTimer);
  document.getElementById("timerResetBtn").addEventListener("click", resetTimer);

  var focusModeBtn = document.getElementById("focusModeBtn");
  if (focusModeBtn && dialCtrl) {
    focusModeBtn.addEventListener("click", function () {
      dialCtrl.openFocusMode(document.getElementById("topic").value, toggleTimer, resetTimer);
      renderTimer();
    });
  }

  document.getElementById("fillSampleBtn").addEventListener("click", function () {
    document.getElementById("transcriptText").value = SAMPLE_SCRIPT;
  });

  document.getElementById("videoFile").addEventListener("change", function (e) {
    var f = e.target.files && e.target.files[0];
    if (!f) return;
    document.getElementById("videoMetaText").textContent = "已选：" + f.name + "（" + (f.size / 1048576).toFixed(1) + " MB）";
    var v = document.createElement("video");
    v.preload = "metadata";
    v.onloadedmetadata = function () {
      if (v.duration && Number.isFinite(v.duration)) {
        document.getElementById("durationInput").value = String(Math.round(v.duration));
      }
      URL.revokeObjectURL(v.src);
    };
    v.src = URL.createObjectURL(f);
  });

  function loadHistory() {
    window.TE_API.get("/api/speaking-submissions").then(function (data) {
      var items = data.items || [];
      var host = document.getElementById("speakingHistory");
      if (!items.length) {
        host.innerHTML = '<p class="py-4 text-center text-[12.5px] text-outline">暂无试讲记录，抽一道真题开始演练吧。</p>';
        return;
      }
      host.innerHTML = items.map(function (s) {
        var mins = s.durationSeconds ? (s.durationSeconds / 60).toFixed(1) + " 分" : "仅讲稿";
        return (
          '<a href="speaking-report.html?id=' + s.id + '" class="block rounded-2xl bg-[#F8F9FB] p-3.5 transition hover:bg-accent-soft/60">' +
          '<div class="flex items-center justify-between gap-2"><span class="truncate font-semibold text-primary">' + esc(s.topic) + '</span>' +
          '<span class="tabular shrink-0 font-bold text-accent">' + (s.totalScore == null ? "—" : s.totalScore + " 分") + '</span></div>' +
          '<div class="mt-1 text-[11.5px] text-outline">' + (s.mode === "structured" ? "结构化" : "无生试讲") + " · " + mins + " · " + esc(s.level || "") + "</div></a>"
        );
      }).join("");
    }).catch(function () {});
  }

  document.getElementById("speakingForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var topic = document.getElementById("topic").value.trim();
    var subject = document.getElementById("subject").value;
    var transcriptText = document.getElementById("transcriptText").value.trim();
    var durationSeconds = Number(document.getElementById("durationInput").value) || 0;
    var file = document.getElementById("videoFile").files && document.getElementById("videoFile").files[0];

    if (!topic) return window.TE.toast("请填写面试课题", "", "error");
    if (!transcriptText && !file) return window.TE.toast("请填写试讲稿或上传试讲视频", "", "error");

    var btn = document.getElementById("submitSpeakingBtn");
    btn.disabled = true;
    btn.textContent = "正在生成五维面试诊断…";

    var req;
    if (file) {
      var fd = new FormData();
      fd.append("mode", mode);
      fd.append("topic", topic);
      fd.append("subject", subject);
      fd.append("transcriptText", transcriptText);
      fd.append("durationSeconds", String(durationSeconds));
      fd.append("video", file);
      req = window.TE_API.upload("/api/speaking-submissions", fd);
    } else {
      req = window.TE_API.post("/api/speaking-submissions", {
        mode: mode,
        topic: topic,
        subject: subject,
        transcriptText: transcriptText,
        durationSeconds: durationSeconds,
      });
    }

    req.then(function (data) {
      window.location.href = "speaking-report.html?id=" + data.submission.id;
    }).catch(function (err) {
      window.TE.toast("提交失败", err.message, "error");
      btn.disabled = false;
      btn.textContent = "提交并生成五维面试报告";
    });
  });

  mountTopicDeck();
  renderTimer();
  loadHistory();
})();
