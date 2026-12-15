"use strict";
// Góc Việt Séc – tiện ích giao diện nhẹ, không thu thập dữ liệu cá nhân.
(function () {
  var yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();
})();
