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

    title.textContent = isLogin ? "欢迎回来" : "创建备考账号";
    subtitle.textContent = isLogin
      ? "登录账号，继续你的教资备考进度。"
      : "只需几秒完成注册，开启信师通专属备考档案。";

    if (brandSubtitle && changed) {
      brandSubtitle.textContent = isLogin
        ? "把高中信息技术教资科一、科二、科三与面试收进一张极简书桌。没有冗余干扰，打开即练、直击拿分点。"
        : "加入信师通高中信息技术教资备考平台，沉淀全科真题、教案迭代与无生试讲表现。";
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

  function showError(msg, badInput) {
    errorText.textContent = msg;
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

  function nextPage(user) {
    var role = user && user.role;
    if (role === "admin") return "admin.html";
    if (role === "teacher") return "teacher.html";
    var next = window.TE.param("next");
    if (next && /^[A-Za-z0-9_-]+\.html(\?[A-Za-z0-9_=&%.+-]+)?$/.test(next) && !next.startsWith("admin") && !next.startsWith("teacher")) {
      return next;
    }
    return "home.html";
  }

  tabLogin.addEventListener("click", function () { setMode("login", true); });
  tabRegister.addEventListener("click", function () { setMode("register", true); });
  showPassword.addEventListener("change", function () {
    var type = showPassword.checked ? "text" : "password";
    passwordInput.type = type;
    confirmInput.type = type;
  });

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    var email = emailInput.value.trim();
    var password = passwordInput.value;
    var nickname = nicknameInput.value.trim();
    var confirm = confirmInput.value;

    if (mode === "register" && !nickname) {
      showError("请填写昵称。", nicknameInput);
      nicknameInput.focus();
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showError("请输入有效的邮箱地址。", emailInput);
      emailInput.focus();
      return;
    }
    if (password.length < 8) {
      showError("密码至少需要 8 位字符。", passwordInput);
      passwordInput.focus();
      return;
    }
    if (mode === "register" && password !== confirm) {
      showError("两次输入的密码不一致。", confirmInput);
      confirmInput.focus();
      return;
    }

    errorText.hidden = true;
    submitBtn.disabled = true;
    submitBtn.textContent = mode === "login" ? "登录中…" : "注册中…";

    var task =
      mode === "login"
        ? window.TE_AUTH.login(email, password, rememberInput.checked).then(function (user) {
            var role = user && user.role;
            var label = role === "admin" ? "管理员登录成功" : role === "teacher" ? "指导教师登录成功" : "登录成功";
            submitBtn.classList.add("te-btn-success-state");
            submitBtn.innerHTML =
              '<span class="inline-flex items-center gap-2">' +
              '<span class="te-check-wrap" aria-hidden="true"><svg class="te-check-svg" viewBox="0 0 24 24"><circle class="te-check-circle" cx="12" cy="12" r="11" /><path class="te-check-path" d="M7 12.5l3.2 3.3L17.2 8.8" /></svg></span>' +
              "<span>" + label + "</span></span>";
            pulseAnimate(submitBtn, "bounceIn");
            window.TE.toast(label, "欢迎回来，" + user.nickname, "success");
            var dest = nextPage(user);
            setTimeout(function () {
              window.location.href = "welcome.html?next=" + encodeURIComponent(dest);
            }, 520);
          })
        : window.TE_AUTH.register({ nickname: nickname, email: email, password: password, confirmPassword: confirm }).then(function (user) {
            window.TE.toast("注册成功，请登录", "账号已创建：" + user.email, "success");
            setMode("login", true);
            emailInput.value = email;
            passwordInput.value = "";
            confirmInput.value = "";
            passwordInput.focus();
          });

    task.catch(function (err) {
      showError(err.message || "操作失败，请稍后重试。", passwordInput);
    }).then(function () {
      if (!submitBtn.classList.contains("te-btn-success-state")) {
        submitBtn.disabled = false;
        submitBtn.textContent = mode === "login" ? "登录" : "创建账号并注册";
      }
    });
  });

  document.getElementById("forgot").addEventListener("click", function (e) {
    e.preventDefault();
    window.TE.toast("忘记密码", "请联系平台管理员在管理后台「用户与权限」中重置密码。", "info");
  });

  function fillDemo(em, pw) {
    setMode("login", true);
    emailInput.value = em;
    passwordInput.value = pw;
    errorText.hidden = true;
    pulseAnimate(emailInput, "pulse");
    pulseAnimate(passwordInput, "pulse");
  }

  document.getElementById("fillStudentDemo").addEventListener("click", function () {
    fillDemo("student@infoteach.edu.cn", "demo1234");
  });
  document.getElementById("fillTeacherDemo").addEventListener("click", function () {
    fillDemo("teacher@infoteach.edu.cn", "teacher1234");
  });
  document.getElementById("fillAdminDemo").addEventListener("click", function () {
    fillDemo("admin@infoteach.edu.cn", "admin1234");
  });

  setMode("login", false);
})();
