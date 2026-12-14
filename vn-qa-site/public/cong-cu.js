"use strict";
// /cong-cu: giao diện cho Calc (calc-core.js). Số liệu nằm trong địa chỉ (?c=hypo&price=...) để chia sẻ.
(function () {
  var C = window.Calc;
  var DEF = C.CONFIG;
  var TOOLS = {
    hypo: { fields: [
      ["price", "Giá nhà (Kč)", 5000000], ["down", "Vốn tự có (Kč)", 1000000], ["income", "Thu nhập ròng của gia đình mỗi tháng (Kč)", 70000],
      ["debts", "Khoản nợ đang trả mỗi tháng (Kč)", 0], ["rate", "Lãi suất năm (%) [CẦN XÁC MINH]", DEF.mortgage.rate], ["years", "Số năm vay", DEF.mortgage.years]],
      adv: [["maxLtv", "LTV tối đa (%) [CẦN XÁC MINH]", DEF.mortgage.maxLtv], ["maxDsti", "Trả nợ/thu nhập tối đa (%) [CẦN XÁC MINH]", DEF.mortgage.maxDsti], ["maxDti", "Vay/thu nhập năm tối đa (lần) [CẦN XÁC MINH]", DEF.mortgage.maxDti]] },
    osvc: { fields: [
      ["income", "Doanh thu cả năm (Kč)", 900000], ["expensePct", "Tỷ lệ chi phí khoán (%): 80, 60, 40 hoặc 30", 60], ["actual", "Chi phí thực tế cả năm (Kč), nếu có", 0]],
      adv: [["flatMonthly", "Paušální daň mỗi tháng (Kč) [CẦN XÁC MINH]", DEF.osvc.flatMonthly], ["flatIncomeLimit", "Giới hạn doanh thu để dùng paušální daň (Kč) [CẦN XÁC MINH]", DEF.osvc.flatIncomeLimit],
        ["taxRate", "Thuế thu nhập (%) [CẦN XÁC MINH]", DEF.osvc.taxRate], ["taxCredit", "Giảm trừ cá nhân / năm (Kč) [CẦN XÁC MINH]", DEF.osvc.taxCredit],
        ["socialRate", "Bảo hiểm xã hội (%) [CẦN XÁC MINH]", DEF.osvc.socialRate], ["healthRate", "Bảo hiểm y tế (%) [CẦN XÁC MINH]", DEF.osvc.healthRate],
        ["assessShare", "Phần lợi nhuận tính bảo hiểm (%) [CẦN XÁC MINH]", DEF.osvc.assessShare],
        ["socialMinMonthly", "BHXH tối thiểu / tháng (Kč) [CẦN XÁC MINH]", DEF.osvc.socialMinMonthly], ["healthMinMonthly", "BHYT tối thiểu / tháng (Kč) [CẦN XÁC MINH]", DEF.osvc.healthMinMonthly]] }
  };
  var cur = "hypo", box = document.getElementById("calc"), tabs = document.getElementById("calcTabs");
  var fmt = function (n) {
    var rounded = Math.round(Number(n));
    if (!isFinite(rounded)) return "";
    var sign = rounded < 0 ? "-" : "";
    var digits = String(Math.abs(rounded));
    var grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, "\u00A0");
    return sign + grouped + "\u00A0Kč";
  };

  function el(tag, props, kids) {
    var e = document.createElement(tag);
    if (props) Object.keys(props).forEach(function (k) { if (k === "text") e.textContent = props[k]; else e.setAttribute(k, props[k]); });
    (kids || []).forEach(function (c) { if (c) e.appendChild(c); });
    return e;
  }
  function field(f, vals) {
    var v = vals && Object.prototype.hasOwnProperty.call(vals, f[0]) ? vals[f[0]] : f[2];
    return el("label", { class: "calc-field" }, [el("span", { text: f[1] }), el("input", { type: "number", inputmode: "decimal", step: "any", min: "0", name: f[0], value: String(v) })]);
  }
  function read() {
    var o = {};
    Array.prototype.forEach.call(box.querySelectorAll("input[name]"), function (i) { o[i.name] = i.value; });
    return o;
  }
  function row(k, v, cls) { return el("p", { class: cls || "" }, [el("span", { text: k + ": " }), el("strong", { text: v })]); }

  function result(vals) {
    var out = el("div", { class: "card calc-out", id: "out", "aria-live": "polite" });
    if (cur === "hypo") {
      var r = C.mortgage(vals, { maxLtv: +vals.maxLtv, maxDsti: +vals.maxDsti, maxDti: +vals.maxDti });
      if (r.error) { out.appendChild(el("p", { text: r.error })); return out; }
      out.appendChild(row("Số tiền vay", fmt(r.loan)));
      out.appendChild(row("Trả mỗi tháng", fmt(r.payment)));
      out.appendChild(row("Tổng tiền lãi", fmt(r.totalInterest)));
      out.appendChild(row("Tổng phải trả", fmt(r.totalPaid)));
      out.appendChild(row("LTV", r.ltv.toFixed(0) + "%"));
      if (r.dsti !== null) out.appendChild(row("Trả nợ / thu nhập", r.dsti.toFixed(0) + "%"));
      if (r.warnings.length) r.warnings.forEach(function (w) { out.appendChild(el("p", { class: "warn", text: "⚠️ " + w })); });
      else out.appendChild(el("p", { class: "okline", text: "✅ Nằm trong các mức tham chiếu đã nhập (vẫn cần ngân hàng xác nhận)." }));
    } else {
      var cfg = {}; Object.keys(DEF.osvc).forEach(function (k) { cfg[k] = +vals[k]; });
      var o = C.osvc(vals, cfg);
      if (o.error) { out.appendChild(el("p", { text: o.error })); return out; }
      out.appendChild(row("Paušální daň (cả năm)", o.flat.eligible ? fmt(o.flat.total) : "Không đủ điều kiện (doanh thu vượt giới hạn)"));
      out.appendChild(row("Chi phí khoán " + vals.expensePct + "%: thuế + BHXH + BHYT", fmt(o.pct.total)));
      out.appendChild(row("Chi phí thực tế: thuế + BHXH + BHYT", fmt(o.actual.total)));
      out.appendChild(el("p", { class: "okline", text: "Rẻ nhất theo số đã nhập: " + o.cheapest }));
      out.appendChild(el("p", { class: "small", text: "Chưa tính điều kiện riêng của từng chế độ, các khoản giảm trừ khác và hạn nộp. Hỏi văn phòng thuế trước khi chọn." }));
    }
    return out;
  }
  function render(vals) {
    var t = TOOLS[cur];
    box.textContent = "";
    var form = el("form", { class: "calc-form", novalidate: "" }, t.fields.map(function (f) { return field(f, vals); }));
    var adv = el("details", null, [el("summary", { text: "Tham số có thể chỉnh [CẦN XÁC MINH]" })].concat(t.adv.map(function (f) { return field(f, vals); })));
    form.appendChild(adv);
    form.addEventListener("submit", function (e) { e.preventDefault(); });
    form.addEventListener("input", function () { var old = document.getElementById("out"); old.parentNode.replaceChild(result(read()), old); });
    box.appendChild(form); box.appendChild(result(read()));
    Array.prototype.forEach.call(tabs.children, function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-c") === cur ? "true" : "false"); });
  }
  function link() {
    var p = new URLSearchParams(read()); p.set("c", cur);
    return location.origin + location.pathname + "?" + p.toString();
  }

  Array.prototype.forEach.call(tabs.children, function (b) { b.addEventListener("click", function () { cur = b.getAttribute("data-c"); render(); }); });
  var q = new URLSearchParams(location.search), vals = {};
  if (Object.prototype.hasOwnProperty.call(TOOLS, q.get("c"))) cur = q.get("c");
  TOOLS[cur].fields.concat(TOOLS[cur].adv).forEach(function (f) { var v = q.get(f[0]); if (v !== null && isFinite(Number(v)) && v !== "") vals[f[0]] = v; });
  render(vals);

  var msg = document.getElementById("shareMsg");
  document.getElementById("copyLink").addEventListener("click", function () {
    var u = link();
    (navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(u) : Promise.reject()).then(
      function () { msg.textContent = "Đã sao chép link. Hãy dán vào Zalo hoặc Facebook."; },
      function () { msg.textContent = "Không sao chép được. Hãy sao chép link trên thanh địa chỉ sau khi nhấn vào ô số."; history.replaceState(null, "", u); });
  });
  var ns = document.getElementById("nativeShare");
  if (typeof navigator.share === "function") { ns.hidden = false; ns.addEventListener("click", function () { navigator.share({ title: document.title, url: link() }).catch(function () {}); }); }
})();
