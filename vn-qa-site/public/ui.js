"use strict";
// Hiệu ứng xuất hiện nhẹ khi cuộn trang (IntersectionObserver).
// Nếu tắt JavaScript hoặc bật chế độ giảm chuyển động (prefers-reduced-motion), mọi nội dung hiện ngay lập tức.
(function () {
  var yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce || !("IntersectionObserver" in window)) return;

  var nodes = document.querySelectorAll(".reveal");
  if (!nodes.length) return;

  document.documentElement.classList.add("has-reveal");
  var vh = window.innerHeight || 844;

  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-visible");
      io.unobserve(entry.target);
    });
  }, { threshold: 0.01, rootMargin: "0px 0px 80px 0px" });

  function revealAll() {
    for (var j = 0; j < nodes.length; j++) {
      nodes[j].classList.add("is-visible");
      io.unobserve(nodes[j]);
    }
  }
  window.addEventListener("hashchange", revealAll);

  for (var i = 0; i < nodes.length; i++) {
    var el = nodes[i];
    if (el.getBoundingClientRect().top < vh * 0.96) {
      el.classList.add("is-visible");
    } else {
      io.observe(el);
    }
  }
})();
