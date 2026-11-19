/* =========================================================
 * 第三只眼 · 业务 API 客户端
 * 在 auth.js 的 request 之上，封装 GET/POST/PATCH/DELETE 与文件上传。
 * 统一解包后端的 { ok, data } 结构；错误已由 auth.js 转成 Error。
 *
 * 依赖：auth.js（TE_AUTH.request）
 * 引入顺序：ui.js → layout.js → auth.js → api.js → 页面脚本
 * ========================================================= */
(function (window) {
  "use strict";

  function qs(params) {
    var pairs = [];
    Object.keys(params || {}).forEach(function (key) {
      var value = params[key];
      if (value === undefined || value === null || value === "") return;
      pairs.push(encodeURIComponent(key) + "=" + encodeURIComponent(value));
    });
    return pairs.length ? "?" + pairs.join("&") : "";
  }

  function request(path, options) {
    return window.TE_AUTH.request(path, options);
  }

  function get(path, params) {
    return request(path + qs(params));
  }

  function post(path, body) {
    return request(path, { method: "POST", body: body || {} });
  }

  function put(path, body) {
    return request(path, { method: "PUT", body: body || {} });
  }

  function patch(path, body) {
    return request(path, { method: "PATCH", body: body || {} });
  }

  function del(path) {
    return request(path, { method: "DELETE" });
  }

  /** FormData 上传：浏览器自动带 multipart boundary，不能手动设 Content-Type */
  function upload(path, formData) {
    return request(path, { method: "POST", formData: formData });
  }

  function toastError(error, title) {
    var message =
      (error && error.message) || "请求失败，请检查网络后重试。";
    if (window.TE && window.TE.toast) {
      window.TE.toast(title || "操作失败", message, "error");
    } else {
      window.alert(message);
    }
  }

  function isNetworkError(error) {
    return Boolean(error && error.code === "NETWORK_ERROR");
  }

  window.TE_API = {
    request: request,
    get: get,
    post: post,
    put: put,
    patch: patch,
    del: del,
    upload: upload,
    qs: qs,
    toastError: toastError,
    isNetworkError: isNetworkError,
  };
})(window);
