"use strict";
// Giao diện trang Tính ngày gia hạn thẻ cư trú. Không gửi hay lưu bất kỳ dữ liệu cá nhân nào.
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var yearEl = $("year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  var form = $("renewalForm");
  var input = $("expiry");
  var errBox = $("calcErr");
  var resBox = $("calcResult");
  var statusEl = $("calcStatus");
  var earliestEl = $("calcEarliest");
  var latestEl = $("calcLatest");
  var countdownEl = $("calcCountdown");

  if (!form || !window.RenewalCalc) return;

  function render() {
    errBox.className = "msg";
    errBox.textContent = "";
    var r = window.RenewalCalc.calculateRenewal(input.value);
    if (r.error) {
      resBox.hidden = true;
      errBox.className = "msg err";
      errBox.textContent = r.error;
      return;
    }
    statusEl.className = "calc-status status-" + r.status;
    statusEl.textContent = r.statusText;
    earliestEl.textContent = r.earliest;
    latestEl.textContent = r.latest;
    countdownEl.textContent = r.countdownText;
    resBox.hidden = false;
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    render();
  });
})();
