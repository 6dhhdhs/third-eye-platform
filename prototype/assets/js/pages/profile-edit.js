/* =========================================================
 * 编辑资料页
 * GET  /api/profile
 * PATCH /api/users/me
 * POST /api/users/me/avatar
 * DELETE /api/users/me/avatar
 * ========================================================= */
(function initProfileEdit() {
  "use strict";

  var form = document.getElementById("profileForm");
  var nickname = document.getElementById("nickname");
  var email = document.getElementById("email");
  var age = document.getElementById("age");
  var bio = document.getElementById("bio");
  var bioCount = document.getElementById("bioCount");
  var errorText = document.getElementById("errorText");
  var saveBtn = document.getElementById("saveBtn");
  var avatarPreview = document.getElementById("avatarPreview");
  var avatarInput = document.getElementById("avatarInput");
  var avatarUploadBtn = document.getElementById("avatarUploadBtn");
  var avatarRemoveBtn = document.getElementById("avatarRemoveBtn");
  var avatarStatus = document.getElementById("avatarStatus");
  var user = null;

  function assetUrl(path) {
    if (!path) return "";
    if (window.TE_AUTH && window.TE_AUTH.resolveAssetUrl) {
      return window.TE_AUTH.resolveAssetUrl(path);
    }
    if (/^https?:\/\//i.test(path)) return path;
    return (window.TE_AUTH ? window.TE_AUTH.API_BASE : "") + path;
  }

  function showError(message) {
    errorText.textContent = message;
    errorText.hidden = !message;
  }

  function renderAvatar() {
    if (!user) return;
    if (user.avatarUrl) {
      avatarPreview.textContent = "";
      avatarPreview.style.backgroundImage = 'url("' + assetUrl(user.avatarUrl) + '")';
      avatarPreview.style.backgroundSize = "cover";
      avatarPreview.style.backgroundPosition = "center";
    } else {
      avatarPreview.style.backgroundImage =
        "linear-gradient(135deg,#1F3D4F,#17212D,#B26B3F)";
      avatarPreview.textContent = Array.from(user.nickname || "?")[0] || "?";
    }
  }

  function renderUser(next) {
    user = next || {};
    nickname.value = user.nickname || "";
    email.value = user.email || "";
    age.value = user.age == null ? "" : user.age;
    bio.value = user.bio || "";
    bioCount.textContent = bio.value.length + " / 200";
    var radios = form.querySelectorAll('input[name="gender"]');
    radios.forEach(function (radio) {
      radio.checked = radio.value === (user.gender || "undisclosed");
    });
    renderAvatar();
  }

  function validate() {
    var name = nickname.value.trim();
    if (name.length < 2 || name.length > 20) {
      return "昵称需为 2—20 个字符。";
    }
    if (age.value !== "") {
      var value = Number(age.value);
      if (!Number.isInteger(value) || value < 6 || value > 100) {
        return "年龄需为 6—100 之间的整数。";
      }
    }
    if (bio.value.length > 200) {
      return "个人简介不能超过 200 字。";
    }
    return "";
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    var problem = validate();
    if (problem) {
      showError(problem);
      return;
    }
    showError("");
    saveBtn.disabled = true;
    saveBtn.textContent = "正在保存…";
    var gender = form.querySelector('input[name="gender"]:checked');
    window.TE_API.patch("/api/users/me", {
      nickname: nickname.value.trim(),
      gender: gender ? gender.value : "undisclosed",
      age: age.value === "" ? null : Number(age.value),
      bio: bio.value.trim(),
    })
      .then(function (data) {
        window.TE_AUTH.applyUser(data.user);
        user = data.user;
        window.TE.toast("资料已保存", "头像、昵称与个人信息已同步到档案。", "success");
        window.setTimeout(function () {
          window.location.href = "profile.html";
        }, 600);
      })
      .catch(function (error) {
        showError(error.message || "保存失败，请稍后重试。");
        saveBtn.disabled = false;
        saveBtn.textContent = "保存资料";
      });
  });

  bio.addEventListener("input", function () {
    bioCount.textContent = bio.value.length + " / 200";
  });

  avatarUploadBtn.addEventListener("click", function () {
    avatarInput.click();
  });

  avatarInput.addEventListener("change", function () {
    var file = avatarInput.files && avatarInput.files[0];
    if (!file) return;
    if (["image/jpeg", "image/png", "image/webp"].indexOf(file.type) === -1) {
      showError("头像仅支持 JPG、PNG、WebP。");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      showError("头像文件不能超过 2 MB。");
      return;
    }
    showError("");
    var formData = new FormData();
    formData.append("avatar", file);
    avatarStatus.textContent = "正在上传…";
    avatarUploadBtn.disabled = true;
    window.TE_API.upload("/api/users/me/avatar", formData)
      .then(function (data) {
        user = data.user;
        window.TE_AUTH.applyUser(data.user);
        renderAvatar();
        avatarStatus.textContent = "头像已更新";
        window.TE.toast("头像已更新", "新头像已保存到服务器。", "success");
      })
      .catch(function (error) {
        avatarStatus.textContent = "";
        window.TE_API.toastError(error, "头像上传失败");
      })
      .then(function () {
        avatarUploadBtn.disabled = false;
        avatarInput.value = "";
      });
  });

  avatarRemoveBtn.addEventListener("click", function () {
    avatarRemoveBtn.disabled = true;
    window.TE_API.del("/api/users/me/avatar")
      .then(function (data) {
        user = data.user;
        window.TE_AUTH.applyUser(data.user);
        renderAvatar();
        avatarStatus.textContent = "已恢复默认头像";
      })
      .catch(function (error) {
        window.TE_API.toastError(error, "恢复默认头像失败");
      })
      .then(function () {
        avatarRemoveBtn.disabled = false;
      });
  });

  /* ---------------- 修改密码 ---------------- */
  var passwordForm = document.getElementById("passwordForm");
  var oldPasswordInput = document.getElementById("oldPassword");
  var newPasswordInput = document.getElementById("newPassword");
  var confirmPasswordInput = document.getElementById("confirmNewPassword");
  var pwdErrorText = document.getElementById("pwdErrorText");
  var pwdSaveBtn = document.getElementById("pwdSaveBtn");

  function showPwdError(message) {
    if (!pwdErrorText) return;
    pwdErrorText.textContent = message;
    pwdErrorText.hidden = !message;
  }

  if (passwordForm) {
    passwordForm.addEventListener("submit", function (event) {
      event.preventDefault();
      var oldPassword = oldPasswordInput ? oldPasswordInput.value : "";
      var newPassword = newPasswordInput ? newPasswordInput.value : "";
      var confirmNew = confirmPasswordInput ? confirmPasswordInput.value : "";

      if (!oldPassword) return showPwdError("请输入当前密码。");
      if (newPassword.length < 8) return showPwdError("新密码至少需要 8 位字符。");
      if (newPassword === oldPassword) return showPwdError("新密码不能与当前密码相同。");
      if (newPassword !== confirmNew) return showPwdError("两次输入的新密码不一致。");

      showPwdError("");
      if (pwdSaveBtn) {
        pwdSaveBtn.disabled = true;
        pwdSaveBtn.textContent = "正在更新…";
      }

      window.TE_API.put("/api/users/me/password", {
        oldPassword: oldPassword,
        newPassword: newPassword,
      })
        .then(function () {
          window.TE.toast(
            "密码已更新",
            "为保障账号安全，请使用新密码重新登录。",
            "success",
          );
          if (window.TE_AUTH && window.TE_AUTH.clearSession) {
            window.TE_AUTH.clearSession();
          }
          window.setTimeout(function () {
            window.location.replace("login.html");
          }, 800);
        })
        .catch(function (error) {
          var message =
            (error && error.details && (error.details.oldPassword || error.details.newPassword)) ||
            (error && error.message) ||
            "密码更新失败，请重试。";
          showPwdError(message);
          if (pwdSaveBtn) {
            pwdSaveBtn.disabled = false;
            pwdSaveBtn.textContent = "更新密码";
          }
        });
    });
  }

  function boot() {
    var cached = window.TE_AUTH.getUser();
    if (cached) renderUser(cached);
    window.TE_API.get("/api/profile")
      .then(function (data) {
        renderUser(data.user);
      })
      .catch(function (error) {
        window.TE_API.toastError(error, "资料加载失败");
      });
  }

  boot();
})();
