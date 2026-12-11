"use strict";
// Trình duyệt chỉ gọi /api/questions. Không có mật khẩu hay chuỗi kết nối nào ở đây.
(function () {
  var CATEGORIES = ["Visa & pobyt", "Thuế & EET", "Tài chính", "Vé máy bay", "Khác"];
  var $ = function (id) { return document.getElementById(id); };

  // Tạo phần tử an toàn: nội dung người dùng luôn đi qua textContent, không dùng innerHTML.
  function h(tag, props) {
    var el = document.createElement(tag);
    Object.keys(props || {}).forEach(function (k) {
      if (k === "class") el.className = props[k];
      else if (k === "text") el.textContent = props[k];
      else el.setAttribute(k, props[k]);
    });
    for (var i = 2; i < arguments.length; i++) if (arguments[i]) el.appendChild(arguments[i]);
    return el;
  }

  $("year").textContent = new Date().getFullYear();

  var state = { category: "", q: "", offset: 0, loading: false };
  var LEGAL = "Luật, phí và hạn nộp vui lòng kiểm tra lại với văn phòng.";
  var feed = $("feed"), statusLine = $("feedStatus"), moreBtn = $("moreBtn");

  // --- Bộ lọc + ô chọn chủ đề ---
  var chips = $("chips");
  ["Tất cả"].concat(CATEGORIES).forEach(function (name, i) {
    var b = h("button", { type: "button", class: "chip", "aria-pressed": i === 0 ? "true" : "false", text: name });
    b.addEventListener("click", function () {
      state.category = i === 0 ? "" : name;
      Array.prototype.forEach.call(chips.children, function (c) { c.setAttribute("aria-pressed", c === b ? "true" : "false"); });
      load(true);
    });
    chips.appendChild(b);
  });
  var sel = $("category");
  sel.appendChild(h("option", { value: "", text: "– Chọn chủ đề –" }));
  CATEGORIES.forEach(function (c) { sel.appendChild(h("option", { value: c, text: c })); });

  // --- Danh sách ---
  function safeUrl(u) {
    try { var x = new URL(u); return (x.protocol === "http:" || x.protocol === "https:") ? x : null; } catch (e) { return null; }
  }

  function renderAnswer(a) {
    var head = h("div", { class: "answer-head" }, h("span", { text: "Câu trả lời" }));
    if (a.verified) head.appendChild(h("span", { class: "badge", text: "✔ Đã kiểm chứng" }));
    var box = h("div", { class: "answer" }, head, h("p", { class: "text", text: a.body }));
    box.appendChild(h("p", { class: "legal", text: LEGAL }));
    var url = a.source_url && safeUrl(a.source_url);
    if (url) {
      var link = h("a", { href: url.href, target: "_blank", rel: "noopener noreferrer nofollow", text: url.hostname });
      box.appendChild(h("p", { class: "source" }, h("span", { text: "Nguồn: " }), link));
    }
    return box;
  }

  function renderCard(q) {
    var date = new Date(q.created_at).toLocaleDateString("vi-VN");
    var card = h("article", { class: "card" },
      h("div", { class: "meta" }, h("span", { class: "tag", text: q.category }), h("span", { text: date })),
      h("h3", { text: q.title }),
      h("p", { class: "text", text: q.body }),
      h("p", { class: "by", text: "— " + q.display_name })
    );
    if (q.answers && q.answers.length) q.answers.forEach(function (a) { card.appendChild(renderAnswer(a)); });
    else card.appendChild(h("p", { class: "waiting", text: "Đang chờ câu trả lời…" }));
    if (q.url) card.appendChild(h("a", { class: "share-link", href: q.url, text: "Mở trang riêng để chia sẻ →" }));
    return card;
  }

  var reqId = 0;
  function load(reset) {
    if (state.loading && !reset) return;
    state.loading = true;
    var mine = ++reqId;
    if (reset) { state.offset = 0; feed.textContent = ""; }
    statusLine.textContent = "Đang tải…";
    moreBtn.hidden = true;
    var qs = "?offset=" + state.offset + (state.category ? "&category=" + encodeURIComponent(state.category) : "") + (state.q ? "&q=" + encodeURIComponent(state.q) : "");
    fetch("/api/questions" + qs, { headers: { Accept: "application/json" } })
      .then(function (r) { if (!r.ok) throw new Error(); return r.json(); })
      .then(function (data) {
        if (mine !== reqId) return; // đã có yêu cầu mới hơn
        data.items.forEach(function (q) { feed.appendChild(renderCard(q)); });
        state.offset += data.items.length;
        statusLine.textContent = feed.children.length ? "" :
          (state.q ? "Không tìm thấy câu hỏi nào khớp. Hãy thử từ khác, hoặc gửi câu hỏi mới bên dưới." : "Chưa có câu hỏi nào trong mục này. Hãy là người đầu tiên đặt câu hỏi!");
        moreBtn.hidden = !data.hasMore;
        if (askAbout) askAbout.hidden = !!feed.children.length;
      })
      .catch(function () { if (mine === reqId) statusLine.textContent = "Không tải được danh sách. Vui lòng thử lại sau."; })
      .then(function () { if (mine === reqId) state.loading = false; });
  }
  moreBtn.addEventListener("click", function () { load(false); });

  // Cho trang chủ (home.js): lọc nhanh theo từ khoá / chủ đề, và mở form với câu hỏi điền sẵn.
  function setCategory(name) {
    state.category = name;
    Array.prototype.forEach.call(chips.children, function (c) {
      c.setAttribute("aria-pressed", (name ? c.textContent === name : c.textContent === "Tất cả") ? "true" : "false");
    });
  }
  window.VNFeed = {
    filter: function (q, category, label) {
      state.label = label || q || category || "";
      setCategory(category || "");
      state.q = q || ""; $("search").value = state.q;
      load(true);
      $("cauhoi").scrollIntoView({ behavior: "instant" });
    },
    categories: CATEGORIES
  };
  function fromHash() {
    var m = /^#chu-de-([1-5])$/.exec(location.hash);
    if (m) window.VNFeed.filter("", CATEGORIES[Number(m[1]) - 1]);
  }
  window.addEventListener("hashchange", fromHash);
  var askAbout = $("askAbout");
  if (askAbout) $("askAboutLink").addEventListener("click", function () {
    var t = $("title");
    if (!t.value.trim() && state.label) t.value = state.label.charAt(0).toUpperCase() + state.label.slice(1) + ": ";
    if (state.category) sel.value = state.category;
  });

  // --- Tìm kiếm (gõ có dấu hay không dấu đều được; xử lý ở máy chủ) ---
  var searchBox = $("search"), timer = null;
  function runSearch() {
    var v = searchBox.value.replace(/\s+/g, " ").trim();
    if (v === state.q) return;
    state.q = v;
    load(true);
  }
  searchBox.addEventListener("input", function () { clearTimeout(timer); timer = setTimeout(runSearch, 350); });
  $("searchForm").addEventListener("submit", function (e) { e.preventDefault(); clearTimeout(timer); runSearch(); });
  load(true);
  fromHash();

  // --- Hạn quan trọng (ẩn nếu chưa có mục nào) ---
  fetch("/api/deadlines", { headers: { Accept: "application/json" } })
    .then(function (r) { if (!r.ok) throw new Error(); return r.json(); })
    .then(function (data) {
      if (!data.items || !data.items.length) return;
      var list = $("hanList");
      data.items.forEach(function (d) {
        var p = d.due_date.split("-"); // YYYY-MM-DD → DD/MM/YYYY (không bị lệch múi giờ)
        var li = h("li", {},
          h("span", { class: "deadline-date", text: p[2] + "/" + p[1] + "/" + p[0] + " – " }),
          h("span", { class: "deadline-title", text: d.title }));
        if (d.note) li.appendChild(h("p", { class: "deadline-note", text: d.note }));
        var url = d.source_url && safeUrl(d.source_url);
        if (url) li.appendChild(h("p", { class: "deadline-src" }, h("span", { text: "Nguồn: " }),
          h("a", { href: url.href, target: "_blank", rel: "noopener noreferrer nofollow", text: url.hostname })));
        list.appendChild(li);
      });
      $("han").hidden = false;
    })
    .catch(function () { /* không hiện gì nếu lỗi */ });

  // --- Form báo giá vé máy bay ---
  (function () {
    var ff = $("flightForm"); if (!ff) return;
    var fm = $("f_msg"), fb = $("f_send");
    var ad = $("f_adults"), ch = $("f_children");
    for (var i = 1; i <= 9; i++) ad.appendChild(h("option", { value: String(i), text: String(i) }));
    for (var j = 0; j <= 8; j++) ch.appendChild(h("option", { value: String(j), text: String(j) }));
    var today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Prague" });
    $("f_depart").min = today; $("f_return").min = today;
    $("f_depart").addEventListener("change", function () { $("f_return").min = $("f_depart").value || today; });
    function say(kind, text) { fm.className = "msg " + kind; fm.textContent = text; }
    ff.addEventListener("submit", function (e) {
      e.preventDefault(); fm.className = "msg"; fm.textContent = "";
      if (!$("f_origin").value.trim() || !$("f_dest").value.trim()) return say("err", "Vui lòng nhập nơi đi và nơi đến.");
      if (!$("f_depart").value) return say("err", "Vui lòng chọn ngày đi.");
      if ($("f_return").value && $("f_return").value < $("f_depart").value) return say("err", "Ngày về phải sau ngày đi.");
      if ($("f_zalo").value.trim().length < 3) return say("err", "Vui lòng nhập Zalo của bạn.");
      if (!$("f_consent").checked) return say("err", "Bạn cần tick đồng ý về việc xử lý dữ liệu cá nhân.");
      fb.disabled = true; fb.textContent = "Đang gửi…";
      fetch("/api/flight-quote", {
        method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          origin: $("f_origin").value, destination: $("f_dest").value,
          depart_date: $("f_depart").value, return_date: $("f_return").value,
          adults: ad.value, children: ch.value, zalo: $("f_zalo").value,
          consent: $("f_consent").checked, website: $("f_website").value
        })
      }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, d: d }; }); })
        .then(function (res) {
          if (res.ok) { ff.reset(); say("ok", "Cảm ơn bạn! Chúng tôi đã nhận yêu cầu và sẽ nhắn lại qua Zalo."); }
          else say("err", res.d.error || "Gửi chưa được. Vui lòng thử lại.");
        })
        .catch(function () { say("err", "Gửi chưa được. Vui lòng kiểm tra mạng và thử lại."); })
        .then(function () { fb.disabled = false; fb.textContent = "Gửi yêu cầu báo giá"; });
    });
  })();

  // --- Form ---
  var form = $("askForm"), msg = $("msg"), btn = $("sendBtn");
  function show(kind, text) { msg.className = "msg " + kind; msg.textContent = text; }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    msg.className = "msg"; msg.textContent = "";
    if (!sel.value) return show("err", "Vui lòng chọn chủ đề.");
    if ($("title").value.trim().length < 5) return show("err", "Tiêu đề cần ít nhất 5 ký tự.");
    if ($("body").value.trim().length < 10) return show("err", "Nội dung cần ít nhất 10 ký tự.");
    if (!$("consent").checked) return show("err", "Bạn cần tick đồng ý về việc xử lý dữ liệu cá nhân.");

    btn.disabled = true; btn.textContent = "Đang gửi…";
    fetch("/api/questions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        category: sel.value,
        title: $("title").value,
        body: $("body").value,
        display_name: $("display_name").value,
        contact: $("contact").value,
        consent: $("consent").checked,
        website: $("website").value
      })
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (data) { return { ok: r.ok, data: data, status: r.status }; });
    }).then(function (res) {
      if (res.ok) {
        form.reset();
        show("ok", "Cảm ơn bạn! Câu hỏi đã được gửi và sẽ hiển thị sau khi chúng tôi duyệt.");
      } else {
        // Mã lỗi ngắn giúp người quản trị biết nguyên nhân (không chứa bí mật). Lỗi 5xx không có mã = hàm không chạy được (HTTP 5xx).
        var code = res.data.code ? " (mã lỗi: " + res.data.code + ")" : (res.status >= 500 ? " (mã lỗi: HTTP " + res.status + ")" : "");
        show("err", (res.data.error || "Gửi chưa được. Vui lòng thử lại.") + code);
      }
    }).catch(function () {
      show("err", "Gửi chưa được. Vui lòng kiểm tra mạng và thử lại.");
    }).then(function () { btn.disabled = false; btn.textContent = "Gửi câu hỏi"; });
  });
})();
