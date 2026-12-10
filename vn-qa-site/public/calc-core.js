"use strict";
// Công thức tính (thuần túy, không phụ thuộc gì). Dùng chung cho trình duyệt và test.
// MỌI tham số trong CONFIG chỉ là SỐ MINH HOẠ [CẦN XÁC MINH]: sửa theo số chính thức hiện hành trước khi dùng.
var Calc = (function () {
  var CONFIG = {
    mortgage: { rate: 5, years: 30, maxLtv: 80, maxDsti: 45, maxDti: 8 },            // [CẦN XÁC MINH] giới hạn của ngân hàng / ČNB
    // [CẦN XÁC MINH] Thẻ cư trú: được nộp hồ sơ gia hạn sớm nhất bao nhiêu ngày trước khi hết hạn? (120 là số CHƯA kiểm chứng)
    renewal: { daysBefore: 120 },
    osvc: { flatMonthly: 8000, flatIncomeLimit: 2000000, taxRate: 15, taxCredit: 30840, // [CẦN XÁC MINH] tất cả
            socialRate: 29.2, healthRate: 13.5, assessShare: 50, socialMinMonthly: 3000, healthMinMonthly: 2500 }
  };
  function num(v, lo, hi) { v = Number(v); if (!isFinite(v)) return NaN; return Math.min(Math.max(v, lo), hi); }
  function monthlyPayment(loan, ratePct, years) {
    var n = Math.round(years * 12), r = ratePct / 100 / 12;
    if (n <= 0) return NaN;
    return r === 0 ? loan / n : loan * r / (1 - Math.pow(1 + r, -n));
  }
  // price, down (vốn tự có), income (thu nhập ròng / tháng), debts (nợ trả / tháng đang có)
  function mortgage(i, cfg) {
    cfg = cfg || CONFIG.mortgage;
    var price = num(i.price, 0, 1e9), down = num(i.down, 0, 1e9), income = num(i.income, 0, 1e7), debts = num(i.debts || 0, 0, 1e7);
    var rate = num(i.rate, 0, 30), years = num(i.years, 1, 40);
    if ([price, down, income, debts, rate, years].some(isNaN) || price <= 0) return { error: "Vui lòng nhập số hợp lệ (giá nhà > 0)." };
    var loan = Math.max(0, price - down), pay = monthlyPayment(loan, rate, years), total = pay * Math.round(years * 12);
    var ltv = loan / price * 100, dsti = income > 0 ? (pay + debts) / income * 100 : null, dti = income > 0 ? loan / (income * 12) : null;
    var warnings = [];
    if (ltv > cfg.maxLtv) warnings.push("LTV " + ltv.toFixed(0) + "% cao hơn mức tham chiếu " + cfg.maxLtv + "% [CẦN XÁC MINH].");
    if (dsti === null) warnings.push("Chưa nhập thu nhập nên chưa kiểm tra được tỷ lệ trả nợ.");
    else {
      if (dsti > cfg.maxDsti) warnings.push("Trả nợ/thu nhập " + dsti.toFixed(0) + "% cao hơn mức tham chiếu " + cfg.maxDsti + "% [CẦN XÁC MINH].");
      if (dti > cfg.maxDti) warnings.push("Khoản vay gấp " + dti.toFixed(1) + " lần thu nhập năm, cao hơn mức tham chiếu " + cfg.maxDti + " [CẦN XÁC MINH].");
    }
    return { loan: loan, payment: pay, totalPaid: total, totalInterest: total - loan, ltv: ltv, dsti: dsti, dti: dti, warnings: warnings, ok: warnings.length === 0 };
  }
  // income: doanh thu cả năm; expensePct: 80/60/40/30; actual: chi phí thực tế cả năm
  function osvc(i, cfg) {
    cfg = cfg || CONFIG.osvc;
    var income = num(i.income, 0, 1e9), pct = num(i.expensePct, 0, 100), actual = num(i.actual || 0, 0, 1e9);
    if ([income, pct, actual].some(isNaN)) return { error: "Vui lòng nhập số hợp lệ." };
    function regular(expenses) {
      var profit = Math.max(0, income - expenses);
      var tax = Math.max(0, profit * cfg.taxRate / 100 - cfg.taxCredit);
      var base = profit * cfg.assessShare / 100;
      var social = Math.max(base * cfg.socialRate / 100, cfg.socialMinMonthly * 12);
      var health = Math.max(base * cfg.healthRate / 100, cfg.healthMinMonthly * 12);
      return { profit: profit, tax: tax, social: social, health: health, total: tax + social + health };
    }
    var flat = income <= cfg.flatIncomeLimit ? { total: cfg.flatMonthly * 12, eligible: true } : { total: null, eligible: false };
    var pctOpt = regular(income * pct / 100), actOpt = regular(actual);
    var cands = [["60/40 (chi phí khoán " + pct + "%)", pctOpt.total], ["Chi phí thực tế", actOpt.total]];
    if (flat.eligible) cands.push(["Paušální daň", flat.total]);
    cands.sort(function (a, b) { return a[1] - b[1]; });
    return { flat: flat, pct: pctOpt, actual: actOpt, cheapest: cands[0][0], ranking: cands };
  }
  // Cửa sổ nộp gia hạn: từ (hết hạn − daysBefore ngày) đến ngày cuối còn hiệu lực (chính ngày hết hạn). Ngày dạng "YYYY-MM-DD".
  // Tính theo UTC để không lệch múi giờ. today (tuỳ chọn) dùng cho test.
  function parseDay(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ""));
    if (!m) return null;
    var t = Date.UTC(+m[1], +m[2] - 1, +m[3]), d = new Date(t);
    return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? t : null;
  }
  function dayStr(t) { return new Date(t).toISOString().slice(0, 10); }
  function renewalWindow(expiry, today, cfg) {
    cfg = cfg || CONFIG.renewal;
    var e = parseDay(expiry), n = parseDay(today);
    if (e === null) return { error: "Vui lòng chọn một ngày hợp lệ." };
    if (e < Date.UTC(2000, 0, 1) || e > Date.UTC(2100, 0, 1)) return { error: "Ngày này có vẻ không đúng. Vui lòng kiểm tra lại." };
    var DAY = 86400000, start = e - cfg.daysBefore * DAY;
    var out = { start: dayStr(start), end: dayStr(e), daysBefore: cfg.daysBefore, state: "unknown" };
    if (n !== null) {
      if (n > e) { out.state = "expired"; out.daysAfter = Math.round((n - e) / DAY); }
      else if (n >= start) { out.state = "open"; out.daysLeft = Math.round((e - n) / DAY); }
      else { out.state = "early"; out.daysUntilOpen = Math.round((start - n) / DAY); }
    }
    return out;
  }
  return { CONFIG: CONFIG, renewalWindow: renewalWindow, monthlyPayment: monthlyPayment, mortgage: mortgage, osvc: osvc };
})();
if (typeof module !== "undefined") module.exports = Calc;
