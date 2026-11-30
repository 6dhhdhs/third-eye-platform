/* =========================================================
 * 登录 / 注册（PRD 7.2 第 1、2 条，F-01）
 * 已接入后端 /api/auth/*：注册写库，登录拿 JWT。
 * ========================================================= */
(function initAuthPage() {
  "use strict";

  var authTabs = document.getElementById("authTabs");
  var tabLogin = document.getElementById("tabLogin");
  var tabRegister = document.getElementById("tabRegister");
  var form = document.getElementById("authForm");
  var title = document.getElementById("formTitle");
  var subtitle = document.getElementById("formSubtitle");
  var brandSubtitle = document.getElementById("brandSubtitle");
  var nicknameField = document.getElementById("nicknameField");
  var confirmField = document.getElementById("confirmField");
  var submitBtn = document.getElementById("submitBtn");
  var errorText = document.getElementById("errorText");
  var emailInput = document.getElementById("email");
  var passwordInput = document.getElementById("password");
  var confirmInput = document.getElementById("confirm");
  var nicknameInput = document.getElementById("nickname");
  var showPassword = document.getElementById("showPassword");
  var rememberInput = document.getElementById("remember");
  var mode = "login";

  function pulseAnimate(el, animName) {
    if (!el) return;
    var cls = "animate__" + animName;
    el.classList.remove("animate__animated", cls);
    void el.offsetWidth;
    el.classList.add("animate__animated", cls);
    el.addEventListener(
      "animationend",
      function handler() {
        el.classList.remove("animate__animated", cls);
        el.removeEventListener("animationend", handler);
      },
      { once: true },
    );
  }

  function setMode(next, animate) {
    var changed = mode !== next;
    mode = next;
    var isLogin = mode === "login";

    if (authTabs) authTabs.setAttribute("data-mode", mode);
    tabLogin.setAttribute("aria-selected", String(isLogin));
    tabRegister.setAttribute("aria-selected", String(!isLogin));
    tabLogin.classList.toggle("is-on", isLogin);
    tabRegister.classList.toggle("is-on", !isLogin);

    title.textContent = isLogin ? "欢迎回来" : "创建账号";
    subtitle.textContent = isLogin
      ? "登录后继续你的课堂观察与 AI 评教案训练。"
      : "只需几秒完成注册，开启你的教学能力实训档案。";
    if (brandSubtitle && changed) {
      brandSubtitle.textContent = isLogin
        ? "用时间戳证据链和六维评价框架，让每一次课堂观察与教学反思都有据可依、修改有迹可循。"
        : "加入第三只眼师范生实训平台，沉淀每一节微课学习、课堂打点与教案迭代的成长轨迹。";
      pulseAnimate(brandSubtitle, "fadeIn");
    }

    if (nicknameField) {
      nicknameField.classList.toggle("is-open", !isLogin);
      nicknameField.setAttribute("aria-hidden", String(isLogin));
    }
    if (confirmField) {
      confirmField.classList.toggle("is-open", !isLogin);
      confirmField.setAttribute("aria-hidden", String(isLogin));
    }
    submitBtn.textContent = isLogin ? "登录" : "创建账号并注册";
    passwordInput.autocomplete = isLogin ? "current-password" : "new-password";
    errorText.hidden = true;

    if (animate && changed) {
      pulseAnimate(title, isLogin ? "fadeInLeft" : "fadeInRight");
      pulseAnimate(subtitle, "fadeIn");
      pulseAnimate(submitBtn, "pulse");
    }
  }

  function showError(message, badInput) {
    errorText.textContent = message;
    errorText.hidden = false;
    pulseAnimate(errorText, "shakeX");
    pulseAnimate(submitBtn, "shakeX");
    if (badInput) {
      badInput.classList.add("te-field-invalid");
      pulseAnimate(badInput, "shakeX");
      window.setTimeout(function () {
        badInput.classList.remove("te-field-invalid");
      }, 1800);
    }
  }

  function fieldMessage(error) {
    if (error.details) {
      var keys = Object.keys(error.details);
      for (var i = 0; i < keys.length; i += 1) {
        if (error.details[keys[i]]) return error.details[keys[i]];
      }
    }
    return error.message || "操作失败，请稍后重试。";
  }

  function setBusy(busy, label) {
    if (!busy && submitBtn.classList.contains("te-btn-success-state")) return;
    submitBtn.disabled = busy;
    if (busy) {
      submitBtn.textContent = label;
    } else {
      submitBtn.textContent = mode === "login" ? "登录" : "创建账号并注册";
    }
  }

  function validate() {
    var email = emailInput.value.trim();
    var password = passwordInput.value;
    var nickname = nicknameInput.value.trim();
    var confirm = confirmInput.value;

    if (mode === "register" && !nickname) return { msg: "请填写昵称。", el: nicknameInput };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      return { msg: "请输入有效的邮箱地址。", el: emailInput };
    if (password.length < 8) return { msg: "密码至少需要 8 位字符。", el: passwordInput };
    if (mode === "register" && password !== confirm)
      return { msg: "两次输入的密码不一致。", el: confirmInput };
    return null;
  }

  function nextPage(user) {
    var role = user && user.role;
    var fallback =
      role === "admin"
        ? "admin.html"
        : role === "teacher"
          ? "teacher.html"
          : "home.html";
    var next = window.TE.param("next");
    if (!next) return fallback;
    var parts = next.split("?");
    var file = parts[0];
    if (!/^[A-Za-z0-9_-]+\.html$/.test(file)) return fallback;
    if (role !== "admin" && file === "admin.html") return fallback;
    if (role !== "admin" && role !== "teacher" && file === "teacher.html") return fallback;
    if (parts.length === 1 || !parts[1]) return file;
    var query = parts.slice(1).join("?");
    return /^[A-Za-z0-9_=&%.+-]+$/.test(query) ? file + "?" + query : file;
  }

  tabLogin.addEventListener("click", function () {
    setMode("login", true);
  });

  tabRegister.addEventListener("click", function () {
    setMode("register", true);
  });

  showPassword.addEventListener("change", function () {
    var type = showPassword.checked ? "text" : "password";
    passwordInput.type = type;
    confirmInput.type = type;
  });

  form.addEventListener("submit", function (event) {
    event.preventDefault();

    if (!window.TE_AUTH) {
      showError("登录模块未加载，请刷新页面后重试。");
      return;
    }

    var bad = validate();
    if (bad) {
      showError(bad.msg, bad.el);
      if (bad.el && bad.el.focus) bad.el.focus();
      return;
    }

    var email = emailInput.value.trim();
    var password = passwordInput.value;
    var nickname = nicknameInput.value.trim();
    var confirm = confirmInput.value;

    errorText.hidden = true;
    setBusy(true, mode === "login" ? "登录中…" : "注册中…");

    var task;
    if (mode === "login") {
      task = window.TE_AUTH
        .login(email, password, rememberInput.checked)
        .then(function (user) {
          var role = user && user.role;
          var label =
            role === "admin"
              ? "管理员登录成功"
              : role === "teacher"
                ? "指导教师登录成功"
                : "登录成功";
          var desc =
            role === "admin"
              ? "欢迎回来，" + user.nickname + "，正在进入管理后台。"
              : role === "teacher"
                ? "欢迎回来，" + user.nickname + "，正在进入教师评阅工作台。"
                : "欢迎回来，" + user.nickname + "。";
          submitBtn.classList.add("te-btn-success-state");
          submitBtn.innerHTML =
            '<span class="inline-flex items-center gap-2">' +
            '<span class="te-check-wrap" aria-hidden="true"><svg class="te-check-svg" viewBox="0 0 24 24"><circle class="te-check-circle" cx="12" cy="12" r="11" /><path class="te-check-path" d="M7 12.5l3.2 3.3L17.2 8.8" /></svg></span>' +
            "<span>" + label + "</span></span>";
          pulseAnimate(submitBtn, "bounceIn");
          window.TE.toast(label, desc, "success");
          setTimeout(function () {
            window.location.href = nextPage(user);
          }, 720);
        });
    } else {
      task = window.TE_AUTH
        .register({
          nickname: nickname,
          email: email,
          password: password,
          confirmPassword: confirm,
        })
        .then(function (user) {
          window.TE.toast(
            "注册成功，请登录",
            "账号已写入数据库：" + user.email,
            "success",
          );
          setMode("login");
          emailInput.value = email;
          passwordInput.value = "";
          confirmInput.value = "";
          passwordInput.focus();
        });
    }

    task
      .catch(function (error) {
        var text = fieldMessage(error);
        showError(text, passwordInput);
        window.TE.toast(
          mode === "login" ? "登录失败" : "注册失败",
          text,
          "error",
        );
      })
      .then(function () {
        setBusy(false);
      });
  });

  document.getElementById("forgot").addEventListener("click", function (e) {
    e.preventDefault();
    window.TE.toast(
      "密码重置说明",
      "请联系平台管理员在管理后台「用户管理」中为你重置密码。",
      "info",
    );
  });

  var fillStudentBtn = document.getElementById("fillStudentDemo");
  if (fillStudentBtn) {
    fillStudentBtn.addEventListener("click", function () {
      setMode("login");
      emailInput.value = "linsiqi@example.com";
      passwordInput.value = "demo1234";
      errorText.hidden = true;
    });
  }

  var fillTeacherBtn = document.getElementById("fillTeacherDemo");
  if (fillTeacherBtn) {
    fillTeacherBtn.addEventListener("click", function () {
      setMode("login");
      emailInput.value = "teacher@thirdeye.edu.cn";
      passwordInput.value = "teacher1234";
      errorText.hidden = true;
    });
  }

  var fillAdminBtn = document.getElementById("fillAdminDemo");
  if (fillAdminBtn) {
    fillAdminBtn.addEventListener("click", function () {
      setMode("login");
      emailInput.value = "admin@thirdeye.edu.cn";
      passwordInput.value = "admin1234";
      errorText.hidden = true;
    });
  }

  setMode("login");
})();
