"use strict";
// Giao diện trang Tính ngày gia hạn thẻ cư trú.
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

  var ICONS = { open: "✓", early: "⏳", expired: "⚠️" };
  var animFrame = 0;

  function animateNumber(target, prefix, suffix) {
    if (animFrame) cancelAnimationFrame(animFrame);
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || target <= 0) {
      heroNumEl.textContent = prefix + target + suffix;
      return;
    }
    var start = null;
    var dur = 600;
    function step(ts) {
      if (start === null) start = ts;
      var p = Math.min((ts - start) / dur, 1);
      var eased = 1 - Math.pow(1 - p, 3);
      var cur = Math.round(eased * target);
      heroNumEl.textContent = prefix + cur + suffix;
      if (p < 1) animFrame = requestAnimationFrame(step);
      else animFrame = 0;
    }
    heroNumEl.textContent = prefix + "0" + suffix;
    animFrame = requestAnimationFrame(step);
  }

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
      animateNumber(Math.abs(r.daysLeft), "Quá hạn ", " ngày");
      heroSubEl.textContent = "Bạn nên liên hệ văn phòng OAMP hoặc Ateka sớm nhé";
    } else if (r.daysLeft === 0) {
      animateNumber(0, "Còn ", " ngày");
      heroSubEl.textContent = "Hạn chót nộp hồ sơ là hôm nay";
    } else {
      animateNumber(r.daysLeft, "Còn ", " ngày");
      heroSubEl.textContent = r.status === "open"
        ? "Bạn có thể nộp hồ sơ ngay trong khoảng thời gian này"
        : "Đợt nộp mở từ ngày " + r.earliest;
    }

    resBox.classList.remove("is-popping");
    resBox.hidden = false;
    void resBox.offsetWidth; // khởi động lại hiệu ứng pop-in mỗi lần bấm tính
    resBox.classList.add("is-popping");
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    render();
  });
})();
