"use strict";
// Giao diện trang Giấy tờ cần chuẩn bị. Không lưu dấu tick hay gửi dữ liệu đi đâu.
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var yearEl = $("year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  var lists = window.CHECKLISTS || [];
  var soon = $("checklistSoon");
  var tabs = $("serviceTabs");
  var panel = $("checklistPanel");
  var hasItems = lists.some(function (x) { return x.items && x.items.length; });
  if (!tabs || !hasItems) return;
  if (soon) soon.hidden = true;
  tabs.hidden = false;
  var titleEl = $("ckTitle");
  var noteEl = $("ckNote");
  var progressEl = $("ckProgress");
  var listEl = $("ckList");
  var printBtn = $("printBtn");
  var resetBtn = $("resetBtn");

  var activeId = (lists.filter(function (x) { return x.items && x.items.length; })[0] || lists[0]).id;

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

  function updateProgress() {
    var boxes = listEl.querySelectorAll('input[type="checkbox"]');
    var checked = 0;
    for (var i = 0; i < boxes.length; i++) if (boxes[i].checked) checked++;
    progressEl.textContent = "Đã đánh dấu: " + checked + " / " + boxes.length + " mục (không lưu trên mạng)";
  }

  function renderActive() {
    var cur = lists.filter(function (x) { return x.id === activeId; })[0] || lists[0];
    Array.prototype.forEach.call(tabs.children, function (b) {
      b.setAttribute("aria-pressed", b.getAttribute("data-id") === cur.id ? "true" : "false");
    });
    titleEl.textContent = cur.title;
    noteEl.textContent = cur.note || "";
    listEl.textContent = "";
    cur.items.forEach(function (text, idx) {
      var cbId = "ck-" + cur.id + "-" + idx;
      var cb = h("input", { type: "checkbox", id: cbId });
      cb.addEventListener("change", updateProgress);
      var lbl = h("label", { for: cbId }, cb, h("span", { text: text }));
      listEl.appendChild(h("li", { class: "ck-item" }, lbl));
    });
    panel.hidden = false;
    updateProgress();
  }

  lists.forEach(function (svc) {
    var b = h("button", { type: "button", class: "chip", "data-id": svc.id, "aria-pressed": svc.id === activeId ? "true" : "false", text: svc.title });
    b.addEventListener("click", function () {
      activeId = svc.id;
      renderActive();
    });
    tabs.appendChild(b);
  });

  if (printBtn) printBtn.addEventListener("click", function () { window.print(); });
  if (resetBtn) resetBtn.addEventListener("click", function () {
    var boxes = listEl.querySelectorAll('input[type="checkbox"]');
    for (var i = 0; i < boxes.length; i++) boxes[i].checked = false;
    updateProgress();
  });

  renderActive();
})();
