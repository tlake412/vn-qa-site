"use strict";
// Tính ngày nộp gia hạn thẻ cư trú (chạy hoàn toàn trên trình duyệt, không lưu hay gửi dữ liệu).
// Dùng UTC Date để tính chính xác cuối tháng và năm nhuận (120 ngày trước ngày hết hạn).
(function (root) {
  var DAYS_BEFORE = 120;
  var MS_PER_DAY = 86400000;

  function pad2(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function parseCzechDate(raw) {
    var m = /^\s*(\d{1,2})\.(\d{1,2})\.(\d{4})\s*$/.exec(String(raw || ""));
    if (!m) return null;
    var day = Number(m[1]), month = Number(m[2]), year = Number(m[3]);
    if (year < 1900 || year > 2200 || month < 1 || month > 12 || day < 1 || day > 31) return null;
    var d = new Date(Date.UTC(year, month - 1, day));
    if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) return null;
    return d;
  }

  function formatCzechDate(utcDate) {
    return pad2(utcDate.getUTCDate()) + "." + pad2(utcDate.getUTCMonth() + 1) + "." + utcDate.getUTCFullYear();
  }

  function subtractDays(utcDate, days) {
    var d = new Date(utcDate.getTime());
    d.setUTCDate(d.getUTCDate() - days);
    return d;
  }

  function pragueTodayUtc() {
    var iso = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Prague" });
    var p = iso.split("-");
    return new Date(Date.UTC(Number(p[0]), Number(p[1]) - 1, Number(p[2])));
  }

  function calculateRenewal(expiryInput, todayUtcOverride) {
    var expiry = parseCzechDate(expiryInput);
    if (!expiry) {
      return { error: "Vui lòng nhập ngày hết hạn đúng định dạng dd.mm.yyyy (ví dụ: 19.12.2026)." };
    }
    var today = todayUtcOverride || pragueTodayUtc();
    var earliest = subtractDays(expiry, DAYS_BEFORE);
    var daysLeft = Math.round((expiry.getTime() - today.getTime()) / MS_PER_DAY);
    var daysUntilOpen = Math.round((earliest.getTime() - today.getTime()) / MS_PER_DAY);
    var earliestStr = formatCzechDate(earliest);
    var latestStr = formatCzechDate(expiry);

    var status, color, statusText, countdownText;
    if (daysLeft < 0) {
      status = "expired";
      color = "red";
      statusText = "Đã quá hạn – liên hệ ngay";
      countdownText = "Hôm nay đã quá hạn chót " + Math.abs(daysLeft) + " ngày";
    } else if (daysUntilOpen > 0) {
      status = "early";
      color = "orange";
      statusText = "Chưa mở đợt nộp – mở từ ngày " + earliestStr + " (còn " + daysUntilOpen + " ngày nữa)";
      countdownText = "Hôm nay còn " + daysLeft + " ngày đến hạn chót";
    } else {
      status = "open";
      color = "green";
      statusText = "Đang trong thời gian nộp hồ sơ gia hạn";
      countdownText = "Hôm nay còn " + daysLeft + " ngày đến hạn chót";
    }

    return {
      earliest: earliestStr,
      latest: latestStr,
      daysLeft: daysLeft,
      daysUntilOpen: daysUntilOpen,
      status: status,
      color: color,
      statusText: statusText,
      countdownText: countdownText
    };
  }

  var api = {
    DAYS_BEFORE: DAYS_BEFORE,
    parseCzechDate: parseCzechDate,
    formatCzechDate: formatCzechDate,
    subtractDays: subtractDays,
    pragueTodayUtc: pragueTodayUtc,
    calculateRenewal: calculateRenewal
  };

  if (typeof module === "object" && module.exports) module.exports = api;
  root.RenewalCalc = api;
})(typeof globalThis !== "undefined" ? globalThis : window);
