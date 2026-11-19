/* =========================================================
 * 学习打卡 · 服务器状态（PRD 5.3.6 / 5.9）
 * 首页与个人中心共用同一份接口数据，天数口径一致。
 * 打卡资格由后端按「课程观看 / 评课提交 / 教案反思」判定。
 *
 * 依赖：auth.js、api.js（TE_API）
 * ========================================================= */
(function (window) {
  "use strict";

  // 旧版本把示例打卡写进了 localStorage，这里主动清掉，避免与真实数据打架
  try {
    window.localStorage.removeItem("te.checkins.v1");
  } catch (error) {
    /* 隐私模式下忽略 */
  }

  var state = null;
  var pending = null;
  var months = {};

  function pad(n) {
    return String(n).padStart(2, "0");
  }

  function todayState(force) {
    if (state && !force) return Promise.resolve(state);
    if (pending && !force) return pending;
    pending = window.TE_API.get("/api/checkins/today")
      .then(function (data) {
        state = data;
        pending = null;
        return data;
      })
      .catch(function (error) {
        pending = null;
        throw error;
      });
    return pending;
  }

  function checkIn() {
    return window.TE_API.post("/api/checkins").then(function (data) {
      state = data;
      return data;
    });
  }

  function calendar(year, month) {
    var key = year + "-" + pad(month);
    if (months[key]) return Promise.resolve(months[key]);
    return window.TE_API.get("/api/checkins/calendar", { month: key })
      .then(function (data) {
        months[key] = data;
        return data;
      });
  }

  function forgetMonth(year, month) {
    delete months[year + "-" + pad(month)];
  }

  window.TE_CHECKIN = {
    todayState: todayState,
    checkIn: checkIn,
    calendar: calendar,
    forgetMonth: forgetMonth,
    state: function () {
      return state;
    },
    today: function () {
      return state ? state.today : "";
    },
    hasToday: function () {
      return Boolean(state && state.checkedIn);
    },
    streak: function () {
      return state ? state.streak : 0;
    },
    totalDays: function () {
      return state ? state.totalDays : 0;
    },
    eligible: function () {
      return Boolean(state && state.eligible);
    },
  };

  // 预热一次，页面脚本随后可直接读缓存
  todayState().catch(function () {
    /* 首页脚本会再次处理错误提示 */
  });
})(window);
