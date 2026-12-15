"use strict";
// Giao diện trang Tính ngày gia hạn thẻ cư trú – rõ ràng, dễ đọc.
// Logic tính ngày giữ nguyên ở renewal-calc.js. Không lưu hay gửi bất kỳ dữ liệu cá nhân nào.
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var form = $("renewalForm");
  var input = $("expiry");
  var errBox = $("calcErr");
  var resBox = $("calcResult");
  var statusEl = $("calcStatus");
  var statusIconEl = $("calcStatusIcon");
  var statusTextEl = $("calcStatusText");
  var heroNumEl = $("calcHeroNum");
  var heroSubEl = $("calcHeroSub");
  var earliestEl = $("calcEarliest");
  var latestEl = $("calcLatest");
  var countdownEl = $("calcCountdown");

  if (!form || !window.RenewalCalc) return;

  var ICONS = { open: "✓", early: "○", expired: "!" };

  function render() {
    errBox.className = "msg";
    errBox.textContent = "";
    var r = window.RenewalCalc.calculateRenewal(input.value);
    if (r.error) {
      resBox.hidden = true;
      errBox.className = "msg err";
      errBox.textContent = r.error;
      input.focus();
      return;
    }

    statusEl.className = "calc-status status-" + r.status;
    statusIconEl.textContent = ICONS[r.status] || "";
    statusTextEl.textContent = r.statusText;
    earliestEl.textContent = r.earliest;
    latestEl.textContent = r.latest;
    countdownEl.textContent = r.countdownText;

    if (r.daysLeft < 0) {
      heroNumEl.textContent = "Quá hạn " + Math.abs(r.daysLeft) + " ngày";
      heroSubEl.textContent = "Anh/chị nên liên hệ văn phòng OAMP hoặc Ateka sớm.";
    } else if (r.daysLeft === 0) {
      heroNumEl.textContent = "Hạn chót là hôm nay";
      heroSubEl.textContent = "Anh/chị cần kiểm tra và nộp hồ sơ ngay trong hôm nay.";
    } else {
      heroNumEl.textContent = "Còn " + r.daysLeft + " ngày";
      heroSubEl.textContent = r.status === "open"
        ? "Anh/chị có thể nộp hồ sơ gia hạn ngay trong khoảng thời gian này."
        : "Đợt nộp hồ sơ mở từ ngày " + r.earliest + ".";
    }

    resBox.hidden = false;
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (resBox.scrollIntoView) resBox.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "nearest" });
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    render();
  });
})();
