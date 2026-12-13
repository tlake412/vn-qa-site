"use strict";
// Trang quản trị v1: 1 lần tải duy nhất, duyệt / trả lời / sửa / xoá câu hỏi.
(function () {
  var STATUS_LABEL = { pending: "Chờ duyệt", approved: "Đã duyệt", answered: "Đã trả lời" };
  var app = document.getElementById("app");
  var token = sessionStorage.getItem("adminToken") || "";
  var categories = [];
  var items = [];
  var tab = "pending";

  function h(tag, props) {
    var el = document.createElement(tag);
    Object.keys(props || {}).forEach(function (k) {
      var v = props[k];
      if (k === "class") el.className = v;
      else if (k === "text") el.textContent = v;
      else if (k === "value") el.value = v;
      else if (k === "checked") el.checked = !!v;
      else if (k.indexOf("on") === 0) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v);
    });
    function add(c) {
      if (Array.isArray(c)) return c.forEach(add);
      if (c) el.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
    }
    for (var i = 2; i < arguments.length; i++) add(arguments[i]);
    return el;
  }

  function api(body) {
    return fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
      body: JSON.stringify(body)
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (data) {
        if (r.status === 401 && body.action !== "login") { logout(); throw new Error("Phiên đăng nhập đã hết hạn."); }
        if (!r.ok) {
          var code = data.code ? " (mã lỗi: " + data.code + ")" : (r.status >= 500 ? " (mã lỗi: HTTP " + r.status + ")" : "");
          throw new Error((data.error || "Có lỗi xảy ra.") + code);
        }
        return data;
      });
    });
  }

  function logout() {
    token = "";
    sessionStorage.removeItem("adminToken");
    renderLogin();
  }

  function renderLogin(errorText) {
    var pw = h("input", { type: "password", id: "pw", autocomplete: "current-password", required: "" });
    var err = h("div", { class: errorText ? "msg err" : "msg", text: errorText || "" });
    var btn = h("button", { class: "btn btn-red", type: "submit", text: "Đăng nhập" });
    var form = h("form", { class: "login-card", onsubmit: function (e) {
      e.preventDefault();
      btn.disabled = true; btn.textContent = "Đang kiểm tra…";
      api({ action: "login", password: pw.value }).then(function (d) {
        token = d.token; sessionStorage.setItem("adminToken", token); loadList();
      }).catch(function (ex) { renderLogin(ex.message); });
    } },
      h("h2", { text: "Đăng nhập quản trị" }),
      h("label", { for: "pw", text: "Mật khẩu" }), pw,
      h("div", { class: "submit-row" }, btn),
      err);
    app.textContent = "";
    app.appendChild(form);
    pw.focus();
  }

  function loadList() {
    app.textContent = "Đang tải…";
    api({ action: "list" }).then(function (d) {
      items = d.items || [];
      categories = d.categories || [];
      renderList();
    }).catch(function (ex) {
      if (token) { app.textContent = ""; app.appendChild(h("div", { class: "msg err", text: ex.message })); }
    });
  }

  function run(body, confirmText) {
    if (confirmText && !window.confirm(confirmText)) return;
    api(body).then(loadList).catch(function (ex) { window.alert(ex.message); });
  }

  function oldItems() { return items.filter(function (q) { return q.is_old; }); }
  function count(s) { return items.filter(function (q) { return q.status === s; }).length; }

  function renderOldBanner(n) {
    var box = h("div", { class: "private" },
      h("p", { text: "Các câu hỏi có câu trả lời cuối cùng cũ hơn 12 tháng (theo chính sách quyền riêng tư)." }));
    if (n) box.appendChild(h("button", { class: "btn btn-small btn-danger", type: "button", text: "Xoá tất cả (" + n + ")",
      onclick: function () {
        if (!window.confirm("Xoá VĨNH VIỄN " + n + " câu hỏi cùng câu trả lời và liên lạc? Không thể khôi phục.")) return;
        api({ action: "deleteOld", expected: n }).then(function (d) {
          window.alert("Đã xoá " + d.deleted + " câu hỏi."); loadList();
        }).catch(function (ex) { window.alert(ex.message); loadList(); });
      } }));
    else box.appendChild(h("p", { text: "Hiện không có câu hỏi nào cần xoá." }));
    return box;
  }

  function renderList() {
    var tabs = h("div", { class: "tabs" });
    [["pending", "Chờ duyệt (" + count("pending") + ")"],
     ["approved", "Đã duyệt (" + count("approved") + ")"],
     ["answered", "Đã trả lời (" + count("answered") + ")"],
     ["old", "Cũ hơn 12 tháng (" + oldItems().length + ")"],
     ["all", "Tất cả (" + items.length + ")"]].forEach(function (t) {
      tabs.appendChild(h("button", { type: "button", class: "chip", "aria-pressed": tab === t[0] ? "true" : "false", text: t[1],
        onclick: function () { tab = t[0]; renderList(); } }));
    });
    var bar = h("div", { class: "toolbar" }, tabs,
      h("span", {},
        h("button", { class: "btn btn-small btn-ghost", type: "button", text: "Tải lại", onclick: loadList }), " ",
        h("button", { class: "btn btn-small btn-ghost", type: "button", text: "Đăng xuất", onclick: logout })));

    var shown = items.filter(function (q) { return tab === "all" || (tab === "old" ? q.is_old : q.status === tab); });
    var list = h("div", { class: "feed" });
    if (!shown.length) list.appendChild(h("p", { class: "empty", text: "Không có câu hỏi nào." }));
    shown.forEach(function (q) { list.appendChild(renderQuestion(q)); });

    app.textContent = "";
    app.appendChild(bar);
    if (tab === "old") app.appendChild(renderOldBanner(shown.length));
    app.appendChild(list);
  }

  function renderQuestion(q) {
    var card = h("article", { class: "card" });
    var view = h("div", {});
    card.appendChild(view);

    function drawView() {
      view.textContent = "";
      view.appendChild(h("div", { class: "meta" },
        h("span", { class: "status " + q.status, text: STATUS_LABEL[q.status] }),
        h("span", { class: "tag", text: q.category }),
        h("span", { text: "#" + q.id + " · " + new Date(q.created_at).toLocaleString("vi-VN") })));
      view.appendChild(h("h3", { text: q.title }));
      view.appendChild(h("p", { class: "text", text: q.body }));
      view.appendChild(h("p", { class: "by", text: "— " + q.display_name }));
      view.appendChild(h("div", { class: "private", text: "🔒 Liên lạc (chỉ admin thấy): " + (q.contact || "— không có —") }));

      q.answers.forEach(function (a) { view.appendChild(renderAnswer(a)); });

      var actions = h("div", { class: "actions" });
      if (q.status === "pending") actions.appendChild(h("button", { class: "btn btn-small btn-red", type: "button", text: "✔ Duyệt",
        onclick: function () { run({ action: "setStatus", id: q.id, status: "approved" }); } }));
      else actions.appendChild(h("button", { class: "btn btn-small btn-ghost", type: "button", text: "Ẩn (về chờ duyệt)",
        onclick: function () { run({ action: "setStatus", id: q.id, status: "pending" }); } }));
      actions.appendChild(h("button", { class: "btn btn-small btn-ghost", type: "button", text: "+ Trả lời", onclick: function () { drawAnswerForm(null); } }));
      actions.appendChild(h("button", { class: "btn btn-small btn-ghost", type: "button", text: "Sửa", onclick: drawEdit }));
      actions.appendChild(h("button", { class: "btn btn-small btn-danger", type: "button", text: "Xóa",
        onclick: function () { run({ action: "deleteQuestion", id: q.id }, "Xóa câu hỏi này cùng câu trả lời và liên lạc? Không thể khôi phục."); } }));
      view.appendChild(actions);
    }

    function renderAnswer(a) {
      var head = h("div", { class: "answer-head" }, h("span", { text: "Câu trả lời" }));
      if (a.verified) head.appendChild(h("span", { class: "badge", text: "✔ Đã kiểm chứng" }));
      var box = h("div", { class: "answer" }, head, h("p", { class: "text", text: a.body }));
      if (a.source_url) box.appendChild(h("p", { class: "source", text: "Nguồn: " + a.source_url }));
      box.appendChild(h("div", { class: "actions" },
        h("button", { class: "btn btn-small btn-ghost", type: "button", text: "Sửa", onclick: function () { drawAnswerForm(a); } }),
        h("button", { class: "btn btn-small btn-danger", type: "button", text: "Xóa",
          onclick: function () { run({ action: "deleteAnswer", id: a.id }, "Xóa câu trả lời này?"); } })));
      return box;
    }

    function drawEdit() {
      var cat = h("select", {});
      var list = categories.length ? categories : [q.category];
      list.forEach(function (c) { var o = h("option", { value: c, text: c }); if (c === q.category) o.selected = true; cat.appendChild(o); });
      var title = h("input", { type: "text", maxlength: "150", value: q.title });
      var body = h("textarea", { maxlength: "3000", value: q.body });
      var name = h("input", { type: "text", maxlength: "60", value: q.display_name });
      view.textContent = "";
      view.appendChild(h("form", { class: "subform", onsubmit: function (e) {
        e.preventDefault();
        run({ action: "updateQuestion", id: q.id, category: cat.value, title: title.value, body: body.value, display_name: name.value });
      } },
        h("label", { text: "Chủ đề" }), cat,
        h("label", { text: "Tiêu đề" }), title,
        h("label", { text: "Nội dung (che số hộ chiếu, rodné číslo nếu có)" }), body,
        h("label", { text: "Tên hiển thị" }), name,
        h("div", { class: "actions" },
          h("button", { class: "btn btn-small btn-red", type: "submit", text: "Lưu" }),
          h("button", { class: "btn btn-small btn-ghost", type: "button", text: "Hủy", onclick: drawView }))));
    }

    function drawAnswerForm(a) {
      var body = h("textarea", { maxlength: "5000", value: a ? a.body : "" });
      var src = h("input", { type: "url", placeholder: "https://…", value: a && a.source_url ? a.source_url : "" });
      var ver = h("input", { type: "checkbox", checked: a ? a.verified : false });
      view.appendChild(h("form", { class: "subform", onsubmit: function (e) {
        e.preventDefault();
        var payload = { body: body.value, source_url: src.value, verified: ver.checked };
        if (a) { payload.action = "updateAnswer"; payload.id = a.id; } else { payload.action = "addAnswer"; payload.question_id = q.id; }
        run(payload);
      } },
        h("label", { text: a ? "Sửa câu trả lời" : "Câu trả lời mới" }), body,
        h("label", { text: "Link nguồn chính thức (không bắt buộc)" }), src,
        h("label", { class: "check" }, ver, h("span", { text: "Đã kiểm chứng" })),
        h("div", { class: "actions" },
          h("button", { class: "btn btn-small btn-red", type: "submit", text: "Lưu câu trả lời" }),
          h("button", { class: "btn btn-small btn-ghost", type: "button", text: "Hủy", onclick: drawView }))));
      body.focus();
    }

    drawView();
    return card;
  }

  if (token) loadList(); else renderLogin();
})();
