"use strict";
// Dịch vụ (visa / nhà & tài chính / thuế & VZP): form được dựng từ GET /api/lead (cùng một nguồn với máy chủ).
(function () {
  var box = document.getElementById("dichvu-form"), picker = document.getElementById("dichvu-kinds");
  if (!box || !picker) return;
  var spec = null, current = "";

  function h(tag, props) {
    var el = document.createElement(tag);
    Object.keys(props || {}).forEach(function (k) {
      if (k === "class") el.className = props[k]; else if (k === "text") el.textContent = props[k]; else el.setAttribute(k, props[k]);
    });
    for (var i = 2; i < arguments.length; i++) if (arguments[i]) el.appendChild(arguments[i]);
    return el;
  }

  function monthOptions() {
    var t = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Prague" }).split("-");
    var y = +t[0], m = +t[1], out = [];
    for (var i = 0; i <= 24; i++) {
      var mm = ((m - 1 + i) % 12) + 1, yy = y + Math.floor((m - 1 + i) / 12);
      out.push([yy + "-" + (mm < 10 ? "0" : "") + mm, "Tháng " + mm + "/" + yy]);
    }
    return out;
  }

  function render(kind) {
    current = kind;
    Array.prototype.forEach.call(picker.children, function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-kind") === kind ? "true" : "false"); });
    var k = spec[kind], inputs = {};
    var form = h("form", { class: "form-card", novalidate: "" });
    form.appendChild(h("p", { class: "warn", role: "note", text: "⚠️ Không ghi số hộ chiếu, số thẻ cư trú, rodné číslo. Chúng tôi không hỏi tên." }));
    k.fields.forEach(function (f, i) {
      var id = "lf_" + f.key;
      form.appendChild(h("label", { for: id, text: f.label }));
      var el;
      if (f.type === "text") el = h("input", { type: "text", id: id, maxlength: "60", autocomplete: "off", placeholder: f.placeholder || "" });
      else {
        el = h("select", { id: id });
        el.appendChild(h("option", { value: "", text: "– Chọn –" }));
        (f.type === "month" ? monthOptions() : f.options).forEach(function (o) { el.appendChild(h("option", { value: o[0], text: o[1] })); });
      }
      inputs[f.key] = el; form.appendChild(el);
    });
    form.appendChild(h("label", { for: "lf_contact", text: "Zalo hoặc số điện thoại của anh/chị" }));
    var contact = h("input", { type: "text", id: "lf_contact", maxlength: "100", autocomplete: "off", placeholder: "Số điện thoại hoặc tên Zalo" });
    form.appendChild(contact);
    form.appendChild(h("div", { class: "hint", text: "🔒 Chỉ quản trị viên thấy, không bao giờ hiển thị trên website." }));
    var hp = h("input", { type: "text", tabindex: "-1", autocomplete: "off" });
    form.appendChild(h("div", { class: "hp", "aria-hidden": "true" }, h("label", { text: "Đừng điền ô này " }, hp)));
    var consent = h("input", { type: "checkbox", id: "lf_consent" });
    form.appendChild(h("div", { class: "consent" }, consent,
      h("label", { for: "lf_consent" },
        h("span", { text: "Tôi đồng ý cho Góc Việt Séc lưu các lựa chọn trên và Zalo/số điện thoại của tôi để liên hệ tư vấn, trong 12 tháng, theo GDPR. Xem " }),
        h("a", { href: "/privacy.html", target: "_blank", rel: "noopener", text: "Chính sách quyền riêng tư" }), h("span", { text: "." }))));
    form.appendChild(h("p", { class: "legal", text: "Luật, phí và hạn nộp vui lòng kiểm tra lại với văn phòng." }));
    var btn = h("button", { class: "btn btn-red", type: "submit", text: "Gửi yêu cầu" });
    form.appendChild(h("div", { class: "submit-row" }, btn));
    var msg = h("div", { class: "msg", role: "status", "aria-live": "polite" });
    form.appendChild(msg);
    function say(c, t) { msg.className = "msg " + c; msg.textContent = t; }

    form.addEventListener("submit", function (e) {
      e.preventDefault(); msg.className = "msg"; msg.textContent = "";
      var body = { kind: kind, contact: contact.value, consent: consent.checked, website: hp.value };
      for (var i = 0; i < k.fields.length; i++) {
        var f = k.fields[i]; body[f.key] = inputs[f.key].value;
        if (!body[f.key].trim()) return say("err", "Vui lòng chọn/nhập: " + f.label + ".");
      }
      if (contact.value.trim().length < 3) return say("err", "Vui lòng nhập Zalo hoặc số điện thoại.");
      if (!consent.checked) return say("err", "Anh/chị cần đánh dấu đồng ý về việc xử lý dữ liệu cá nhân.");
      btn.disabled = true; btn.textContent = "Đang gửi…";
      fetch("/api/lead", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(body) })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, d: d }; }); })
        .then(function (res) {
          if (res.ok) { form.reset(); say("ok", "Cảm ơn anh/chị! Chúng tôi đã nhận yêu cầu và sẽ liên hệ qua Zalo hoặc điện thoại."); }
          else say("err", res.d.error || "Gửi chưa được. Vui lòng thử lại.");
        })
        .catch(function () { say("err", "Gửi chưa được. Vui lòng kiểm tra mạng và thử lại."); })
        .then(function () { btn.disabled = false; btn.textContent = "Gửi yêu cầu"; });
    });
    box.textContent = ""; box.appendChild(form);
  }

  function fromHash() {
    var m = /^#dich-vu-(\w+)$/.exec(location.hash);
    if (m && spec && Object.prototype.hasOwnProperty.call(spec, m[1]) && m[1] !== current) {
      render(m[1]);
      document.getElementById("dich-vu").scrollIntoView();
    }
  }

  fetch("/api/lead", { headers: { Accept: "application/json" } })
    .then(function (r) { if (!r.ok) throw new Error(); return r.json(); })
    .then(function (d) {
      spec = d.kinds;
      Object.keys(spec).forEach(function (kind) {
        var b = h("button", { type: "button", class: "service-btn", "data-kind": kind, "aria-pressed": "false", text: spec[kind].title });
        b.addEventListener("click", function () { render(kind); });
        picker.appendChild(b);
      });
      fromHash();
    })
    .catch(function () { box.appendChild(h("p", { class: "status-line", text: "Không tải được biểu mẫu. Vui lòng thử lại sau." })); });
  window.addEventListener("hashchange", fromHash);
})();
