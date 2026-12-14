"use strict";
// Trình duyệt chỉ gọi /api/questions. Danh sách chủ đề lấy từ máy chủ (1 nguồn duy nhất).
(function () {
  var FALLBACK_CATS = [
    "Visa & pobyt", "Thuế & EET", "ČSSZ & VZP", "Tài chính", "Vay & nợ",
    "Vé máy bay", "Hồ sơ visa khó", "Dịch thuật", "Bác sĩ & y tế", "Khác"
  ];
  var LEGAL = "Luật, phí và hạn nộp vui lòng kiểm tra lại với văn phòng.";
  var $ = function (id) { return document.getElementById(id); };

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

  var yearEl = $("year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  var state = { category: "", q: "", offset: 0, loading: false, catsReady: false, cats: FALLBACK_CATS };
  var feed = $("feed"), statusLine = $("feedStatus"), moreBtn = $("moreBtn");
  var chips = $("chips"), sel = $("category");

  function catTone(name) {
    var idx = state.cats.indexOf(name);
    return "cat-" + ((idx >= 0 ? idx : 0) % 6);
  }

  function renderCategories(list) {
    state.cats = list;
    var prev = sel.value;
    chips.textContent = "";
    ["Tất cả"].concat(list).forEach(function (name, i) {
      var val = i === 0 ? "" : name;
      var b = h("button", { type: "button", class: "chip", "data-cat": val, "aria-pressed": state.category === val ? "true" : "false", text: name });
      b.addEventListener("click", function () {
        state.category = val;
        Array.prototype.forEach.call(chips.children, function (c) { c.setAttribute("aria-pressed", c === b ? "true" : "false"); });
        load(true);
      });
      chips.appendChild(b);
    });
    sel.textContent = "";
    sel.appendChild(h("option", { value: "", text: "– Chọn chủ đề –" }));
    list.forEach(function (c) { sel.appendChild(h("option", { value: c, text: c })); });
    if (prev && list.indexOf(prev) !== -1) sel.value = prev;
  }
  renderCategories(FALLBACK_CATS);

  function safeUrl(u) {
    try { var x = new URL(u); return (x.protocol === "http:" || x.protocol === "https:") ? x : null; } catch (e) { return null; }
  }

  function avatarInfo(name) {
    var s = String(name || "").trim();
    if (!s || s === "Ẩn danh") return { ch: "★", cls: "av-0" };
    var sum = 0;
    for (var i = 0; i < s.length; i++) sum = (sum + s.charCodeAt(i)) % 5;
    return { ch: s.charAt(0).toUpperCase(), cls: "av-" + sum };
  }

  function renderAnswer(a) {
    var head = h("div", { class: "answer-head" }, h("span", { text: "Câu trả lời" }));
    if (a.verified) head.appendChild(h("span", { class: "badge", text: "✔ Đã kiểm chứng" }));
    var box = h("div", { class: "answer" }, head, h("p", { class: "text", text: a.body }));
    box.appendChild(h("p", { class: "legal", text: LEGAL }));
    var url = a.source_url && safeUrl(a.source_url);
    if (url) {
      box.appendChild(h("p", { class: "source" }, h("span", { text: "Nguồn: " }),
        h("a", { href: url.href, target: "_blank", rel: "noopener noreferrer nofollow", text: url.hostname })));
    }
    return box;
  }

  function renderCard(q) {
    var date = new Date(q.created_at).toLocaleDateString("vi-VN");
    var av = avatarInfo(q.display_name);
    var tagBtn = h("button", { type: "button", class: "tag tag-btn " + catTone(q.category), text: q.category });
    tagBtn.addEventListener("click", function () {
      state.category = q.category;
      Array.prototype.forEach.call(chips.children, function (c) { c.setAttribute("aria-pressed", c.getAttribute("data-cat") === q.category ? "true" : "false"); });
      load(true);
    });
    var card = h("article", { class: "card post-card" },
      h("div", { class: "post-head" },
        h("span", { class: "avatar " + av.cls, "aria-hidden": "true", text: av.ch }),
        h("div", { class: "post-who" },
          h("span", { class: "post-author", text: q.display_name }),
          h("span", { class: "post-date", text: date })
        ),
        tagBtn
      ),
      h("h3", { text: q.title }),
      h("p", { class: "text", text: q.body })
    );
    if (q.answers && q.answers.length) {
      var thread = h("div", { class: "post-thread" });
      q.answers.forEach(function (a) { thread.appendChild(renderAnswer(a)); });
      card.appendChild(thread);
    } else {
      card.appendChild(h("p", { class: "waiting", text: "Đang chờ câu trả lời từ quản trị viên…" }));
    }
    if (q.url) card.appendChild(h("a", { class: "share-link", href: q.url, text: "Mở trang riêng để chia sẻ →" }));
    return card;
  }

  function renderEmptyState() {
    statusLine.textContent = "";
    var text = state.q
      ? "Chưa tìm thấy câu hỏi nào khớp với “" + state.q + "”. Bạn có thể thử từ ngắn hơn hoặc gửi câu hỏi mới ngay bên dưới."
      : "Chưa có câu hỏi nào trong mục này. Bạn cứ mạnh dạn là người đầu tiên đặt câu hỏi nhé!";
    var box = h("div", { class: "empty-card" }, h("p", { text: text }));
    var row = h("div", { class: "actions" }, h("a", { class: "btn btn-small btn-red", href: "#hoi", text: "Gửi câu hỏi ngay" }));
    if (state.q || state.category) {
      var clearBtn = h("button", { class: "btn btn-small btn-soft", type: "button", text: "Xem tất cả câu hỏi" });
      clearBtn.addEventListener("click", function () {
        state.q = "";
        state.category = "";
        $("search").value = "";
        Array.prototype.forEach.call(chips.children, function (c, idx) { c.setAttribute("aria-pressed", idx === 0 ? "true" : "false"); });
        load(true);
      });
      row.appendChild(clearBtn);
    }
    box.appendChild(row);
    statusLine.appendChild(box);
  }

  var reqId = 0;
  function load(reset) {
    if (state.loading && !reset) return;
    state.loading = true;
    var mine = ++reqId;
    if (reset) { state.offset = 0; feed.textContent = ""; }
    statusLine.textContent = "Đang tải câu hỏi…";
    moreBtn.hidden = true;
    var qs = "?offset=" + state.offset + (state.category ? "&category=" + encodeURIComponent(state.category) : "") + (state.q ? "&q=" + encodeURIComponent(state.q) : "");
    fetch("/api/questions" + qs, { headers: { Accept: "application/json" } })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, status: r.status, d: d }; }); })
      .then(function (res) {
        if (mine !== reqId) return;
        if (!res.ok) {
          var code = res.d.code ? " (mã lỗi: " + res.d.code + ")" : (res.status >= 500 ? " (mã lỗi: HTTP " + res.status + ")" : "");
          statusLine.textContent = "Không tải được danh sách. Vui lòng thử lại sau." + code;
          return;
        }
        if (!state.catsReady && Array.isArray(res.d.categories) && res.d.categories.length) {
          state.catsReady = true;
          renderCategories(res.d.categories);
        }
        (res.d.items || []).forEach(function (q) { feed.appendChild(renderCard(q)); });
        state.offset += (res.d.items || []).length;
        if (feed.children.length) statusLine.textContent = "";
        else renderEmptyState();
        moreBtn.hidden = !res.d.hasMore;
      })
      .catch(function () { if (mine === reqId) statusLine.textContent = "Không tải được danh sách. Bạn kiểm tra mạng rồi thử lại nhé."; })
      .then(function () { if (mine === reqId) state.loading = false; });
  }
  moreBtn.addEventListener("click", function () { load(false); });

  // Tìm kiếm không dấu (xử lý ở máy chủ, debounce 350ms)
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

  // Gửi câu hỏi mới
  var form = $("askForm"), msg = $("msg"), btn = $("sendBtn");
  function show(kind, text) { msg.className = "msg " + kind; msg.textContent = text; }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    msg.className = "msg"; msg.textContent = "";
    if (!sel.value) return show("err", "Bạn vui lòng chọn chủ đề trước khi gửi nhé.");
    if ($("title").value.trim().length < 5) return show("err", "Tiêu đề cần ít nhất 5 ký tự để mọi người dễ hiểu câu hỏi của bạn.");
    if ($("body").value.trim().length < 10) return show("err", "Nội dung cần ít nhất 10 ký tự để chúng tôi trả lời đúng ý bạn.");
    if (!$("consent").checked) return show("err", "Bạn cần đánh dấu đồng ý về việc xử lý dữ liệu cá nhân.");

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
        show("ok", "Cảm ơn bạn! Câu hỏi đã được gửi và sẽ hiển thị sau khi quản trị viên duyệt.");
      } else {
        var code = res.data.code ? " (mã lỗi: " + res.data.code + ")" : (res.status >= 500 ? " (mã lỗi: HTTP " + res.status + ")" : "");
        show("err", (res.data.error || "Gửi chưa được. Bạn vui lòng thử lại sau nhé.") + code);
      }
    }).catch(function () {
      show("err", "Gửi chưa được. Bạn kiểm tra mạng rồi thử lại nhé.");
    }).then(function () { btn.disabled = false; btn.textContent = "Gửi câu hỏi"; });
  });
})();
