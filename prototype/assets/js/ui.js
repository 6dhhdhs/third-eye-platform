/* =========================================================
 * 第三只眼 · 通用交互工具
 * 提供：轻提示（toast）、确认弹窗（confirm）、URL 参数读取
 * 依赖：无。所有页面在 layout.js 之前引入。
 * ========================================================= */
(function (window, document) {
  "use strict";

  /* ---------- 首屏立即恢复日间/暗夜液态玻璃主题（防切换闪烁） ---------- */
  try {
    if (window.localStorage && localStorage.getItem("infoteach_theme") === "dark") {
      document.documentElement.classList.add("lg-dark");
    }
  } catch (e) {}

  function setTheme(mode) {
    var isDark = mode === "dark";
    document.documentElement.classList.toggle("lg-dark", isDark);
    try {
      localStorage.setItem("infoteach_theme", isDark ? "dark" : "light");
    } catch (e) {}
    document.querySelectorAll("[data-lg-theme-toggle]").forEach(function (el) {
      el.setAttribute("aria-checked", String(isDark));
      el.classList.toggle("is-dark", isDark);
    });
    window.dispatchEvent(new CustomEvent("infoteach:theme", { detail: { dark: isDark } }));
  }

  function getTheme() {
    return document.documentElement.classList.contains("lg-dark") ? "dark" : "light";
  }

  function toggleTheme() {
    var next = getTheme() === "dark" ? "light" : "dark";
    setTheme(next);
    return next;
  }

  /* ---------- 流体通知岛轻提示（08-rm16-01 + 17-ice-toast） ---------- */
  function toast(title, detail, tone) {
    var host = document.getElementById("te-toast-host");
    if (!host) {
      host = document.createElement("div");
      host.id = "te-toast-host";
      host.className = "xx-island-host";
      host.setAttribute("aria-live", "polite");
      host.setAttribute("aria-atomic", "true");
      document.body.appendChild(host);
    }

    var toneMap = {
      success: { icon: "verified", color: "text-emerald-400" },
      info: { icon: "auto_awesome", color: "text-sky-400" },
      error: { icon: "error", color: "text-rose-400" },
    };
    var t = toneMap[tone] || toneMap.success;

    var node = document.createElement("div");
    node.className =
      "xx-island-toast" +
      (tone === "error" ? " is-error animate__animated animate__shakeX" : "");

    var iconHtml =
      tone === "error" || tone === "info"
        ? '<span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/10"><span class="material-symbols-outlined notranslate ' +
          t.color +
          ' text-[17px]" translate="no">' +
          t.icon +
          "</span></span>"
        : '<span class="te-check-wrap" aria-hidden="true"><svg class="te-check-svg" viewBox="0 0 24 24"><circle class="te-check-circle" cx="12" cy="12" r="11" /><path class="te-check-path" d="M7 12.5l3.2 3.3L17.2 8.8" /></svg></span>';

    node.innerHTML =
      iconHtml +
      '<div class="min-w-0 flex-1">' +
      '<div class="xx-island-title"></div>' +
      (detail ? '<div class="xx-island-detail"></div>' : "") +
      "</div>" +
      '<span class="xx-island-bar" aria-hidden="true"></span>';

    node.querySelector(".xx-island-title").textContent = title;
    if (detail) node.querySelector(".xx-island-detail").textContent = detail;

    // 最多同时保留 3 条，保持通知岛清爽
    while (host.children.length >= 3) {
      host.firstElementChild.remove();
    }
    host.appendChild(node);

    setTimeout(function () {
      node.classList.add("is-leaving");
      setTimeout(function () {
        node.remove();
      }, 240);
    }, 3200);

    return node;
  }

  /* ---------- 确认弹窗 ---------- */
  function confirmDialog(options) {
    var opts = Object.assign(
      {
        title: "确认操作",
        message: "",
        confirmText: "确认",
        cancelText: "取消",
        danger: false,
      },
      options || {},
    );

    return new Promise(function (resolve) {
      var lastFocus = document.activeElement;

      var overlay = document.createElement("div");
      overlay.className =
        "fixed inset-0 z-[90] flex items-center justify-center bg-on-surface/30 p-4 backdrop-blur-[2px]";
      overlay.setAttribute("role", "dialog");
      overlay.setAttribute("aria-modal", "true");
      overlay.setAttribute("aria-labelledby", "te-confirm-title");

      overlay.innerHTML =
        '<div class="w-full max-w-md rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-6 shadow-floating">' +
        '<h2 id="te-confirm-title" class="font-headline-sm text-headline-sm font-bold text-on-surface"></h2>' +
        '<p class="mt-2 font-body-md text-body-md text-on-surface-variant"></p>' +
        '<div class="mt-6 flex justify-end gap-3">' +
        '<button type="button" data-cancel class="btn-secondary"></button>' +
        '<button type="button" data-ok class="' +
        (opts.danger ? "btn-danger" : "btn-primary") +
        '"></button>' +
        "</div></div>";

      overlay.querySelector("h2").textContent = opts.title;
      overlay.querySelector("p").textContent = opts.message;
      overlay.querySelector("[data-cancel]").textContent = opts.cancelText;
      overlay.querySelector("[data-ok]").textContent = opts.confirmText;

      if (opts.danger) {
        overlay.querySelector("[data-ok]").className =
          "inline-flex items-center justify-center gap-2 rounded-xl border border-error bg-surface-container-lowest px-4 py-2.5 font-label-lg text-label-lg text-error transition-colors hover:bg-error/5 active:scale-[0.98]";
      }

      function close(result) {
        overlay.remove();
        document.removeEventListener("keydown", onKey);
        if (lastFocus && lastFocus.focus) lastFocus.focus();
        resolve(result);
      }

      function onKey(e) {
        if (e.key === "Escape") close(false);
        if (e.key === "Tab") {
          var focusables = overlay.querySelectorAll("button");
          var first = focusables[0];
          var last = focusables[focusables.length - 1];
          if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
          } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
          }
        }
      }

      overlay.addEventListener("click", function (e) {
        if (e.target === overlay) close(false);
      });
      overlay
        .querySelector("[data-cancel]")
        .addEventListener("click", function () {
          close(false);
        });
      overlay.querySelector("[data-ok]").addEventListener("click", function () {
        close(true);
      });
      document.addEventListener("keydown", onKey);

      document.body.appendChild(overlay);
      overlay.querySelector("[data-ok]").focus();
    });
  }

  /* ---------- URL 参数 ---------- */
  function param(name) {
    return new URLSearchParams(window.location.search).get(name);
  }

  /* ---------- 统一绑定 PDF / 打印报告导出 ---------- */
  document.addEventListener("click", function (e) {
    var btn = e.target && e.target.closest ? e.target.closest("[data-print-pdf]") : null;
    if (!btn) return;
    e.preventDefault();
    toast("正在生成打印视图", "请在打印对话框目标打印机中选择「另存为 PDF」即可保存归档。", "info");
    setTimeout(function () {
      window.print();
    }, 180);
  });

  window.TE = {
    toast: toast,
    confirm: confirmDialog,
    param: param,
    setTheme: setTheme,
    getTheme: getTheme,
    toggleTheme: toggleTheme,
  };
})(window, document);
