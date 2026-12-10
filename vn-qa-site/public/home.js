"use strict";
// Trang chủ: ô hỏi lớn, việc thường gặp, "xem nhiều nhất", theo chủ đề, công cụ gia hạn thẻ.
// Mọi chữ từ máy chủ đều đi qua textContent. Không lưu gì trên máy (không localStorage, không cookie).
(function () {
  var $ = function (id) { return document.getElementById(id); };
  function h(tag, props) {
    var el = document.createElement(tag);
    Object.keys(props || {}).forEach(function (k) {
      if (k === "class") el.className = props[k]; else if (k === "text") el.textContent = props[k]; else el.setAttribute(k, props[k]);
    });
    for (var i = 2; i < arguments.length; i++) if (arguments[i]) el.appendChild(arguments[i]);
    return el;
  }
  function fold(s) { return String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").toLowerCase(); }

  // --- 1. Ô hỏi lớn: điền sẵn vào biểu mẫu đầy đủ (vẫn cần tick đồng ý, vẫn chờ duyệt) ---
  var GUESS = [
    ["Vé máy bay", /ve may bay|chuyen bay|\bbay\b|flight/],
    ["Thuế & EET", /thue|\beet\b|pausal|osvc|\bdph\b|ke khai|danove|kontrolni/],
    ["Visa & pobyt", /visa|cu tru|pobyt|gia han|ho chieu|quoc tich|giay phep|con moi sinh|dang ky khai sinh/],
    ["Tài chính", /ngan hang|vay|hypo|bao hiem|luong|tai khoan|tien/]
  ];
  function guessCategory(text) {
    var t = fold(text);
    for (var i = 0; i < GUESS.length; i++) if (GUESS[i][1].test(t)) return GUESS[i][0];
    return "Khác";
  }
  var big = $("bigAskForm");
  if (big) big.addEventListener("submit", function (e) {
    e.preventDefault();
    var msg = $("bigMsg"), t = $("bigAsk").value.replace(/[ \t]+/g, " ").trim();
    if (t.length < 10) { msg.className = "msg err"; msg.textContent = "Vui lòng viết ít nhất 10 ký tự."; return; }
    msg.className = "msg"; msg.textContent = "";
    var first = t.split(/\n/)[0], q = first.indexOf("?");
    var title = (q > 4 && q < 150 ? first.slice(0, q + 1) : first).slice(0, 150).trim();
    if (title.length < 5) title = t.slice(0, 150);
    $("title").value = title; $("body").value = t.slice(0, 3000);
    $("category").value = guessCategory(t);
    $("prefillHint").hidden = false;
    $("hoi").scrollIntoView({ behavior: "instant" });
    $("category").focus({ preventScroll: true });
  });

  // --- 2. Việc thường gặp: mở danh sách đã lọc (nếu chưa có câu nào thì có nút hỏi về chủ đề đó) ---
  var TASKS = [
    { label: "Gia hạn thẻ cư trú", q: "gia han the cu tru" },
    { label: "Đăng ký EET 2.0", q: "eet" },
    { label: "Paušál 2027", q: "pausal" },
    { label: "Vé máy bay Tết", cat: "Vé máy bay", q: "" },
    { label: "Đổi hộ chiếu", q: "ho chieu" },
    { label: "Con mới sinh ở Séc", q: "con moi sinh" }
  ];
  var tc = $("taskChips");
  TASKS.forEach(function (t) {
    var b = h("button", { type: "button", class: "chip", text: t.label });
    b.addEventListener("click", function () { if (window.VNFeed) window.VNFeed.filter(t.q, t.cat || "", t.label); });
    tc.appendChild(b);
  });

  // --- 3 + 4. Xem nhiều nhất / theo chủ đề (ẩn hẳn nếu chưa có câu trả lời) ---
  fetch("/api/home", { headers: { Accept: "application/json" } })
    .then(function (r) { if (!r.ok) throw new Error(); return r.json(); })
    .then(function (d) {
      if (d.top && d.top.length) {
        var ol = $("topList");
        d.top.forEach(function (q) {
          var li = h("li", {}, h("a", { href: q.url, text: q.title }));
          var meta = h("span", { class: "row-meta" }, h("span", { class: "tag", text: q.category }));
          if (q.views > 0) meta.appendChild(h("span", { text: q.views + " lượt xem" }));
          li.appendChild(meta);
          ol.appendChild(li);
        });
        $("top").hidden = false;
      }
      var any = false, box = $("catSections");
      (d.sections || []).forEach(function (s, i) {
        if (!s.items || !s.items.length) return;
        any = true;
        var ul = h("ul", { class: "linklist" });
        s.items.forEach(function (q) { ul.appendChild(h("li", {}, h("a", { href: q.url, text: q.title }))); });
        box.appendChild(h("div", { class: "cat" }, h("h3", { text: s.category }), ul, h("a", { class: "all", href: "#chu-de-" + (i + 1), text: "Xem tất cả" })));
      });
      if (any) $("chu-de").hidden = false;
    })
    .catch(function () { /* không hiện gì nếu lỗi: trang vẫn dùng được */ });

  // --- 5. Công cụ: ngày nộp gia hạn thẻ (chạy hoàn toàn trên máy bạn, không lưu) ---
  var exp = $("expiry"), out = $("expiryOut");
  function vi(iso) { var p = iso.split("-"); return p[2] + "/" + p[1] + "/" + p[0]; }
  function renderExpiry() {
    out.textContent = "";
    if (!exp.value) return;
    var today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Prague" });
    var r = window.Calc.renewalWindow(exp.value, today);
    if (r.error) { out.appendChild(h("p", { class: "err", text: r.error })); return; }
    out.appendChild(h("p", {}, h("span", { text: "Có thể nộp từ ngày " }), h("strong", { text: vi(r.start) }),
      h("span", { text: " đến ngày cuối còn hiệu lực " }), h("strong", { text: vi(r.end) }), h("span", { text: "." })));
    var note = { early: "Chưa đến lúc nộp: còn " + r.daysUntilOpen + " ngày nữa mới mở.",
      open: "Đang trong thời gian nộp. Còn " + r.daysLeft + " ngày đến hạn.",
      expired: "Thẻ đã hết hạn " + r.daysAfter + " ngày. Hãy hỏi văn phòng ngay." }[r.state];
    if (note) out.appendChild(h("p", { class: r.state === "open" ? "okline" : "warnline", text: note }));
    out.appendChild(h("p", { class: "small", text: "Kiểm tra lại với văn phòng trước khi quyết định." }));
  }
  if (exp && window.Calc) exp.addEventListener("input", renderExpiry);
})();
