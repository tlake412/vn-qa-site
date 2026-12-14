"use strict";
// Giao diện trang Tính ngày gia hạn thẻ cư trú (Moment 4: Hành trình SVG + Bé Sen + Đếm số).
// Logic tính ngày giữ nguyên ở renewal-calc.js. Không lưu hay gửi bất kỳ dữ liệu cá nhân nào.
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var form = $("renewalForm");
  var input = $("expiry");
  var errBox = $("calcErr");
  var resBox = $("calcResult");
  var senSlot = $("calcSen");
  var statusEl = $("calcStatus");
  var statusIconEl = $("calcStatusIcon");
  var statusTextEl = $("calcStatusText");
  var heroNumEl = $("calcHeroNum");
  var heroSubEl = $("calcHeroSub");
  var earliestEl = $("calcEarliest");
  var latestEl = $("calcLatest");
  var countdownEl = $("calcCountdown");

  // Các phần tử SVG hành trình
  var jWinLine = $("jWinLine");
  var jOpenDot = $("jOpenDot");
  var jExpDot = $("jExpDot");
  var jTodayDot = $("jTodayDot");
  var jTodayLbl = $("jTodayLbl");
  var jOpenLbl = $("jOpenLbl");
  var jOpenDate = $("jOpenDate");
  var jExpLbl = $("jExpLbl");
  var jExpDate = $("jExpDate");

  if (!form || !window.RenewalCalc) return;

  var ICONS = { open: "✓", early: "⏳", expired: "⚠️" };
  var animFrame = 0;

  function setAttrs(el, attrs) {
    if (!el) return;
    Object.keys(attrs).forEach(function (k) { el.setAttribute(k, String(attrs[k])); });
  }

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

  function updateMascot(r) {
    if (!senSlot || !window.GVS || !window.GVS.makeSen) return;
    senSlot.textContent = "";
    // Bé Sen vui khi còn thoải mái thời gian; tư thế nhắc nhở khi sát hạn hoặc quá hạn
    var pose = (r.status === "expired" || (r.status === "open" && r.daysLeft <= 14)) ? "think" : "happy";
    senSlot.appendChild(window.GVS.makeSen(pose, "sen-sm"));
  }

  function updateJourney(r) {
    if (!jWinLine) return;
    var leftX = 28, rightX = 292, span = rightX - leftX;
    var windowDays = window.RenewalCalc.DAYS_BEFORE || 120;
    jWinLine.setAttribute("class", "journey-win journey-win-" + r.status);
    jOpenDate.textContent = r.earliest;
    jExpDate.textContent = r.latest;

    if (r.status === "open") {
      var frac = Math.max(0, Math.min(1, (windowDays - r.daysLeft) / windowDays));
      var todayX = Math.round(leftX + frac * span);
      var lblX = Math.max(48, Math.min(272, todayX));
      setAttrs(jWinLine, { x1: leftX, x2: rightX });
      setAttrs(jOpenDot, { cx: leftX });
      setAttrs(jExpDot, { cx: rightX });
      setAttrs(jTodayDot, { cx: todayX });
      setAttrs(jTodayLbl, { x: lblX, "text-anchor": "middle" });
      setAttrs(jOpenLbl, { x: leftX, "text-anchor": "start" });
      setAttrs(jOpenDate, { x: leftX, "text-anchor": "start" });
      setAttrs(jExpLbl, { x: rightX, "text-anchor": "end" });
      setAttrs(jExpDate, { x: rightX, "text-anchor": "end" });
    } else if (r.status === "early") {
      var ratio = r.daysLeft > 0 ? (r.daysUntilOpen / r.daysLeft) : 0.5;
      var openX = Math.round(Math.max(105, Math.min(190, leftX + ratio * span)));
      setAttrs(jWinLine, { x1: openX, x2: rightX });
      setAttrs(jTodayDot, { cx: leftX });
      setAttrs(jOpenDot, { cx: openX });
      setAttrs(jExpDot, { cx: rightX });
      setAttrs(jTodayLbl, { x: leftX, "text-anchor": "start" });
      setAttrs(jOpenLbl, { x: openX, "text-anchor": "middle" });
      setAttrs(jOpenDate, { x: openX, "text-anchor": "middle" });
      setAttrs(jExpLbl, { x: rightX, "text-anchor": "end" });
      setAttrs(jExpDate, { x: rightX, "text-anchor": "end" });
    } else {
      // Đã quá hạn: Mở đợt (trái) → Hạn chót (giữa-phải) → Hôm nay (phải)
      var expX = 195;
      setAttrs(jWinLine, { x1: leftX, x2: expX });
      setAttrs(jOpenDot, { cx: leftX });
      setAttrs(jExpDot, { cx: expX });
      setAttrs(jTodayDot, { cx: rightX });
      setAttrs(jTodayLbl, { x: rightX, "text-anchor": "end" });
      setAttrs(jOpenLbl, { x: leftX, "text-anchor": "start" });
      setAttrs(jOpenDate, { x: leftX, "text-anchor": "start" });
      setAttrs(jExpLbl, { x: expX, "text-anchor": "middle" });
      setAttrs(jExpDate, { x: expX, "text-anchor": "middle" });
    }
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
      heroSubEl.textContent = "Anh/chị nên liên hệ văn phòng OAMP hoặc Ateka sớm nhé";
    } else if (r.daysLeft === 0) {
      animateNumber(0, "Còn ", " ngày");
      heroSubEl.textContent = "Hạn chót nộp hồ sơ là hôm nay";
    } else {
      animateNumber(r.daysLeft, "Còn ", " ngày");
      heroSubEl.textContent = r.status === "open"
        ? "Anh/chị có thể nộp hồ sơ ngay trong khoảng thời gian này"
        : "Đợt nộp mở từ ngày " + r.earliest;
    }

    updateMascot(r);
    updateJourney(r);

    resBox.classList.remove("is-popping");
    resBox.hidden = false;
    void resBox.offsetWidth;
    resBox.classList.add("is-popping");
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (resBox.scrollIntoView) resBox.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "nearest" });
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    render();
  });
})();
