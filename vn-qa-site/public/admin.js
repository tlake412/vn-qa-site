"use strict";
// Trang quản trị. Dữ liệu chỉ tải được sau khi đăng nhập đúng mật khẩu (kiểm tra ở máy chủ).
(function () {
  var CATEGORIES = ["Visa & pobyt", "Thuế & EET", "Tài chính", "Vé máy bay", "Khác"];
  var STATUS_LABEL = { pending: "Chờ duyệt", approved: "Đã duyệt", answered: "Đã trả lời" };
  var app = document.getElementById("app");
  var token = sessionStorage.getItem("adminToken") || "";
  var items = [];
  var deadlines = [];
  var quotes = [];
  var leads = [];
  var listings = [];
  var stats = null;
  var tab = "pending";
  var importSummary = null;

  // Tạo phần tử; nội dung luôn qua textContent/value (an toàn với dữ liệu người dùng)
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
      if (Array.isArray(c)) return c.forEach(add);   // cho phép truyền mảng phần tử con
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
        if (!r.ok) throw new Error(data.error || "Có lỗi xảy ra.");
        return data;
      });
    });
  }

  function logout() {
    token = ""; sessionStorage.removeItem("adminToken"); renderLogin();
  }

  // ---------- Đăng nhập ----------
  function renderLogin(errorText) {
    var pw = h("input", { type: "password", id: "pw", autocomplete: "current-password", required: "" });
    var err = h("div", { class: errorText ? "msg err" : "msg", text: errorText || "" });
    var form = h("form", { class: "login-card", onsubmit: function (e) {
      e.preventDefault();
      api({ action: "login", password: pw.value }).then(function (d) {
        token = d.token; sessionStorage.setItem("adminToken", token); loadList();
      }).catch(function (ex) { renderLogin(ex.message); });
    } },
      h("h2", { text: "Đăng nhập quản trị" }),
      h("label", { for: "pw", text: "Mật khẩu" }), pw,
      h("div", { class: "submit-row" }, h("button", { class: "btn btn-red", type: "submit", text: "Đăng nhập" })),
      err);
    app.textContent = ""; app.appendChild(form); pw.focus();
  }

  // ---------- Danh sách ----------
  function loadList() {
    app.textContent = "Đang tải…";
    Promise.all([api({ action: "list" }), api({ action: "listDeadlines" }), api({ action: "listQuotes" }), api({ action: "stats" }), api({ action: "listLeads" }), api({ action: "listListings" })])
      .then(function (r) { items = r[0].items; deadlines = r[1].items; quotes = r[2].items; stats = r[3]; leads = r[4].items || []; listings = r[5].items || []; renderList(); })
      .catch(function (ex) { if (token) { app.textContent = ""; app.appendChild(h("div", { class: "msg err", text: ex.message })); } });
  }

  function run(body, confirmText) {
    if (confirmText && !window.confirm(confirmText)) return;
    api(body).then(loadList).catch(function (ex) { window.alert(ex.message); });
  }

  function oldItems() { return items.filter(function (q) { return q.is_old; }); }
  function count(s) { return items.filter(function (q) { return q.status === s; }).length; }

  function renderList() {
    var tabs = h("div", { class: "tabs" });
    [["pending", "Chờ duyệt (" + count("pending") + ")"], ["approved", "Đã duyệt (" + count("approved") + ")"],
     ["answered", "Đã trả lời (" + count("answered") + ")"], ["old", "Cũ hơn 12 tháng (" + oldItems().length + ")"], ["all", "Tất cả (" + items.length + ")"]].forEach(function (t) {
      tabs.appendChild(h("button", { type: "button", class: "chip", "aria-pressed": tab === t[0] ? "true" : "false", text: t[1],
        onclick: function () { tab = t[0]; renderList(); } }));
    });
    var bar = h("div", { class: "toolbar" }, tabs,
      h("span", {}, h("button", { class: "btn btn-small btn-ghost", type: "button", text: "Nhập câu hỏi mẫu", onclick: function () { fileInput.click(); } }), " ",
        h("button", { class: "btn btn-small btn-ghost", type: "button", text: "Tải lại", onclick: loadList }), " ",
        h("button", { class: "btn btn-small btn-ghost", type: "button", text: "Đăng xuất", onclick: logout })));

    var shown = items.filter(function (q) { return tab === "all" || (tab === "old" ? q.is_old : q.status === tab); });
    var list = h("div", { class: "feed" });
    if (!shown.length) list.appendChild(h("p", { class: "empty", text: "Không có câu hỏi nào." }));
    shown.forEach(function (q) { list.appendChild(renderQuestion(q)); });

    app.textContent = ""; app.appendChild(renderStats()); app.appendChild(renderListings()); app.appendChild(renderLeads()); app.appendChild(renderQuotes()); app.appendChild(renderImportHelp()); app.appendChild(renderDeadlines()); app.appendChild(bar);
    if (importSummary) app.appendChild(renderImportSummary());
    if (tab === "old") app.appendChild(renderOldBanner(shown.length));
    app.appendChild(list);
  }

  // ---------- Nhập câu hỏi mẫu ----------
  var EXAMPLE = JSON.stringify([{
    category: "Visa & pobyt",
    title: "[MẪU] Thẻ cư trú sắp hết hạn thì cần làm gì?",
    body: "[MẪU] Thẻ cư trú của tôi sắp hết hạn. Tôi cần chuẩn bị gì và nộp ở đâu?",
    answer: "[MẪU] Câu trả lời của bạn ở đây.",
    source_url: "https://example.com/nguon-chinh-thuc"
  }], null, 2);

  var fileInput = h("input", { type: "file", accept: ".json,application/json", class: "hp", tabindex: "-1", "aria-hidden": "true" });
  document.body.appendChild(fileInput); // must be in the page for the picker to open on all browsers
  fileInput.addEventListener("change", function () {
    var f = fileInput.files && fileInput.files[0];
    fileInput.value = "";
    if (!f) return;
    if (f.size > 900000) return window.alert("File quá lớn (tối đa khoảng 900 KB).");
    f.text().then(function (text) {
      var items;
      try { items = JSON.parse(text); } catch (e) { return window.alert("File không phải JSON hợp lệ. Hãy kiểm tra dấu ngoặc, dấu phẩy và dấu nháy kép."); }
      if (!Array.isArray(items)) return window.alert("File phải bắt đầu bằng [ và là một danh sách các câu hỏi.");
      if (!window.confirm("Nhập " + items.length + " mục từ “" + f.name + "”?\nTất cả sẽ ở trạng thái CHỜ DUYỆT, câu trả lời CHƯA kiểm chứng.")) return;
      api({ action: "importQuestions", items: items }).then(function (d) {
        importSummary = { file: f.name, imported: d.imported, skipped: d.skipped, errors: d.errors };
        tab = "pending"; loadList();
      }).catch(function (ex) { window.alert(ex.message); });
    });
  });

  function renderImportHelp() {
    return h("details", { class: "card deadlines-admin" },
      h("summary", { class: "dl-summary", text: "📥 Định dạng file nhập câu hỏi mẫu (JSON)" }),
      h("div", { class: "subform" },
        h("p", { class: "text", text: "Mỗi mục có: category, title, body (bắt buộc); answer, source_url (không bắt buộc; source_url cần có answer). category phải đúng một trong: " + CATEGORIES.join(" | ") + ". Tối đa 100 mục mỗi lần. Tất cả được lưu CHỜ DUYỆT, câu trả lời CHƯA kiểm chứng, dù file ghi gì. Mục trùng tiêu đề sẽ bị bỏ qua." }),
        h("pre", { class: "code", text: EXAMPLE })));
  }

  function renderImportSummary() {
    var s = importSummary;
    var box = h("div", { class: "private" },
      h("strong", { text: "Kết quả nhập “" + s.file + "”: " }),
      h("span", { text: "đã nhập " + s.imported + " · bỏ qua " + s.skipped.length + " · lỗi " + s.errors.length }));
    function list(title, arr) {
      if (!arr.length) return;
      box.appendChild(h("p", { text: title }));
      var ul = h("ul", {});
      arr.forEach(function (x) { ul.appendChild(h("li", { text: "Mục " + x.n + (x.title ? " (" + x.title + ")" : "") + ": " + x.reason })); });
      box.appendChild(ul);
    }
    list("Bỏ qua:", s.skipped); list("Lỗi (chưa nhập):", s.errors);
    if (s.imported) box.appendChild(h("p", { text: "Các câu hỏi mới nằm ở tab “Chờ duyệt”. Chưa có gì hiển thị công khai." }));
    box.appendChild(h("button", { class: "btn btn-small btn-ghost", type: "button", text: "Đóng", onclick: function () { importSummary = null; renderList(); } }));
    return box;
  }

  // ---------- Cũ hơn 12 tháng ----------
  function renderOldBanner(n) {
    var box = h("div", { class: "private" },
      h("p", { text: "Các câu hỏi có câu trả lời mà câu trả lời cuối cùng đã quá 12 tháng (theo chính sách quyền riêng tư). Câu hỏi chưa có câu trả lời không nằm trong danh sách này." }));
    if (n) box.appendChild(h("button", { class: "btn btn-small btn-danger", type: "button", text: "Xoá tất cả (" + n + ")",
      onclick: function () {
        if (!window.confirm("Xoá VĨNH VIỄN " + n + " câu hỏi cùng câu trả lời và thông tin liên lạc? Không thể khôi phục.")) return;
        api({ action: "deleteOld", expected: n }).then(function (d) {
          window.alert("Đã xoá " + d.deleted + " câu hỏi."); loadList();
        }).catch(function (ex) { window.alert(ex.message); loadList(); });
      } }));
    else box.appendChild(h("p", { text: "Hiện không có câu hỏi nào cần xoá." }));
    return box;
  }

  // ---------- Thống kê ----------
  function hours(x) {
    if (x == null) return "—";
    return x < 48 ? x.toLocaleString("vi-VN") + " giờ" : (x / 24).toLocaleString("vi-VN", { maximumFractionDigits: 1 }) + " ngày";
  }
  function renderStats() {
    var box = h("details", { class: "card deadlines-admin" });
    var o = stats.overall;
    box.appendChild(h("summary", { class: "dl-summary", text: "📊 Thống kê – TB đến câu trả lời đã kiểm chứng: " + hours(o.avg_h) }));
    var body = h("div", { class: "subform" }); box.appendChild(body);
    body.appendChild(h("p", { class: "text", text: "Từ lúc gửi câu hỏi đến câu trả lời ĐÃ KIỂM CHỨNG đầu tiên: trung bình " + hours(o.avg_h) + ", trung vị " + hours(o.med_h) + " (" + o.n + " câu)." }));
    body.appendChild(h("p", { class: "text", text: "Đang chờ duyệt: " + stats.backlog.pending + " câu" + (stats.backlog.pending ? " · câu chờ lâu nhất: " + hours(stats.backlog.oldest_h) : "") + "." }));
    var table = h("table", { class: "stats" });
    table.appendChild(h("thead", {}, h("tr", {}, ["Chủ đề", "Tổng", "Chờ duyệt", "Đã đăng", "Đã kiểm chứng", "TB (giờ→kiểm chứng)"].map(function (t) { return h("th", { text: t }); }))));
    var tb = h("tbody", {});
    stats.categories.forEach(function (c) {
      tb.appendChild(h("tr", {}, [c.category, c.total, c.pending, c.published, c.verified, c.checked_n ? hours(c.avg_h) + " (" + c.checked_n + ")" : "—"].map(function (t) { return h("td", { text: String(t) }); })));
    });
    table.appendChild(tb);
    body.appendChild(h("div", { class: "table-wrap" }, table));
    body.appendChild(h("p", { class: "hint", text: "Chỉ tính câu hỏi do người dùng gửi; " + stats.imported + " câu nhập mẫu không được tính. Thời gian kiểm chứng chỉ tính cho câu trả lời được tick “Đã kiểm chứng” sau khi có tính năng này." }));
    return box;
  }

  // ---------- Tin việc làm & nhà ở ----------
  function listingState(x) {
    if (x.status === "pending") return ["pending", "Chờ duyệt"];
    if (x.status === "filled") return ["answered", "Đã xong / ẩn"];
    return x.is_live ? ["approved", "Đang hiện – còn " + x.days_left + " ngày"] : ["pending", "Hết hạn"];
  }
  function renderListings() {
    var pend = listings.filter(function (x) { return x.status === "pending"; }).length;
    var oldN = listings.filter(function (x) { return x.is_old; }).length;
    var box = h("details", { class: "card deadlines-admin" });
    if (pend) box.setAttribute("open", "");
    box.appendChild(h("summary", { class: "dl-summary", text: "💼🏠 Tin việc làm & nhà ở (" + pend + " chờ duyệt / " + listings.length + ")" }));
    var body = h("div", {}); box.appendChild(body);
    if (!listings.length) body.appendChild(h("p", { class: "empty", text: "Chưa có tin nào." }));
    listings.forEach(function (x) {
      var st = listingState(x), row = h("div", { class: "answer" }), view = h("div", {});
      row.appendChild(view);
      function draw() {
        view.textContent = "";
        view.appendChild(h("div", { class: "answer-head" },
          h("span", { class: "status " + st[0], text: st[1] }),
          h("span", { text: (x.kind === "job" ? "Việc làm" : "Nhà ở") + " · " + x.category_label + " · " + x.city + (x.has_housing ? " · Có chỗ ở" : "") })));
        view.appendChild(h("strong", { text: x.title }));
        view.appendChild(h("p", { class: "text", text: x.body }));
        view.appendChild(h("p", { class: "text", text: x.band_label + (x.amount_text ? " · " + x.amount_text : "") }));
        view.appendChild(h("div", { class: "private", text: "📞 Liên hệ (hiện công khai khi tin được duyệt): " + x.contact + " · gửi " + new Date(x.created_at).toLocaleString("vi-VN") }));
        var a = h("div", { class: "actions" });
        a.appendChild(h("button", { class: "btn btn-small btn-red", type: "button", text: x.status === "pending" ? "✔ Duyệt" : "↻ Gia hạn 30 ngày",
          onclick: function () { run({ action: "approveListing", id: x.id }); } }));
        if (x.status !== "filled") a.appendChild(h("button", { class: "btn btn-small btn-ghost", type: "button", text: "Đã tuyển / đã cho thuê – Ẩn",
          onclick: function () { run({ action: "fillListing", id: x.id }); } }));
        a.appendChild(h("button", { class: "btn btn-small btn-ghost", type: "button", text: "Sửa", onclick: edit }));
        a.appendChild(h("button", { class: "btn btn-small btn-danger", type: "button", text: "Xóa",
          onclick: function () { run({ action: "deleteListing", id: x.id }, "Xóa tin này?"); } }));
        view.appendChild(a);
      }
      function edit() {
        var t = h("input", { type: "text", maxlength: "100", value: x.title }), b = h("textarea", { maxlength: "1500", value: x.body });
        view.textContent = "";
        view.appendChild(h("form", { class: "subform", onsubmit: function (e) { e.preventDefault(); run({ action: "updateListing", id: x.id, title: t.value, body: b.value }); } },
          h("label", { text: "Tiêu đề" }), t, h("label", { text: "Nội dung (che số giấy tờ nếu có)" }), b,
          h("div", { class: "actions" }, h("button", { class: "btn btn-small btn-red", type: "submit", text: "Lưu" }),
            h("button", { class: "btn btn-small btn-ghost", type: "button", text: "Hủy", onclick: draw }))));
      }
      draw(); body.appendChild(row);
    });
    if (oldN) body.appendChild(h("div", { class: "actions" }, h("button", { class: "btn btn-small btn-danger", type: "button",
      text: "Xoá tin cũ hơn 12 tháng (" + oldN + ")",
      onclick: function () {
        if (!window.confirm("Xoá VĨNH VIỄN " + oldN + " tin cũ hơn 12 tháng? Không thể khôi phục.")) return;
        api({ action: "deleteOldListings", expected: oldN }).then(function (d) { window.alert("Đã xoá " + d.deleted + " tin."); loadList(); })
          .catch(function (ex) { window.alert(ex.message); loadList(); });
      } })));
    return box;
  }

  // ---------- Yêu cầu dịch vụ (riêng tư) ----------
  var KIND_LABEL = { visa: "Mời người thân / Visa", property: "Mua nhà & Tài chính", tax: "Thuế & VZP" };
  function renderLeads() {
    var fresh = leads.filter(function (x) { return x.status === "new"; }).length;
    var oldN = leads.filter(function (x) { return x.is_old; }).length;
    var box = h("details", { class: "card deadlines-admin" });
    if (fresh) box.setAttribute("open", "");
    box.appendChild(h("summary", { class: "dl-summary", text: "🧾 Yêu cầu dịch vụ (" + fresh + " mới / " + leads.length + ") – chỉ admin thấy" }));
    var body = h("div", {}); box.appendChild(body);
    if (!leads.length) body.appendChild(h("p", { class: "empty", text: "Chưa có yêu cầu nào." }));
    leads.forEach(function (x) {
      var row = h("div", { class: "answer" },
        h("div", { class: "answer-head" },
          h("span", { class: "status " + (x.status === "new" ? "pending" : "answered"), text: x.status === "new" ? "Mới" : "Đã xử lý" }),
          h("span", { text: KIND_LABEL[x.kind] || x.kind })),
        h("ul", {}, x.summary.map(function (p) { return h("li", { text: p[0] + ": " + p[1] }); })),
        h("div", { class: "private", text: "🔒 Liên hệ: " + x.contact + " · gửi lúc " + new Date(x.created_at).toLocaleString("vi-VN") }),
        h("div", { class: "actions" },
          h("button", { class: "btn btn-small btn-ghost", type: "button", text: x.status === "new" ? "✔ Đánh dấu đã xử lý" : "Mở lại",
            onclick: function () { run({ action: "setLeadStatus", id: x.id, status: x.status === "new" ? "done" : "new" }); } }),
          h("button", { class: "btn btn-small btn-danger", type: "button", text: "Xóa",
            onclick: function () { run({ action: "deleteLead", id: x.id }, "Xóa yêu cầu này?"); } })));
      body.appendChild(row);
    });
    if (oldN) body.appendChild(h("div", { class: "actions" }, h("button", { class: "btn btn-small btn-danger", type: "button",
      text: "Xoá yêu cầu cũ hơn 12 tháng (" + oldN + ")",
      onclick: function () {
        if (!window.confirm("Xoá VĨNH VIỄN " + oldN + " yêu cầu dịch vụ cũ hơn 12 tháng? Không thể khôi phục.")) return;
        api({ action: "deleteOldLeads", expected: oldN }).then(function (d) { window.alert("Đã xoá " + d.deleted + " yêu cầu."); loadList(); })
          .catch(function (ex) { window.alert(ex.message); loadList(); });
      } })));
    return box;
  }

  // ---------- Yêu cầu báo giá vé máy bay (riêng tư) ----------
  function dmy(ymd) { var p = ymd.split("-"); return p[2] + "/" + p[1] + "/" + p[0]; }
  function renderQuotes() {
    var fresh = quotes.filter(function (x) { return x.status === "new"; }).length;
    var oldN = quotes.filter(function (x) { return x.is_old; }).length;
    var box = h("details", { class: "card deadlines-admin" });
    if (fresh) box.setAttribute("open", "");
    box.appendChild(h("summary", { class: "dl-summary", text: "✈️ Yêu cầu báo giá vé (" + fresh + " mới / " + quotes.length + ") – chỉ admin thấy" }));
    var body = h("div", {}); box.appendChild(body);
    if (!quotes.length) body.appendChild(h("p", { class: "empty", text: "Chưa có yêu cầu nào." }));
    quotes.forEach(function (x) {
      var route = x.origin + " → " + x.destination + " · đi " + dmy(x.depart_date) + (x.return_date ? " · về " + dmy(x.return_date) : " · một chiều");
      var row = h("div", { class: "answer" },
        h("div", { class: "answer-head" },
          h("span", { class: "status " + (x.status === "new" ? "pending" : "answered"), text: x.status === "new" ? "Mới" : "Đã xử lý" }),
          h("span", { text: route })),
        h("p", { class: "text", text: x.adults + " người lớn" + (x.children ? ", " + x.children + " trẻ em" : "") }),
        h("div", { class: "private", text: "🔒 Zalo: " + x.zalo + " · gửi lúc " + new Date(x.created_at).toLocaleString("vi-VN") }),
        h("div", { class: "actions" },
          h("button", { class: "btn btn-small btn-ghost", type: "button", text: x.status === "new" ? "✔ Đánh dấu đã xử lý" : "Mở lại",
            onclick: function () { run({ action: "setQuoteStatus", id: x.id, status: x.status === "new" ? "done" : "new" }); } }),
          h("button", { class: "btn btn-small btn-danger", type: "button", text: "Xóa",
            onclick: function () { run({ action: "deleteQuote", id: x.id }, "Xóa yêu cầu này?"); } })));
      body.appendChild(row);
    });
    if (oldN) body.appendChild(h("div", { class: "actions" }, h("button", { class: "btn btn-small btn-danger", type: "button",
      text: "Xoá yêu cầu cũ hơn 12 tháng (" + oldN + ")",
      onclick: function () {
        if (!window.confirm("Xoá VĨNH VIỄN " + oldN + " yêu cầu báo giá cũ hơn 12 tháng? Không thể khôi phục.")) return;
        api({ action: "deleteOldQuotes", expected: oldN }).then(function (d) { window.alert("Đã xoá " + d.deleted + " yêu cầu."); loadList(); })
          .catch(function (ex) { window.alert(ex.message); loadList(); });
      } })));
    return box;
  }

  // ---------- Hạn quan trọng ----------
  function renderDeadlines() {
    var box = h("details", { class: "card deadlines-admin" });
    box.appendChild(h("summary", { class: "dl-summary", text: "📅 Hạn quan trọng (" + deadlines.length + ") – hiện ở đầu trang chủ" }));
    var body = h("div", {});
    box.appendChild(body);

    function form(d) {
      var title = h("input", { type: "text", maxlength: "120", value: d ? d.title : "", required: "" });
      var date = h("input", { type: "date", value: d ? d.due_date : "", required: "" });
      var note = h("textarea", { maxlength: "300", value: d && d.note ? d.note : "" });
      var src = h("input", { type: "url", placeholder: "https://…", value: d && d.source_url ? d.source_url : "" });
      return h("form", { class: "subform", onsubmit: function (e) {
        e.preventDefault();
        var p = { title: title.value, due_date: date.value, note: note.value, source_url: src.value };
        if (d) { p.action = "updateDeadline"; p.id = d.id; } else p.action = "addDeadline";
        run(p);
      } },
        h("label", { text: "Tiêu đề" }), title,
        h("label", { text: "Ngày hạn" }), date,
        h("label", { text: "Ghi chú ngắn (không bắt buộc)" }), note,
        h("label", { text: "Link nguồn (không bắt buộc)" }), src,
        h("div", { class: "actions" },
          h("button", { class: "btn btn-small btn-red", type: "submit", text: "Lưu" }),
          h("button", { class: "btn btn-small btn-ghost", type: "button", text: "Hủy", onclick: draw })));
    }

    function draw() {
      body.textContent = "";
      if (!deadlines.length) body.appendChild(h("p", { class: "empty", text: "Chưa có hạn nào – hộp “Hạn quan trọng” đang ẩn trên trang chủ." }));
      deadlines.forEach(function (d) {
        var p = d.due_date.split("-");
        var row = h("div", { class: "answer" },
          h("div", { class: "answer-head", text: p[2] + "/" + p[1] + "/" + p[0] + " – " + d.title }));
        if (d.note) row.appendChild(h("p", { class: "text", text: d.note }));
        if (d.source_url) row.appendChild(h("p", { class: "source", text: "Nguồn: " + d.source_url }));
        row.appendChild(h("div", { class: "actions" },
          h("button", { class: "btn btn-small btn-ghost", type: "button", text: "Sửa", onclick: function () { row.replaceWith(form(d)); } }),
          h("button", { class: "btn btn-small btn-danger", type: "button", text: "Xóa",
            onclick: function () { run({ action: "deleteDeadline", id: d.id }, "Xóa hạn này?"); } })));
        body.appendChild(row);
      });
      body.appendChild(h("div", { class: "actions" }, h("button", { class: "btn btn-small btn-red", type: "button", text: "+ Thêm hạn mới",
        onclick: function () { body.appendChild(form(null)); } })));
      body.appendChild(h("p", { class: "hint", text: "Hạn đã qua ngày sẽ tự ẩn khỏi trang chủ." }));
    }
    draw();
    return box;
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
        h("span", { text: "#" + q.id + " · " + new Date(q.created_at).toLocaleString("vi-VN") }),
        q.last_answer_at ? h("span", { text: "Trả lời cuối: " + new Date(q.last_answer_at).toLocaleDateString("vi-VN") }) : null));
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
      actions.appendChild(h("button", { class: "btn btn-small btn-ghost", type: "button", text: "Sửa câu hỏi", onclick: drawEdit }));
      actions.appendChild(h("button", { class: "btn btn-small btn-ghost", type: "button", text: "+ Thêm câu trả lời", onclick: function () { drawAnswerForm(null); } }));
      actions.appendChild(h("button", { class: "btn btn-small btn-danger", type: "button", text: "Xóa",
        onclick: function () { run({ action: "deleteQuestion", id: q.id }, "Xóa câu hỏi này cùng câu trả lời và thông tin liên lạc? Không thể khôi phục."); } }));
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
      CATEGORIES.forEach(function (c) { var o = h("option", { value: c, text: c }); if (c === q.category) o.selected = true; cat.appendChild(o); });
      var title = h("input", { type: "text", maxlength: "150", value: q.title });
      var body = h("textarea", { maxlength: "3000", value: q.body });
      var name = h("input", { type: "text", maxlength: "60", value: q.display_name });
      var f = h("form", { class: "subform", onsubmit: function (e) {
        e.preventDefault();
        run({ action: "updateQuestion", id: q.id, category: cat.value, title: title.value, body: body.value, display_name: name.value });
      } },
        h("label", { text: "Chủ đề" }), cat,
        h("label", { text: "Tiêu đề" }), title,
        h("label", { text: "Nội dung (có thể che số hộ chiếu, rodné číslo… trước khi duyệt)" }), body,
        h("label", { text: "Tên hiển thị" }), name,
        h("div", { class: "actions" },
          h("button", { class: "btn btn-small btn-red", type: "submit", text: "Lưu" }),
          h("button", { class: "btn btn-small btn-ghost", type: "button", text: "Hủy", onclick: drawView })));
      view.textContent = ""; view.appendChild(f);
    }

    function drawAnswerForm(a) {
      var body = h("textarea", { maxlength: "5000", value: a ? a.body : "" });
      var src = h("input", { type: "url", placeholder: "https://…", value: a && a.source_url ? a.source_url : "" });
      var ver = h("input", { type: "checkbox", checked: a ? a.verified : false });
      var f = h("form", { class: "subform", onsubmit: function (e) {
        e.preventDefault();
        var payload = { body: body.value, source_url: src.value, verified: ver.checked };
        if (a) { payload.action = "updateAnswer"; payload.id = a.id; } else { payload.action = "addAnswer"; payload.question_id = q.id; }
        run(payload);
      } },
        h("label", { text: a ? "Sửa câu trả lời" : "Câu trả lời mới" }), body,
        h("label", { text: "Link nguồn (nếu có)" }), src,
        h("label", { class: "check" }, ver, h("span", { text: "Đã kiểm chứng (hiện huy hiệu “Đã kiểm chứng” + link nguồn)" })),
        h("div", { class: "actions" },
          h("button", { class: "btn btn-small btn-red", type: "submit", text: "Lưu câu trả lời" }),
          h("button", { class: "btn btn-small btn-ghost", type: "button", text: "Hủy", onclick: drawView })));
      view.appendChild(f);
      body.focus();
    }

    drawView();
    return card;
  }

  if (token) loadList(); else renderLogin();
})();
