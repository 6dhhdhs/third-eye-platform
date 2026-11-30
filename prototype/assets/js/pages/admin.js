/* =========================================================
 * 第三只眼 · 后台管理系统（Admin Console）
 * 仅 role === 'admin' 可访问；全模块直连 /api/admin/* 实时落库
 * ========================================================= */
(function initAdminConsole() {
  "use strict";

  var SECTION_META = {
    overview: ["数据总览", "实时掌握全平台用户、课程、观察实训与 LRS 行为运行状态"],
    users: ["用户与权限管理", "搜索用户、新建账号、分配角色、启禁用状态与重置密码"],
    courses: ["课程与章节管理", "管理课程发布状态、维护微课章节顺序与视频时长"],
    videos: ["教学视频素材库", "上传本地 MP4/WebM 教学视频或登记外链，供课程章节与课堂观察复用"],
    observations: ["课堂观察任务管理", "配置课堂观察课例任务并监测标注与评课参与度"],
    submissions: ["学习内容审阅", "查看全平台师范生提交的教案评价、课堂评课与说课记录"],
    xapi: ["xAPI 行为日志（LRS）", "实时追溯全站学习行为语句，支撑多模态分析与教学审计"],
    system: ["系统与数据库状态", "查看服务运行信息、AI 诊断配置、迁移版本与数据表规模"],
  };

  var ROLE_BADGE = {
    admin: ["管理员", "bg-[#B26B3F]/15 text-[#9E5B32]"],
    teacher: ["指导教师", "bg-primary/10 text-primary"],
    student: ["师范生", "bg-surface-container text-on-surface-variant"],
  };

  var PUBLISH_BADGE = {
    published: ["已发布", "bg-tertiary-fixed/70 text-tertiary"],
    draft: ["草稿", "bg-surface-container text-on-surface-variant"],
    archived: ["已下架", "bg-error-container/60 text-error"],
  };

  var VERB_LABELS = {
    experienced: "观看学习",
    answered: "课堂打点",
    submitted: "提交评课/说课",
    completed: "完成任务/打卡",
    responded: "教学反思",
  };

  var state = {
    section: "overview",
    userPage: 1,
    subType: "plans",
    subPage: 1,
    xapiPage: 1,
    activeCourseId: null,
    coursesCache: [],
    videosCache: [],
    tasksCache: [],
    lessonsBrief: [],
    modalSubmitHandler: null,
  };

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function shortTime(value) {
    if (!value) return "—";
    return String(value).slice(0, 16).replace("T", " ");
  }

  function badge(label, cls) {
    return '<span class="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ' + cls + '">' + esc(label) + "</span>";
  }

  function renderPager(hostId, data, onPage) {
    var host = document.getElementById(hostId);
    if (!host) return;
    var page = Number(data.page || 1);
    var totalPages = Number(data.totalPages || 1);
    var total = Number(data.total || 0);
    host.innerHTML =
      "<span>共 " + total + " 条记录 · 第 " + page + " / " + totalPages + " 页</span>" +
      '<div class="flex items-center gap-2">' +
      '<button type="button" data-prev class="rounded-lg border border-outline-variant px-2.5 py-1 hover:bg-surface-container-low disabled:opacity-40"' +
      (page <= 1 ? " disabled" : "") + ">上一页</button>" +
      '<button type="button" data-next class="rounded-lg border border-outline-variant px-2.5 py-1 hover:bg-surface-container-low disabled:opacity-40"' +
      (page >= totalPages ? " disabled" : "") + ">下一页</button></div>";
    var prev = host.querySelector("[data-prev]");
    var next = host.querySelector("[data-next]");
    if (prev) prev.addEventListener("click", function () { onPage(page - 1); });
    if (next) next.addEventListener("click", function () { onPage(page + 1); });
  }

  /* ---------------- 通用表单弹窗 ---------------- */
  var modal = document.getElementById("adminModal");
  var modalTitle = document.getElementById("adminModalTitle");
  var modalBody = document.getElementById("adminModalBody");
  var modalError = document.getElementById("adminModalError");
  var modalForm = document.getElementById("adminModalForm");
  var modalSubmit = document.getElementById("adminModalSubmit");

  function closeModal() {
    if (modal) modal.hidden = true;
    state.modalSubmitHandler = null;
  }

  function openModal(title, bodyHtml, onSubmit, submitText) {
    modalTitle.textContent = title;
    modalBody.innerHTML = bodyHtml;
    modalError.hidden = true;
    modalError.textContent = "";
    modalSubmit.disabled = false;
    modalSubmit.textContent = submitText || "保存";
    state.modalSubmitHandler = onSubmit;
    modal.hidden = false;
    var firstInput = modalBody.querySelector("input, select, textarea");
    if (firstInput) firstInput.focus();
  }

  function showModalError(msg) {
    modalError.textContent = msg;
    modalError.hidden = !msg;
  }

  document.getElementById("adminModalClose").addEventListener("click", closeModal);
  document.getElementById("adminModalCancel").addEventListener("click", closeModal);
  modal.addEventListener("click", function (e) {
    if (e.target === modal) closeModal();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !modal.hidden) closeModal();
  });

  modalForm.addEventListener("submit", function (e) {
    e.preventDefault();
    if (!state.modalSubmitHandler) return;
    showModalError("");
    modalSubmit.disabled = true;
    Promise.resolve()
      .then(function () {
        return state.modalSubmitHandler(new FormData(modalForm));
      })
      .then(function () {
        closeModal();
      })
      .catch(function (error) {
        var msg = (error && error.message) || "操作失败，请检查填写内容。";
        if (error && error.details) {
          var firstKey = Object.keys(error.details)[0];
          if (firstKey && error.details[firstKey]) msg = error.details[firstKey];
        }
        showModalError(msg);
      })
      .then(function () {
        modalSubmit.disabled = false;
      });
  });

  /* ---------------- 导航切换 ---------------- */
  function switchSection(name) {
    state.section = name;
    var meta = SECTION_META[name] || ["后台管理", ""];
    document.getElementById("adminViewTitle").textContent = meta[0];
    document.getElementById("adminViewDesc").textContent = meta[1];

    document.querySelectorAll(".admin-nav-btn").forEach(function (btn) {
      var active = btn.getAttribute("data-section") === name;
      btn.className =
        "admin-nav-btn flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] font-medium transition-colors " +
        (active
          ? "bg-white/15 text-white"
          : "text-white/75 hover:bg-white/10 hover:text-white");
    });

    document.querySelectorAll(".admin-section").forEach(function (sec) {
      var show = sec.id === "sec-" + name;
      sec.hidden = !show;
      if (show && window.TE_FLUID && window.TE_FLUID.playAnimate) {
        window.TE_FLUID.playAnimate(sec, "fadeIn");
      }
    });

    loadCurrentSection();
  }

  document.querySelectorAll(".admin-nav-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      switchSection(btn.getAttribute("data-section"));
    });
  });

  document.querySelectorAll("[data-jump]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      switchSection(btn.getAttribute("data-jump"));
    });
  });

  document.getElementById("adminRefreshBtn").addEventListener("click", function () {
    loadCurrentSection();
    window.TE.toast("已刷新", "当前模块数据已同步最新服务器状态。", "info");
  });

  function loadCurrentSection() {
    if (state.section === "overview") return loadOverview();
    if (state.section === "users") return loadUsers(state.userPage);
    if (state.section === "courses") return loadCourses();
    if (state.section === "videos") return loadAdminVideos();
    if (state.section === "observations") return loadObservationTasks();
    if (state.section === "submissions") return loadSubmissions(state.subType, state.subPage);
    if (state.section === "xapi") return loadXapiLogs(state.xapiPage);
    if (state.section === "system") return loadSystem();
  }

  /* =========================================================
   * 1. 数据总览
   * ========================================================= */
  function loadOverview() {
    window.TE_API.get("/api/admin/overview")
      .then(function (data) {
        var m = data.metrics;
        var kpis = [
          {
            label: "平台注册用户",
            value: m.users.total,
            sub: "师范生 " + m.users.students + " · 教师 " + m.users.teachers + " · 管理员 " + m.users.admins,
            icon: "group",
            color: "text-primary bg-primary/10",
          },
          {
            label: "已发布课程 / 章节",
            value: m.courses.published + " / " + m.courses.lessons,
            sub: "课程总数 " + m.courses.total + " 门 · 打卡人次 " + m.checkins.total,
            icon: "library_books",
            color: "text-tertiary bg-tertiary-fixed/70",
          },
          {
            label: "课堂观察与评课",
            value: m.observations.annotations,
            sub: "观察任务 " + m.observations.tasks + " · 已提交评课 " + m.observations.reviews + " 份",
            icon: "frame_inspect",
            color: "text-[#B26B3F] bg-[#B26B3F]/10",
          },
          {
            label: "教案评价 & 说课",
            value: m.evaluations.plansTotal + m.evaluations.speakingTotal,
            sub: "教案 " + m.evaluations.plansTotal + " 份 · 说课 " + m.evaluations.speakingTotal + " 份 · xAPI " + m.xapiTotal + " 条",
            icon: "fact_check",
            color: "text-primary bg-surface-container",
          },
        ];

        document.getElementById("overviewKpis").innerHTML = kpis
          .map(function (k) {
            return (
              '<div class="rounded-2xl border border-outline-variant/70 bg-white p-5 shadow-card">' +
              '<div class="flex items-center justify-between">' +
              '<span class="text-[12px] font-medium text-on-surface-variant">' + esc(k.label) + "</span>" +
              '<span class="flex h-9 w-9 items-center justify-center rounded-xl ' + k.color + '">' +
              '<span class="material-symbols-outlined notranslate text-[20px]" translate="no">' + k.icon + "</span></span></div>" +
              '<div class="tabular mt-2 text-[26px] font-bold text-primary">' + esc(k.value) + "</div>" +
              '<div class="mt-2 border-t border-surface-container pt-2 text-[12px] text-outline">' + esc(k.sub) + "</div></div>"
            );
          })
          .join("");

        document.getElementById("overviewXapiTotal").textContent = "累计 " + m.xapiTotal + " 条语句";
        var verbs = data.xapiVerbs || [];
        var maxCnt = verbs.reduce(function (acc, item) { return Math.max(acc, item.count); }, 1);
        document.getElementById("overviewXapiBars").innerHTML = verbs.length
          ? verbs
              .map(function (item) {
                var pct = Math.max(6, Math.round((item.count / maxCnt) * 100));
                return (
                  '<div><div class="mb-1 flex items-center justify-between text-[12px]">' +
                  '<span class="font-medium text-on-surface">' + esc(VERB_LABELS[item.verb] || item.verb) +
                  ' <code class="text-[11px] text-outline">(' + esc(item.verb) + ")</code></span>" +
                  '<b class="tabular text-primary">' + item.count + "</b></div>" +
                  '<div class="h-2 w-full overflow-hidden rounded-full bg-surface-container">' +
                  '<div class="h-full rounded-full bg-primary" style="width:' + pct + '%"></div></div></div>'
                );
              })
              .join("")
          : '<p class="text-[13px] text-outline">暂无 xAPI 行为记录。</p>';

        document.getElementById("overviewRecentUsers").innerHTML = (data.recentUsers || [])
          .map(function (u) {
            var rb = ROLE_BADGE[u.role] || ROLE_BADGE.student;
            var sb = u.status === "disabled" ? ["已禁用", "bg-error-container/60 text-error"] : ["正常", "bg-tertiary-fixed/70 text-tertiary"];
            return (
              "<tr>" +
              '<td class="py-2.5 font-semibold text-primary">' + esc(u.nickname) + "</td>" +
              '<td class="py-2.5 text-on-surface-variant">' + esc(u.email) + "</td>" +
              '<td class="py-2.5">' + badge(rb[0], rb[1]) + "</td>" +
              '<td class="py-2.5">' + badge(sb[0], sb[1]) + "</td>" +
              '<td class="tabular py-2.5 text-right text-outline">' + esc(shortTime(u.createdAt)) + "</td></tr>"
            );
          })
          .join("");

        document.getElementById("overviewRecentPlans").innerHTML = (data.recentPlans || []).length
          ? data.recentPlans
              .map(function (p) {
                return (
                  '<div class="flex items-center justify-between gap-3 py-3">' +
                  '<div class="min-w-0"><div class="truncate font-semibold text-primary">' + esc(p.planTitle) + "</div>" +
                  '<div class="text-[12px] text-outline">' + esc(p.userName) + " · " + esc(p.grade) + esc(p.subject) + " · " + esc(shortTime(p.createdAt)) + "</div></div>" +
                  '<span class="shrink-0 font-semibold text-accent">' + (p.totalScore == null ? p.status : p.totalScore + " 分") + "</span></div>"
                );
              })
              .join("")
          : '<p class="py-4 text-outline">暂无教案评价提交。</p>';

        document.getElementById("overviewRecentReviews").innerHTML = (data.recentReviews || []).length
          ? data.recentReviews
              .map(function (r) {
                var scores = r.status === "submitted"
                  ? "注意 " + (r.noticing ?? "—") + " / 推理 " + (r.reasoning ?? "—") + " / 表述 " + (r.expressing ?? "—")
                  : "草稿未提交";
                return (
                  '<div class="flex items-center justify-between gap-3 py-3">' +
                  '<div class="min-w-0"><div class="truncate font-semibold text-primary">' + esc(r.taskTitle) + "</div>" +
                  '<div class="text-[12px] text-outline">' + esc(r.userName) + " · " + esc(shortTime(r.submittedAt)) + "</div></div>" +
                  '<span class="shrink-0 text-[12px] font-medium text-primary">' + esc(scores) + "</span></div>"
                );
              })
              .join("")
          : '<p class="py-4 text-outline">暂无课堂评课记录。</p>';
      })
      .catch(function (err) {
        window.TE_API.toastError(err, "总览数据加载失败");
      });
  }

  /* =========================================================
   * 2. 用户与权限管理
   * ========================================================= */
  function loadUsers(page) {
    state.userPage = page || 1;
    var q = document.getElementById("userSearchInput").value.trim();
    var role = document.getElementById("userRoleFilter").value;
    var status = document.getElementById("userStatusFilter").value;
    var me = window.TE_AUTH.getUser();

    window.TE_API.get("/api/admin/users", { q: q, role: role, status: status, page: state.userPage, limit: 10 })
      .then(function (data) {
        var tbody = document.getElementById("usersTableBody");
        var items = data.items || [];
        if (items.length === 0) {
          tbody.innerHTML = '<tr><td colspan="6" class="px-5 py-8 text-center text-outline">没有匹配的用户记录。</td></tr>';
        } else {
          tbody.innerHTML = items
            .map(function (u) {
              var isSelf = me && Number(me.id) === Number(u.id);
              var rb = ROLE_BADGE[u.role] || ROLE_BADGE.student;
              var isDisabled = u.status === "disabled";
              return (
                '<tr class="hover:bg-surface/50">' +
                '<td class="px-5 py-3.5"><div class="font-semibold text-primary">#' + u.id + " " + esc(u.nickname) + (isSelf ? ' <span class="text-[11px] text-accent">(当前)</span>' : "") + "</div>" +
                '<div class="text-[11px] text-outline">注册于 ' + esc(shortTime(u.createdAt)) + "</div></td>" +
                '<td class="px-5 py-3.5"><div>' + esc(u.email || "—") + '</div><div class="text-[11px] text-outline">@' + esc(u.username) + "</div></td>" +
                '<td class="px-5 py-3.5">' + badge(rb[0], rb[1]) + "</td>" +
                '<td class="px-5 py-3.5">' + (isDisabled ? badge("已禁用", "bg-error-container/60 text-error") : badge("正常", "bg-tertiary-fixed/70 text-tertiary")) + "</td>" +
                '<td class="px-5 py-3.5 text-[12px] text-on-surface-variant">打卡 ' + u.checkinDays + " 天 · 标注 " + u.annotationCount + " · 教案 " + u.planCount + "</td>" +
                '<td class="px-5 py-3.5 text-right"><div class="inline-flex items-center gap-2">' +
                '<button type="button" data-edit-user="' + u.id + '" data-u-name="' + esc(u.nickname) + '" data-u-role="' + esc(u.role) + '" data-u-status="' + esc(u.status) + '" class="rounded-lg border border-outline-variant px-2.5 py-1 text-[12px] text-primary hover:bg-surface-container-low">编辑</button>' +
                '<button type="button" data-reset-pwd="' + u.id + '" data-u-name="' + esc(u.nickname) + '" class="rounded-lg border border-outline-variant px-2.5 py-1 text-[12px] text-on-surface-variant hover:bg-surface-container-low">重置密码</button>' +
                (!isSelf
                  ? '<button type="button" data-toggle-status="' + u.id + '" data-next-status="' + (isDisabled ? "active" : "disabled") + '" data-u-name="' + esc(u.nickname) + '" class="rounded-lg px-2.5 py-1 text-[12px] font-medium ' +
                    (isDisabled ? "bg-tertiary-fixed/70 text-tertiary" : "bg-error-container/60 text-error") + '">' +
                    (isDisabled ? "启用" : "禁用") + "</button>"
                  : "") +
                "</div></td></tr>"
              );
            })
            .join("");

          tbody.querySelectorAll("[data-edit-user]").forEach(function (btn) {
            btn.addEventListener("click", function () {
              var id = Number(btn.getAttribute("data-edit-user"));
              var curName = btn.getAttribute("data-u-name");
              var curRole = btn.getAttribute("data-u-role");
              var curStatus = btn.getAttribute("data-u-status");
              openModal(
                "编辑用户 #" + id,
                '<div><label class="mb-1 block text-[12px] font-medium">昵称</label><input name="nickname" value="' + esc(curName) + '" required class="h-10 w-full rounded-lg border border-outline-variant px-3 text-[13px]" /></div>' +
                '<div><label class="mb-1 block text-[12px] font-medium">角色</label><select name="role" class="h-10 w-full rounded-lg border border-outline-variant px-3 text-[13px]">' +
                '<option value="student"' + (curRole === "student" ? " selected" : "") + '>师范生 (student)</option>' +
                '<option value="teacher"' + (curRole === "teacher" ? " selected" : "") + '>指导教师 (teacher)</option>' +
                '<option value="admin"' + (curRole === "admin" ? " selected" : "") + '>管理员 (admin)</option></select></div>' +
                '<div><label class="mb-1 block text-[12px] font-medium">账号状态</label><select name="status" class="h-10 w-full rounded-lg border border-outline-variant px-3 text-[13px]">' +
                '<option value="active"' + (curStatus === "active" ? " selected" : "") + '>正常启用</option>' +
                '<option value="disabled"' + (curStatus === "disabled" ? " selected" : "") + '>禁用（不可登录）</option></select></div>',
                function (fd) {
                  return window.TE_API.patch("/api/admin/users/" + id, {
                    nickname: fd.get("nickname"),
                    role: fd.get("role"),
                    status: fd.get("status"),
                  }).then(function () {
                    window.TE.toast("更新成功", "用户信息已同步保存到数据库。", "success");
                    loadUsers(state.userPage);
                  });
                },
              );
            });
          });

          tbody.querySelectorAll("[data-reset-pwd]").forEach(function (btn) {
            btn.addEventListener("click", function () {
              var id = Number(btn.getAttribute("data-reset-pwd"));
              var name = btn.getAttribute("data-u-name");
              openModal(
                "重置用户密码 · " + name,
                '<div><label class="mb-1 block text-[12px] font-medium">新密码（至少 8 位）</label><input name="newPassword" type="password" placeholder="输入新的登录密码" required class="h-10 w-full rounded-lg border border-outline-variant px-3 text-[13px]" /></div>',
                function (fd) {
                  return window.TE_API.post("/api/admin/users/" + id + "/reset-password", {
                    newPassword: fd.get("newPassword"),
                  }).then(function () {
                    window.TE.toast("密码已重置", "已为「" + name + "」更新登录密码。", "success");
                  });
                },
                "确认重置",
              );
            });
          });

          tbody.querySelectorAll("[data-toggle-status]").forEach(function (btn) {
            btn.addEventListener("click", function () {
              var id = Number(btn.getAttribute("data-toggle-status"));
              var nextStatus = btn.getAttribute("data-next-status");
              var name = btn.getAttribute("data-u-name");
              window.TE.confirm({
                title: nextStatus === "disabled" ? "禁用该账号？" : "恢复启用该账号？",
                message:
                  nextStatus === "disabled"
                    ? "禁用「" + name + "」后，该账号将无法登录和调用任何业务接口。"
                    : "启用「" + name + "」后，该账号可立即恢复正常使用。",
                confirmText: nextStatus === "disabled" ? "确认禁用" : "确认启用",
                danger: nextStatus === "disabled",
              }).then(function (ok) {
                if (!ok) return;
                window.TE_API.patch("/api/admin/users/" + id, { status: nextStatus })
                  .then(function () {
                    window.TE.toast("状态已更新", "账号「" + name + "」已" + (nextStatus === "disabled" ? "禁用" : "启用") + "。", "success");
                    loadUsers(state.userPage);
                  })
                  .catch(function (err) {
                    window.TE_API.toastError(err, "操作失败");
                  });
              });
            });
          });
        }
        renderPager("usersPager", data, loadUsers);
      })
      .catch(function (err) {
        window.TE_API.toastError(err, "用户列表加载失败");
      });
  }

  document.getElementById("userFilterBtn").addEventListener("click", function () { loadUsers(1); });
  document.getElementById("userSearchInput").addEventListener("keydown", function (e) {
    if (e.key === "Enter") loadUsers(1);
  });

  document.getElementById("openCreateUserBtn").addEventListener("click", function () {
    openModal(
      "新建平台账号",
      '<div><label class="mb-1 block text-[12px] font-medium">昵称 *</label><input name="nickname" placeholder="例如：张明老师" required class="h-10 w-full rounded-lg border border-outline-variant px-3 text-[13px]" /></div>' +
      '<div><label class="mb-1 block text-[12px] font-medium">邮箱 *</label><input name="email" type="email" placeholder="teacher@example.com" required class="h-10 w-full rounded-lg border border-outline-variant px-3 text-[13px]" /></div>' +
      '<div><label class="mb-1 block text-[12px] font-medium">初始密码（≥8位）*</label><input name="password" type="password" placeholder="至少 8 位字符" required class="h-10 w-full rounded-lg border border-outline-variant px-3 text-[13px]" /></div>' +
      '<div><label class="mb-1 block text-[12px] font-medium">分配角色</label><select name="role" class="h-10 w-full rounded-lg border border-outline-variant px-3 text-[13px]">' +
      '<option value="student">师范生 (student)</option><option value="teacher">指导教师 (teacher)</option><option value="admin">管理员 (admin)</option></select></div>',
      function (fd) {
        return window.TE_API.post("/api/admin/users", {
          nickname: fd.get("nickname"),
          email: fd.get("email"),
          password: fd.get("password"),
          role: fd.get("role"),
          status: "active",
        }).then(function () {
          window.TE.toast("用户已创建", "新账号已写入数据库。", "success");
          loadUsers(1);
        });
      },
      "创建账号",
    );
  });

  /* =========================================================
   * 3. 课程与章节管理
   * ========================================================= */
  function courseFormHtml(c) {
    c = c || {};
    return (
      '<div><label class="mb-1 block text-[12px] font-medium">课程名称 *</label><input name="title" value="' + esc(c.title || "") + '" required class="h-10 w-full rounded-lg border border-outline-variant px-3 text-[13px]" /></div>' +
      '<div class="grid grid-cols-2 gap-3">' +
      '<div><label class="mb-1 block text-[12px] font-medium">学科 *</label><input name="subject" value="' + esc(c.subject || "语文") + '" required class="h-10 w-full rounded-lg border border-outline-variant px-3 text-[13px]" /></div>' +
      '<div><label class="mb-1 block text-[12px] font-medium">课程类型</label><select name="category" class="h-10 w-full rounded-lg border border-outline-variant px-3 text-[13px]">' +
      ["必修", "专项", "竞赛"].map(function (t) { return '<option value="' + t + '"' + (c.category === t ? " selected" : "") + ">" + t + "</option>"; }).join("") +
      "</select></div></div>" +
      '<div><label class="mb-1 block text-[12px] font-medium">发布状态</label><select name="status" class="h-10 w-full rounded-lg border border-outline-variant px-3 text-[13px]">' +
      '<option value="published"' + ((c.status || "published") === "published" ? " selected" : "") + '>已发布（前台可见）</option>' +
      '<option value="draft"' + (c.status === "draft" ? " selected" : "") + '>草稿</option>' +
      '<option value="archived"' + (c.status === "archived" ? " selected" : "") + '>已下架</option></select></div>' +
      '<div><label class="mb-1 block text-[12px] font-medium">课程简介</label><textarea name="summary" rows="3" class="w-full rounded-lg border border-outline-variant p-3 text-[13px]">' + esc(c.summary || "") + "</textarea></div>"
    );
  }

  function loadCourses() {
    window.TE_API.get("/api/admin/courses")
      .then(function (data) {
        state.coursesCache = data.items || [];
        var tbody = document.getElementById("coursesTableBody");
        if (state.coursesCache.length === 0) {
          tbody.innerHTML = '<tr><td colspan="5" class="px-5 py-8 text-center text-outline">还没有课程，点击右上角「新建课程」。</td></tr>';
          return;
        }
        tbody.innerHTML = state.coursesCache
          .map(function (c) {
            var pb = PUBLISH_BADGE[c.status] || PUBLISH_BADGE.draft;
            return (
              '<tr class="hover:bg-surface/50">' +
              '<td class="px-5 py-3.5"><div class="font-semibold text-primary">' + esc(c.title) + '</div><div class="mt-0.5 line-clamp-1 text-[12px] text-outline">' + esc(c.summary || "暂无简介") + "</div></td>" +
              '<td class="px-5 py-3.5 text-on-surface-variant">' + esc(c.subject) + " · " + esc(c.category) + "</td>" +
              '<td class="px-5 py-3.5 text-on-surface-variant">' + c.lessonCount + " 节 · " + c.learnerCount + " 人在学</td>" +
              '<td class="px-5 py-3.5">' + badge(pb[0], pb[1]) + "</td>" +
              '<td class="px-5 py-3.5 text-right"><div class="inline-flex items-center gap-2">' +
              '<button type="button" data-open-lessons="' + c.id + '" class="rounded-lg bg-primary/10 px-2.5 py-1 text-[12px] font-medium text-primary hover:bg-primary/20">章节 (' + c.lessonCount + ")</button>" +
              '<button type="button" data-edit-course="' + c.id + '" class="rounded-lg border border-outline-variant px-2.5 py-1 text-[12px] text-primary hover:bg-surface-container-low">编辑</button>' +
              '<button type="button" data-del-course="' + c.id + '" class="rounded-lg bg-error-container/60 px-2.5 py-1 text-[12px] text-error">删除</button>' +
              "</div></td></tr>"
            );
          })
          .join("");

        tbody.querySelectorAll("[data-open-lessons]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            loadCourseLessons(Number(btn.getAttribute("data-open-lessons")));
          });
        });

        tbody.querySelectorAll("[data-edit-course]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var id = Number(btn.getAttribute("data-edit-course"));
            var course = state.coursesCache.find(function (x) { return x.id === id; });
            openModal("编辑课程 #" + id, courseFormHtml(course), function (fd) {
              return window.TE_API.patch("/api/admin/courses/" + id, {
                title: fd.get("title"),
                subject: fd.get("subject"),
                category: fd.get("category"),
                status: fd.get("status"),
                summary: fd.get("summary"),
              }).then(function () {
                window.TE.toast("课程已更新", "修改已实时同步到前台课程列表。", "success");
                loadCourses();
              });
            });
          });
        });

        tbody.querySelectorAll("[data-del-course]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var id = Number(btn.getAttribute("data-del-course"));
            var course = state.coursesCache.find(function (x) { return x.id === id; });
            window.TE.confirm({
              title: "删除课程？",
              message: "确定删除《" + (course ? course.title : id) + "》？该课程下的所有章节与关联任务也会同步删除，不可撤销。",
              confirmText: "确认删除",
              danger: true,
            }).then(function (ok) {
              if (!ok) return;
              window.TE_API.del("/api/admin/courses/" + id)
                .then(function () {
                  if (state.activeCourseId === id) {
                    state.activeCourseId = null;
                    document.getElementById("lessonsPanel").hidden = true;
                  }
                  window.TE.toast("已删除课程", "课程已从数据库移除。", "info");
                  loadCourses();
                })
                .catch(function (err) { window.TE_API.toastError(err, "删除失败"); });
            });
          });
        });
      })
      .catch(function (err) {
        window.TE_API.toastError(err, "课程列表加载失败");
      });
  }

  document.getElementById("openCreateCourseBtn").addEventListener("click", function () {
    openModal("新建课程", courseFormHtml({}), function (fd) {
      return window.TE_API.post("/api/admin/courses", {
        title: fd.get("title"),
        subject: fd.get("subject"),
        category: fd.get("category"),
        status: fd.get("status"),
        summary: fd.get("summary"),
      }).then(function () {
        window.TE.toast("课程已创建", "新课程已写入数据库。", "success");
        loadCourses();
      });
    }, "创建课程");
  });

  function formatDurationShort(sec) {
    var total = Math.max(0, Math.round(Number(sec) || 0));
    return Math.floor(total / 60) + ":" + String(total % 60).padStart(2, "0");
  }

  function formatBytes(bytes) {
    var n = Number(bytes || 0);
    if (!n) return "外链/未知";
    if (n < 1024 * 1024) return (n / 1024).toFixed(0) + " KB";
    return (n / 1024 / 1024).toFixed(1) + " MB";
  }

  function resolveAdminMedia(raw) {
    if (!raw) return "";
    if (window.TE_AUTH && window.TE_AUTH.resolveAssetUrl) {
      return window.TE_AUTH.resolveAssetUrl(raw);
    }
    return raw;
  }

  function ensureVideosCache() {
    if (state.videosCache.length > 0) return Promise.resolve(state.videosCache);
    return window.TE_API.get("/api/admin/videos")
      .then(function (d) {
        state.videosCache = d.items || [];
        return state.videosCache;
      })
      .catch(function () { return []; });
  }

  function lessonFormHtml(l, videos) {
    l = l || {};
    var opts = '<option value="">— 手动输入或从视频素材库一键选用 —</option>' +
      (videos || [])
        .map(function (v) {
          var selected = l.videoUrl === v.videoUrl ? " selected" : "";
          return (
            '<option value="' + esc(v.videoUrl) + '" data-duration="' + Number(v.durationSeconds || 0) + '"' + selected + ">" +
            "[" + esc(v.subject) + " · " + formatDurationShort(v.durationSeconds) + "] " + esc(v.title) +
            "</option>"
          );
        })
        .join("");

    return (
      '<div><label class="mb-1 block text-[12px] font-medium">章节标题 *</label><input name="title" value="' + esc(l.title || "") + '" required class="h-10 w-full rounded-lg border border-outline-variant px-3 text-[13px]" /></div>' +
      '<div><label class="mb-1 block text-[12px] font-medium">从视频素材库选用（选后自动回填地址与时长）</label><select id="lessonVideoPicker" class="h-10 w-full rounded-lg border border-outline-variant bg-white px-3 text-[13px]">' + opts + "</select></div>" +
      '<div class="grid grid-cols-2 gap-3">' +
      '<div><label class="mb-1 block text-[12px] font-medium">视频时长（秒）</label><input name="durationSeconds" type="number" min="0" value="' + Number(l.durationSeconds || 300) + '" class="h-10 w-full rounded-lg border border-outline-variant px-3 text-[13px]" /></div>' +
      '<div><label class="mb-1 block text-[12px] font-medium">排序序号</label><input name="sortOrder" type="number" min="0" value="' + Number(l.sortOrder || 1) + '" class="h-10 w-full rounded-lg border border-outline-variant px-3 text-[13px]" /></div></div>' +
      '<div><label class="mb-1 block text-[12px] font-medium">视频地址</label><input name="videoUrl" value="' + esc(l.videoUrl || "") + '" placeholder="/uploads/videos/... 或 https://..." class="h-10 w-full rounded-lg border border-outline-variant px-3 text-[13px]" /></div>'
    );
  }

  function bindLessonVideoPicker() {
    var picker = document.getElementById("lessonVideoPicker");
    if (!picker) return;
    picker.addEventListener("change", function () {
      var val = picker.value;
      if (!val) return;
      var urlInput = modalBody.querySelector('input[name="videoUrl"]');
      var durInput = modalBody.querySelector('input[name="durationSeconds"]');
      var opt = picker.options[picker.selectedIndex];
      var dur = Number(opt && opt.getAttribute("data-duration"));
      if (urlInput) urlInput.value = val;
      if (durInput && dur > 0) durInput.value = dur;
    });
  }

  function loadCourseLessons(courseId) {
    state.activeCourseId = courseId;
    window.TE_API.get("/api/admin/courses/" + courseId + "/lessons")
      .then(function (data) {
        var panel = document.getElementById("lessonsPanel");
        panel.hidden = false;
        document.getElementById("lessonsPanelTitle").textContent = "章节管理 · " + data.course.title;
        var tbody = document.getElementById("lessonsTableBody");
        var items = data.items || [];
        if (items.length === 0) {
          tbody.innerHTML = '<tr><td colspan="5" class="py-6 text-center text-outline">该课程暂无章节，点击「新增章节」添加。</td></tr>';
          return;
        }
        tbody.innerHTML = items
          .map(function (l) {
            return (
              "<tr>" +
              '<td class="tabular py-3 text-outline">#' + l.sortOrder + "</td>" +
              '<td class="py-3 font-semibold text-primary">' + esc(l.title) + "</td>" +
              '<td class="tabular py-3 text-on-surface-variant">' + l.durationSeconds + " 秒</td>" +
              '<td class="py-3 text-[12px] text-outline">' + esc(l.videoUrl || "本地演示视频") + "</td>" +
              '<td class="py-3 text-right"><div class="inline-flex gap-2">' +
              '<button type="button" data-edit-lesson="' + l.id + '" class="rounded-lg border border-outline-variant px-2.5 py-1 text-[12px] text-primary">编辑</button>' +
              '<button type="button" data-del-lesson="' + l.id + '" class="rounded-lg bg-error-container/60 px-2.5 py-1 text-[12px] text-error">删除</button>' +
              "</div></td></tr>"
            );
          })
          .join("");

        tbody.querySelectorAll("[data-edit-lesson]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var lid = Number(btn.getAttribute("data-edit-lesson"));
            var lesson = items.find(function (x) { return x.id === lid; });
            ensureVideosCache().then(function (videos) {
              openModal("编辑章节", lessonFormHtml(lesson, videos), function (fd) {
                return window.TE_API.patch("/api/admin/lessons/" + lid, {
                  title: fd.get("title"),
                  durationSeconds: Number(fd.get("durationSeconds")),
                  sortOrder: Number(fd.get("sortOrder")),
                  videoUrl: fd.get("videoUrl"),
                }).then(function () {
                  window.TE.toast("章节已更新", "保存成功。", "success");
                  loadCourseLessons(courseId);
                });
              });
              bindLessonVideoPicker();
            });
          });
        });

        tbody.querySelectorAll("[data-del-lesson]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var lid = Number(btn.getAttribute("data-del-lesson"));
            window.TE.confirm({
              title: "删除章节？",
              message: "删除章节会同步清理关联的学习进度与观察任务，确定继续吗？",
              confirmText: "确认删除",
              danger: true,
            }).then(function (ok) {
              if (!ok) return;
              window.TE_API.del("/api/admin/lessons/" + lid).then(function () {
                window.TE.toast("已删除章节", "章节已移除。", "info");
                loadCourseLessons(courseId);
                loadCourses();
              });
            });
          });
        });
      })
      .catch(function (err) { window.TE_API.toastError(err, "章节加载失败"); });
  }

  document.getElementById("closeLessonsPanelBtn").addEventListener("click", function () {
    document.getElementById("lessonsPanel").hidden = true;
  });

  document.getElementById("openCreateLessonBtn").addEventListener("click", function () {
    if (!state.activeCourseId) return;
    ensureVideosCache().then(function (videos) {
      openModal("新增章节", lessonFormHtml({ sortOrder: 1, durationSeconds: 300 }, videos), function (fd) {
        return window.TE_API.post("/api/admin/courses/" + state.activeCourseId + "/lessons", {
          title: fd.get("title"),
          durationSeconds: Number(fd.get("durationSeconds")),
          sortOrder: Number(fd.get("sortOrder")),
          videoUrl: fd.get("videoUrl"),
        }).then(function () {
          window.TE.toast("章节已新增", "新章节已写入数据库。", "success");
          loadCourseLessons(state.activeCourseId);
          loadCourses();
        });
      }, "添加章节");
      bindLessonVideoPicker();
    });
  });

  /* =========================================================
   * 3.5 教学视频素材库管理
   * ========================================================= */
  var previewModal = document.getElementById("adminVideoPreviewModal");
  var previewPlayer = document.getElementById("adminPreviewPlayer");

  function closeVideoPreview() {
    if (previewPlayer) {
      previewPlayer.pause();
      previewPlayer.removeAttribute("src");
      previewPlayer.load();
    }
    if (previewModal) previewModal.hidden = true;
  }

  if (document.getElementById("closeVideoPreviewBtn")) {
    document.getElementById("closeVideoPreviewBtn").addEventListener("click", closeVideoPreview);
  }
  if (previewModal) {
    previewModal.addEventListener("click", function (e) {
      if (e.target === previewModal) closeVideoPreview();
    });
  }

  function openVideoPreview(v) {
    if (!previewModal || !previewPlayer) return;
    document.getElementById("previewVideoTitle").textContent = v.title;
    document.getElementById("previewVideoMeta").textContent =
      v.subject + " · " + v.gradeLevel + " · " + v.category + " · " + formatDurationShort(v.durationSeconds) +
      (v.sourceCredit ? " · " + v.sourceCredit : "");
    previewPlayer.poster = resolveAdminMedia(v.posterUrl) || "../assets/video/demo-poster.jpg";
    previewPlayer.src = resolveAdminMedia(v.videoUrl);
    previewModal.hidden = false;
    previewPlayer.play().catch(function () {});
  }

  function videoMetaFieldsHtml(v, mode) {
    v = v || {};
    var cats = ["课堂实录", "教学法微课", "学科示范课", "说课示范"];
    var fileField =
      mode === "upload"
        ? '<div><label class="mb-1 block text-[12px] font-medium">选择本地视频文件（MP4 / WebM，最大 200MB）*</label><input name="video" type="file" accept="video/mp4,video/webm,.mp4,.webm" required class="block w-full rounded-lg border border-outline-variant p-2 text-[12px]" /></div>'
        : mode === "external"
          ? '<div><label class="mb-1 block text-[12px] font-medium">视频直链地址（MP4 / WebM URL）*</label><input name="videoUrl" value="' + esc(v.videoUrl || "") + '" required placeholder="https://... 或 /uploads/videos/..." class="h-10 w-full rounded-lg border border-outline-variant px-3 text-[13px]" /></div>'
          : "";

    return (
      fileField +
      '<div><label class="mb-1 block text-[12px] font-medium">视频标题 *</label><input name="title" value="' + esc(v.title || "") + '" required class="h-10 w-full rounded-lg border border-outline-variant px-3 text-[13px]" /></div>' +
      '<div class="grid grid-cols-3 gap-3">' +
      '<div><label class="mb-1 block text-[12px] font-medium">学科 *</label><input name="subject" value="' + esc(v.subject || "教育通识") + '" required class="h-10 w-full rounded-lg border border-outline-variant px-3 text-[13px]" /></div>' +
      '<div><label class="mb-1 block text-[12px] font-medium">学段</label><input name="gradeLevel" value="' + esc(v.gradeLevel || "中学") + '" class="h-10 w-full rounded-lg border border-outline-variant px-3 text-[13px]" /></div>' +
      '<div><label class="mb-1 block text-[12px] font-medium">分类</label><select name="category" class="h-10 w-full rounded-lg border border-outline-variant bg-white px-2.5 text-[13px]">' +
      cats.map(function (c) { return '<option value="' + c + '"' + ((v.category || "课堂实录") === c ? " selected" : "") + ">" + c + "</option>"; }).join("") +
      "</select></div></div>" +
      '<div class="grid grid-cols-2 gap-3">' +
      '<div><label class="mb-1 block text-[12px] font-medium">来源署名</label><input name="sourceCredit" value="' + esc(v.sourceCredit || "") + '" placeholder="如：本校教研组实录 / CC BY" class="h-10 w-full rounded-lg border border-outline-variant px-3 text-[13px]" /></div>' +
      '<div><label class="mb-1 block text-[12px] font-medium">发布状态</label><select name="status" class="h-10 w-full rounded-lg border border-outline-variant bg-white px-2.5 text-[13px]">' +
      '<option value="published"' + ((v.status || "published") === "published" ? " selected" : "") + ">已发布（学习端可见）</option>" +
      '<option value="draft"' + (v.status === "draft" ? " selected" : "") + ">草稿</option>" +
      '<option value="archived"' + (v.status === "archived" ? " selected" : "") + ">已下架</option></select></div></div>" +
      (mode !== "upload"
        ? '<div><label class="mb-1 block text-[12px] font-medium">时长（秒，上传模式可自动识别）</label><input name="durationSeconds" type="number" min="0" value="' + Number(v.durationSeconds || 0) + '" class="h-10 w-full rounded-lg border border-outline-variant px-3 text-[13px]" /></div>'
        : "") +
      '<div><label class="mb-1 block text-[12px] font-medium">内容简介与观察要点</label><textarea name="description" rows="3" class="w-full rounded-lg border border-outline-variant p-2.5 text-[13px]">' + esc(v.description || "") + "</textarea></div>"
    );
  }

  function loadAdminVideos() {
    var q = (document.getElementById("adminVideoSearch").value || "").trim();
    var category = document.getElementById("adminVideoCategory").value || "";
    window.TE_API.get("/api/admin/videos", { q: q, category: category })
      .then(function (data) {
        var items = data.items || [];
        if (!q && !category) state.videosCache = items;
        var tbody = document.getElementById("adminVideosTableBody");
        if (!items.length) {
          tbody.innerHTML = '<tr><td colspan="5" class="px-5 py-8 text-center text-outline">暂无教学视频素材，请点击右上角上传本地 MP4/WebM 视频。</td></tr>';
          return;
        }
        tbody.innerHTML = items
          .map(function (v) {
            var pb = PUBLISH_BADGE[v.status] || [v.status, "bg-surface-container text-outline"];
            var poster = resolveAdminMedia(v.posterUrl) || "../assets/video/demo-poster.jpg";
            return (
              '<tr class="hover:bg-surface/50">' +
              '<td class="px-5 py-3.5"><div class="flex items-center gap-3">' +
              '<img src="' + esc(poster) + '" alt="" class="h-12 w-20 shrink-0 rounded-lg bg-[#13232E] object-cover" />' +
              '<div class="min-w-0"><div class="truncate font-semibold text-primary max-w-[300px]">' + esc(v.title) + "</div>" +
              '<div class="truncate text-[11px] text-outline max-w-[300px]">' + esc(v.sourceCredit || v.videoUrl) + "</div></div></div></td>" +
              '<td class="px-5 py-3.5"><div class="font-medium text-on-surface">' + esc(v.subject) + " · " + esc(v.gradeLevel) + '</div><div class="text-[11px] text-outline">' + esc(v.category) + "</div></td>" +
              '<td class="tabular px-5 py-3.5 text-on-surface-variant"><div>' + formatDurationShort(v.durationSeconds) + '</div><div class="text-[11px] text-outline">' + formatBytes(v.fileSizeBytes) + "</div></td>" +
              '<td class="px-5 py-3.5">' + badge(pb[0], pb[1]) + "</td>" +
              '<td class="px-5 py-3.5 text-right"><div class="inline-flex flex-wrap justify-end gap-1.5">' +
              '<button type="button" data-preview-video="' + v.id + '" class="rounded-lg bg-primary/10 px-2.5 py-1 text-[12px] font-medium text-primary hover:bg-primary/20">预览</button>' +
              '<button type="button" data-edit-video="' + v.id + '" class="rounded-lg border border-outline-variant px-2.5 py-1 text-[12px] text-primary hover:bg-surface-container-low">编辑</button>' +
              '<button type="button" data-del-video="' + v.id + '" class="rounded-lg bg-error-container/60 px-2.5 py-1 text-[12px] text-error hover:bg-error-container">删除</button>' +
              "</div></td></tr>"
            );
          })
          .join("");

        tbody.querySelectorAll("[data-preview-video]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var id = Number(btn.getAttribute("data-preview-video"));
            var v = items.find(function (x) { return x.id === id; });
            if (v) openVideoPreview(v);
          });
        });

        tbody.querySelectorAll("[data-edit-video]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var id = Number(btn.getAttribute("data-edit-video"));
            var v = items.find(function (x) { return x.id === id; });
            openModal("编辑视频素材", videoMetaFieldsHtml(v, "edit"), function (fd) {
              return window.TE_API.patch("/api/admin/videos/" + id, {
                title: fd.get("title"),
                subject: fd.get("subject"),
                gradeLevel: fd.get("gradeLevel"),
                category: fd.get("category"),
                sourceCredit: fd.get("sourceCredit"),
                status: fd.get("status"),
                durationSeconds: Number(fd.get("durationSeconds") || 0),
                description: fd.get("description"),
              }).then(function () {
                window.TE.toast("视频素材已更新", "修改已实时同步到学习端素材库。", "success");
                state.videosCache = [];
                loadAdminVideos();
              });
            });
          });
        });

        tbody.querySelectorAll("[data-del-video]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var id = Number(btn.getAttribute("data-del-video"));
            var v = items.find(function (x) { return x.id === id; });
            window.TE.confirm({
              title: "删除视频素材？",
              message: "确定删除《" + (v ? v.title : id) + "》？若是本地上传文件将一并清理磁盘录像。",
              confirmText: "确认删除",
              danger: true,
            }).then(function (ok) {
              if (!ok) return;
              window.TE_API.del("/api/admin/videos/" + id)
                .then(function () {
                  window.TE.toast("已删除视频素材", "素材库已更新。", "info");
                  state.videosCache = [];
                  loadAdminVideos();
                })
                .catch(function (err) { window.TE_API.toastError(err, "删除失败"); });
            });
          });
        });
      })
      .catch(function (err) { window.TE_API.toastError(err, "视频素材库加载失败"); });
  }

  document.getElementById("adminVideoFilterBtn").addEventListener("click", loadAdminVideos);
  document.getElementById("adminVideoSearch").addEventListener("keydown", function (e) {
    if (e.key === "Enter") loadAdminVideos();
  });

  document.getElementById("openUploadVideoBtn").addEventListener("click", function () {
    openModal("上传本地教学视频", videoMetaFieldsHtml({}, "upload"), function (fd) {
      var file = fd.get("video");
      if (!file || !file.size) {
        return Promise.reject(new Error("请先选择一个本地 MP4 或 WebM 视频文件。"));
      }
      return window.TE_API.upload("/api/admin/videos/upload", fd).then(function () {
        window.TE.toast("视频上传成功", "已完成格式校验并自动生成缩略图，现可在学习端播放。", "success");
        state.videosCache = [];
        loadAdminVideos();
      });
    }, "开始上传");
  });

  document.getElementById("openExternalVideoBtn").addEventListener("click", function () {
    openModal("登记外部视频链接", videoMetaFieldsHtml({}, "external"), function (fd) {
      return window.TE_API.post("/api/admin/videos", {
        title: fd.get("title"),
        videoUrl: fd.get("videoUrl"),
        subject: fd.get("subject"),
        gradeLevel: fd.get("gradeLevel"),
        category: fd.get("category"),
        sourceCredit: fd.get("sourceCredit"),
        status: fd.get("status"),
        durationSeconds: Number(fd.get("durationSeconds") || 0),
        description: fd.get("description"),
      }).then(function () {
        window.TE.toast("外部视频已入库", "已发布到教学视频素材库。", "success");
        state.videosCache = [];
        loadAdminVideos();
      });
    }, "保存素材");
  });

  /* =========================================================
   * 4. 观察任务管理
   * ========================================================= */
  function taskFormHtml(t) {
    t = t || {};
    var opts = (state.lessonsBrief || [])
      .map(function (l) {
        return '<option value="' + l.id + '"' + (Number(t.lessonId) === l.id ? " selected" : "") + ">" + esc(l.courseTitle + " · " + l.title) + "</option>";
      })
      .join("");
    return (
      '<div><label class="mb-1 block text-[12px] font-medium">任务名称 *</label><input name="title" value="' + esc(t.title || "") + '" required class="h-10 w-full rounded-lg border border-outline-variant px-3 text-[13px]" /></div>' +
      '<div><label class="mb-1 block text-[12px] font-medium">关联课堂录像章节 *</label><select name="lessonId" required class="h-10 w-full rounded-lg border border-outline-variant px-3 text-[13px]">' + opts + "</select></div>" +
      '<div class="grid grid-cols-2 gap-3">' +
      '<div><label class="mb-1 block text-[12px] font-medium">视频时长（秒）</label><input name="durationSeconds" type="number" min="0" value="' + Number(t.durationSeconds || 1800) + '" class="h-10 w-full rounded-lg border border-outline-variant px-3 text-[13px]" /></div>' +
      '<div><label class="mb-1 block text-[12px] font-medium">发布状态</label><select name="status" class="h-10 w-full rounded-lg border border-outline-variant px-3 text-[13px]">' +
      '<option value="published"' + ((t.status || "published") === "published" ? " selected" : "") + '>已发布</option>' +
      '<option value="draft"' + (t.status === "draft" ? " selected" : "") + '>草稿</option>' +
      '<option value="archived"' + (t.status === "archived" ? " selected" : "") + '>已下架</option></select></div></div>' +
      '<div><label class="mb-1 block text-[12px] font-medium">任务说明</label><textarea name="instructions" rows="3" class="w-full rounded-lg border border-outline-variant p-3 text-[13px]">' + esc(t.instructions || "") + "</textarea></div>"
    );
  }

  function loadObservationTasks() {
    Promise.all([
      window.TE_API.get("/api/admin/observation-tasks"),
      window.TE_API.get("/api/admin/lessons"),
    ])
      .then(function (results) {
        state.tasksCache = results[0].items || [];
        state.lessonsBrief = results[1].items || [];
        var tbody = document.getElementById("tasksTableBody");
        if (state.tasksCache.length === 0) {
          tbody.innerHTML = '<tr><td colspan="5" class="px-5 py-8 text-center text-outline">暂无观察任务。</td></tr>';
          return;
        }
        tbody.innerHTML = state.tasksCache
          .map(function (t) {
            var pb = PUBLISH_BADGE[t.status] || PUBLISH_BADGE.draft;
            return (
              '<tr class="hover:bg-surface/50">' +
              '<td class="px-5 py-3.5"><div class="font-semibold text-primary">' + esc(t.title) + '</div><div class="mt-0.5 line-clamp-1 text-[12px] text-outline">' + esc(t.instructions || "无说明") + "</div></td>" +
              '<td class="px-5 py-3.5 text-on-surface-variant"><div>' + esc(t.courseTitle) + '</div><div class="text-[11px] text-outline">' + esc(t.lessonTitle) + "</div></td>" +
              '<td class="px-5 py-3.5 text-on-surface-variant">' + t.observerCount + " 人 · " + t.annotationCount + " 标注 · " + t.submittedReviews + " 评课</td>" +
              '<td class="px-5 py-3.5">' + badge(pb[0], pb[1]) + "</td>" +
              '<td class="px-5 py-3.5 text-right"><div class="inline-flex gap-2">' +
              '<button type="button" data-edit-task="' + t.id + '" class="rounded-lg border border-outline-variant px-2.5 py-1 text-[12px] text-primary">编辑</button>' +
              '<button type="button" data-del-task="' + t.id + '" class="rounded-lg bg-error-container/60 px-2.5 py-1 text-[12px] text-error">删除</button>' +
              "</div></td></tr>"
            );
          })
          .join("");

        tbody.querySelectorAll("[data-edit-task]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var id = Number(btn.getAttribute("data-edit-task"));
            var task = state.tasksCache.find(function (x) { return x.id === id; });
            openModal("编辑观察任务 #" + id, taskFormHtml(task), function (fd) {
              return window.TE_API.patch("/api/admin/observation-tasks/" + id, {
                title: fd.get("title"),
                lessonId: Number(fd.get("lessonId")),
                durationSeconds: Number(fd.get("durationSeconds")),
                status: fd.get("status"),
                instructions: fd.get("instructions"),
              }).then(function () {
                window.TE.toast("任务已更新", "观察任务已保存。", "success");
                loadObservationTasks();
              });
            });
          });
        });

        tbody.querySelectorAll("[data-del-task]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var id = Number(btn.getAttribute("data-del-task"));
            window.TE.confirm({
              title: "删除观察任务？",
              message: "删除任务会同步清理该任务下的学生标注与评课记录，确定继续吗？",
              confirmText: "确认删除",
              danger: true,
            }).then(function (ok) {
              if (!ok) return;
              window.TE_API.del("/api/admin/observation-tasks/" + id).then(function () {
                window.TE.toast("已删除任务", "任务已移除。", "info");
                loadObservationTasks();
              });
            });
          });
        });
      })
      .catch(function (err) { window.TE_API.toastError(err, "观察任务加载失败"); });
  }

  document.getElementById("openCreateTaskBtn").addEventListener("click", function () {
    if (!state.lessonsBrief.length) {
      window.TE.toast("请先创建课程章节", "观察任务需要关联一节已存在的课程章节。", "error");
      return;
    }
    openModal("新建观察任务", taskFormHtml({ durationSeconds: 1800 }), function (fd) {
      return window.TE_API.post("/api/admin/observation-tasks", {
        title: fd.get("title"),
        lessonId: Number(fd.get("lessonId")),
        durationSeconds: Number(fd.get("durationSeconds")),
        status: fd.get("status"),
        instructions: fd.get("instructions"),
      }).then(function () {
        window.TE.toast("任务已发布", "新观察任务已写入数据库。", "success");
        loadObservationTasks();
      });
    }, "创建任务");
  });

  /* =========================================================
   * 5. 学习内容审阅
   * ========================================================= */
  function loadSubmissions(type, page) {
    state.subType = type || "plans";
    state.subPage = page || 1;

    document.querySelectorAll(".sub-tab-btn").forEach(function (btn) {
      var active = btn.getAttribute("data-sub-type") === state.subType;
      btn.className =
        "sub-tab-btn rounded-lg px-3.5 py-1.5 text-[13px] font-medium " +
        (active
          ? "bg-primary text-white"
          : "bg-surface-container-low text-on-surface-variant hover:bg-surface-container");
    });

    window.TE_API.get("/api/admin/submissions", { type: state.subType, page: state.subPage, limit: 10 })
      .then(function (data) {
        var thead = document.getElementById("subTableHead");
        var tbody = document.getElementById("subTableBody");
        var items = data.items || [];
        document.getElementById("subSummaryText").textContent = "共 " + (data.total || 0) + " 条提交";

        if (state.subType === "reviews") {
          thead.innerHTML = '<tr><th class="px-5 py-3 font-medium">提交人</th><th class="px-5 py-3 font-medium">观察任务</th><th class="px-5 py-3 font-medium">三维得分（注意/推理/表述）</th><th class="px-5 py-3 font-medium">状态</th><th class="px-5 py-3 text-right font-medium">提交时间</th></tr>';
          tbody.innerHTML = items.length
            ? items
                .map(function (r) {
                  return (
                    '<tr class="hover:bg-surface/50">' +
                    '<td class="px-5 py-3.5"><div class="font-semibold text-primary">' + esc(r.userName) + '</div><div class="text-[11px] text-outline">' + esc(r.userEmail) + "</div></td>" +
                    '<td class="px-5 py-3.5"><div class="font-medium">' + esc(r.title) + '</div><div class="line-clamp-1 text-[11px] text-outline">' + esc(r.summary || "—") + "</div></td>" +
                    '<td class="tabular px-5 py-3.5 text-on-surface-variant">' + (r.noticing ?? "—") + " / " + (r.reasoning ?? "—") + " / " + (r.expressing ?? "—") + "</td>" +
                    '<td class="px-5 py-3.5">' + (r.status === "submitted" ? badge("已提交", "bg-tertiary-fixed/70 text-tertiary") : badge("草稿", "bg-surface-container text-on-surface-variant")) + "</td>" +
                    '<td class="tabular px-5 py-3.5 text-right text-outline">' + esc(shortTime(r.createdAt)) + "</td></tr>"
                  );
                })
                .join("")
            : '<tr><td colspan="5" class="px-5 py-8 text-center text-outline">暂无课堂评课记录。</td></tr>';
        } else if (state.subType === "speaking") {
          thead.innerHTML = '<tr><th class="px-5 py-3 font-medium">提交人</th><th class="px-5 py-3 font-medium">说课主题</th><th class="px-5 py-3 font-medium">学段学科 / 指导教师</th><th class="px-5 py-3 font-medium">五维总分 / 档位</th><th class="px-5 py-3 text-right font-medium">提交时间</th></tr>';
          tbody.innerHTML = items.length
            ? items
                .map(function (s) {
                  return (
                    '<tr class="hover:bg-surface/50">' +
                    '<td class="px-5 py-3.5"><div class="font-semibold text-primary">' + esc(s.userName) + '</div><div class="text-[11px] text-outline">' + esc(s.userEmail) + "</div></td>" +
                    '<td class="px-5 py-3.5 font-medium text-on-surface">' + esc(s.title) + "</td>" +
                    '<td class="px-5 py-3.5 text-on-surface-variant">' + esc(s.subject) + " · " + esc(s.mentor) + "</td>" +
                    '<td class="px-5 py-3.5 font-semibold text-accent">' + (s.totalScore == null ? "—" : s.totalScore + " 分") + " · " + esc(s.level) + "</td>" +
                    '<td class="tabular px-5 py-3.5 text-right text-outline">' + esc(shortTime(s.createdAt)) + "</td></tr>"
                  );
                })
                .join("")
            : '<tr><td colspan="5" class="px-5 py-8 text-center text-outline">暂无说课实训提交。</td></tr>';
        } else {
          thead.innerHTML = '<tr><th class="px-5 py-3 font-medium">提交人</th><th class="px-5 py-3 font-medium">教案主题 / 版本</th><th class="px-5 py-3 font-medium">学段学科</th><th class="px-5 py-3 font-medium">六维总分 / 反思</th><th class="px-5 py-3 text-right font-medium">提交时间</th></tr>';
          tbody.innerHTML = items.length
            ? items
                .map(function (p) {
                  return (
                    '<tr class="hover:bg-surface/50">' +
                    '<td class="px-5 py-3.5"><div class="font-semibold text-primary">' + esc(p.userName) + '</div><div class="text-[11px] text-outline">' + esc(p.userEmail) + "</div></td>" +
                    '<td class="px-5 py-3.5"><div class="font-medium text-on-surface">' + esc(p.title) + ' <span class="text-[11px] text-outline">v' + p.version + '</span></div><div class="text-[11px] text-outline">' + esc(p.lessonTitle) + " · " + p.charCount + " 字</div></td>" +
                    '<td class="px-5 py-3.5 text-on-surface-variant">' + esc(p.grade) + " · " + esc(p.subject) + "</td>" +
                    '<td class="px-5 py-3.5">' + (p.totalScore == null ? badge(p.status, "bg-surface-container text-on-surface-variant") : badge(p.totalScore + " 分", "bg-tertiary-fixed/70 text-tertiary")) + (p.hasReflection ? ' <span class="ml-1 text-[11px] text-primary">已写反思</span>' : "") + "</td>" +
                    '<td class="tabular px-5 py-3.5 text-right text-outline">' + esc(shortTime(p.createdAt)) + "</td></tr>"
                  );
                })
                .join("")
            : '<tr><td colspan="5" class="px-5 py-8 text-center text-outline">暂无教案提交记录。</td></tr>';
        }
        renderPager("subPager", data, function (nextPage) { loadSubmissions(state.subType, nextPage); });
      })
      .catch(function (err) { window.TE_API.toastError(err, "提交记录加载失败"); });
  }

  document.querySelectorAll(".sub-tab-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      loadSubmissions(btn.getAttribute("data-sub-type"), 1);
    });
  });

  /* =========================================================
   * 6. xAPI 行为日志
   * ========================================================= */
  function loadXapiLogs(page) {
    state.xapiPage = page || 1;
    var verb = document.getElementById("xapiVerbFilter").value;
    var q = document.getElementById("xapiSearchInput").value.trim();

    window.TE_API.get("/api/admin/xapi-logs", { verb: verb, q: q, page: state.xapiPage, limit: 12 })
      .then(function (data) {
        var tbody = document.getElementById("xapiTableBody");
        var items = data.items || [];
        tbody.innerHTML = items.length
          ? items
              .map(function (x) {
                var detail = x.result ? JSON.stringify(x.result) : x.context ? JSON.stringify(x.context) : "—";
                return (
                  '<tr class="hover:bg-surface/50">' +
                  '<td class="px-5 py-3"><div class="font-medium text-primary">' + esc(x.actorName) + '</div><div class="text-[11px] text-outline">' + esc(x.actorEmail) + "</div></td>" +
                  '<td class="px-5 py-3">' + badge((VERB_LABELS[x.verb] || x.verb) + " · " + x.verb, "bg-primary/10 text-primary") + "</td>" +
                  '<td class="px-5 py-3 text-on-surface-variant">' + esc(x.objectType) + " #" + esc(x.objectId) + "</td>" +
                  '<td class="max-w-[280px] truncate px-5 py-3 font-mono text-[11px] text-outline" title="' + esc(detail) + '">' + esc(detail) + "</td>" +
                  '<td class="tabular px-5 py-3 text-right text-outline">' + esc(shortTime(x.storedAt)) + "</td></tr>"
                );
              })
              .join("")
          : '<tr><td colspan="5" class="px-5 py-8 text-center text-outline">没有匹配的 xAPI 日志记录。</td></tr>';
        renderPager("xapiPager", data, loadXapiLogs);
      })
      .catch(function (err) { window.TE_API.toastError(err, "xAPI 日志加载失败"); });
  }

  document.getElementById("xapiFilterBtn").addEventListener("click", function () { loadXapiLogs(1); });
  document.getElementById("xapiSearchInput").addEventListener("keydown", function (e) {
    if (e.key === "Enter") loadXapiLogs(1);
  });

  /* =========================================================
   * 7. 系统与数据库状态
   * ========================================================= */
  function loadSystem() {
    window.TE_API.get("/api/admin/system")
      .then(function (data) {
        var mins = Math.floor((data.uptimeSeconds || 0) / 60);
        var cards = [
          ["运行环境", data.env + " · Node " + data.nodeVersion],
          ["数据库实例", data.database + "（已连接）"],
          ["AI 诊断引擎", data.ai.enabled ? "已启用外部模型：" + data.ai.model : data.ai.model],
          ["服务持续运行", mins + " 分钟 (" + data.uptimeSeconds + "s)"],
        ];
        document.getElementById("systemInfoCards").innerHTML = cards
          .map(function (c) {
            return (
              '<div class="rounded-2xl border border-outline-variant/70 bg-white p-5 shadow-card">' +
              '<div class="text-[12px] text-outline">' + esc(c[0]) + "</div>" +
              '<div class="mt-1.5 text-[15px] font-bold text-primary">' + esc(c[1]) + "</div></div>"
            );
          })
          .join("");

        var migs = data.migrations || [];
        document.getElementById("systemMigrations").innerHTML = migs.length
          ? migs
              .map(function (m) {
                return (
                  '<div class="flex items-center justify-between py-2.5">' +
                  '<code class="text-[12px] text-primary">' + esc(m.version) + "</code>" +
                  '<span class="tabular text-[12px] text-outline">' + esc(shortTime(m.appliedAt)) + "</span></div>"
                );
              })
              .join("")
          : '<p class="py-4 text-outline">尚未记录版本迁移（请运行 npm run migrate）。</p>';

        document.getElementById("systemTables").innerHTML = (data.tables || [])
          .map(function (t) {
            return (
              '<div class="flex items-center justify-between rounded-xl bg-surface-container-low px-3.5 py-2.5">' +
              '<code class="truncate text-[12px] text-on-surface">' + esc(t.name) + "</code>" +
              '<b class="tabular text-primary">' + t.rows + " 行</b></div>"
            );
          })
          .join("");
      })
      .catch(function (err) { window.TE_API.toastError(err, "系统状态加载失败"); });
  }

  /* ---------------- 启动入口 ---------------- */
  function boot() {
    var cached = window.TE_AUTH && window.TE_AUTH.getUser();
    if (cached && cached.role !== "admin") {
      window.location.replace("home.html");
      return;
    }
    loadOverview();
  }

  boot();
})();
