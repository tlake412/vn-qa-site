"use strict";
// Góc Việt Séc – Bé Sen (inline SVG, 3 tư thế: wave / think / happy), hiệu ứng cuộn và thanh nút di động.
// Không dùng innerHTML, không gắn style inline (tuân thủ CSP chặt), không lưu dữ liệu cá nhân.
(function (root) {
  var SVG_NS = "http://www.w3.org/2000/svg";
  var reduceMotion = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  function svgEl(tag, attrs, parent) {
    var el = document.createElementNS(SVG_NS, tag);
    Object.keys(attrs || {}).forEach(function (k) { el.setAttribute(k, String(attrs[k])); });
    if (parent) parent.appendChild(el);
    return el;
  }

  // Linh vật "Bé Sen" – búp sen hồng tròn dễ thương (3 tư thế: wave, think, happy)
  function makeSen(pose, cls) {
    var p = pose === "think" || pose === "happy" ? pose : "wave";
    var svg = svgEl("svg", {
      viewBox: "0 0 96 96",
      class: "sen-svg sen-" + p + (cls ? " " + cls : ""),
      role: "img",
      "aria-label": p === "think" ? "Bé Sen đang nhắc nhở" : (p === "happy" ? "Bé Sen vui vẻ" : "Bé Sen vẫy tay chào")
    });

    // Bóng tròn mềm dưới chân
    svgEl("ellipse", { cx: 48, cy: 86, rx: 24, ry: 5, fill: "rgba(42,39,35,.14)" }, svg);
    // Hai đài lá sen màu xanh bạc hà
    svgEl("path", { d: "M24 72 C14 68 14 55 28 58 C27 65 30 72 37 76 Z", fill: "#AEE3C6", stroke: "#2A2723", "stroke-width": 2.4, "stroke-linejoin": "round" }, svg);
    svgEl("path", { d: "M72 72 C82 68 82 55 68 58 C69 65 66 72 59 76 Z", fill: "#AEE3C6", stroke: "#2A2723", "stroke-width": 2.4, "stroke-linejoin": "round" }, svg);
    // Hai cánh sen phụ hai bên
    svgEl("path", { d: "M25 68 C15 52 21 30 38 25 C31 40 31 58 39 74 Z", fill: "#F2C0D6", stroke: "#2A2723", "stroke-width": 2.4, "stroke-linejoin": "round" }, svg);
    svgEl("path", { d: "M71 68 C81 52 75 30 58 25 C65 40 65 58 57 74 Z", fill: "#F2C0D6", stroke: "#2A2723", "stroke-width": 2.4, "stroke-linejoin": "round" }, svg);
    // Thân búp sen chính (tròn bầu ấm áp)
    svgEl("path", { d: "M48 14 C65 24 72 46 65 67 C61 77 35 77 31 67 C24 46 31 24 48 14 Z", fill: "#FCE0EC", stroke: "#2A2723", "stroke-width": 2.6, "stroke-linejoin": "round" }, svg);
    // Điểm sáng kem nhẹ trên đỉnh cánh
    svgEl("path", { d: "M48 21 C54 27 57 36 55 44 C51 39 46 39 41 44 C39 36 42 27 48 21 Z", fill: "#FFFDF8", opacity: ".7" }, svg);
    // Má hồng
    svgEl("ellipse", { cx: 34, cy: 55, rx: 4.5, ry: 2.8, fill: "#F3B1A8" }, svg);
    svgEl("ellipse", { cx: 62, cy: 55, rx: 4.5, ry: 2.8, fill: "#F3B1A8" }, svg);

    if (p === "happy") {
      // Mắt cười cong ^ ^ + nụ cười tươi + sao vàng nhỏ
      svgEl("path", { d: "M35 48 Q39 43 43 48", fill: "none", stroke: "#2A2723", "stroke-width": 2.6, "stroke-linecap": "round" }, svg);
      svgEl("path", { d: "M53 48 Q57 43 61 48", fill: "none", stroke: "#2A2723", "stroke-width": 2.6, "stroke-linecap": "round" }, svg);
      svgEl("path", { d: "M42 56 Q48 63 54 56", fill: "none", stroke: "#2A2723", "stroke-width": 2.6, "stroke-linecap": "round" }, svg);
      svgEl("path", { d: "M79 16 L81 21 L86 23 L81 25 L79 30 L77 25 L72 23 L77 21 Z", fill: "#E9B23A", stroke: "#2A2723", "stroke-width": 1.4, "stroke-linejoin": "round" }, svg);
    } else if (p === "think") {
      // Mắt suy nghĩ + bàn tay nhỏ đưa lên cằm + chấm ? nhẹ
      svgEl("circle", { cx: 39, cy: 47, r: 2.8, fill: "#2A2723" }, svg);
      svgEl("circle", { cx: 57, cy: 47, r: 2.8, fill: "#2A2723" }, svg);
      svgEl("path", { d: "M44 58 Q48 56 52 58", fill: "none", stroke: "#2A2723", "stroke-width": 2.5, "stroke-linecap": "round" }, svg);
      svgEl("circle", { cx: 55, cy: 64, r: 4.5, fill: "#AEE3C6", stroke: "#2A2723", "stroke-width": 2.2 }, svg);
      svgEl("circle", { cx: 79, cy: 24, r: 10, fill: "#F6DC84", stroke: "#2A2723", "stroke-width": 2 }, svg);
      svgEl("path", { d: "M79 19 L79 25", fill: "none", stroke: "#2A2723", "stroke-width": 2.4, "stroke-linecap": "round" }, svg);
      svgEl("circle", { cx: 79, cy: 29, r: 1.4, fill: "#2A2723" }, svg);
    } else {
      // Tư thế wave: mắt sáng có chấm trắng + miệng cười + tay lá vẫy
      svgEl("circle", { cx: 39, cy: 47, r: 3.1, fill: "#2A2723" }, svg);
      svgEl("circle", { cx: 57, cy: 47, r: 3.1, fill: "#2A2723" }, svg);
      svgEl("circle", { cx: 40.2, cy: 45.8, r: 1.1, fill: "#FFFDF8" }, svg);
      svgEl("circle", { cx: 58.2, cy: 45.8, r: 1.1, fill: "#FFFDF8" }, svg);
      svgEl("path", { d: "M42 56 Q48 62 54 56", fill: "none", stroke: "#2A2723", "stroke-width": 2.6, "stroke-linecap": "round" }, svg);
      var arm = svgEl("g", { class: "sen-arm" }, svg);
      svgEl("path", { d: "M70 50 C80 42 86 35 83 29 C79 25 72 32 68 42 Z", fill: "#AEE3C6", stroke: "#2A2723", "stroke-width": 2.4, "stroke-linejoin": "round" }, arm);
    }
    return svg;
  }

  root.GVS = { makeSen: makeSen, reduceMotion: reduceMotion };

  // Gắn Bé Sen vào các vị trí data-sen="wave|think|happy"
  function mountMascots() {
    var slots = document.querySelectorAll("[data-sen]");
    for (var i = 0; i < slots.length; i++) {
      var slot = slots[i];
      if (slot.firstChild) continue;
      slot.appendChild(makeSen(slot.getAttribute("data-sen"), slot.getAttribute("data-sen-class") || ""));
    }
  }

  // Năm bản quyền
  var yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  // Một nguồn duy nhất cho link đặt lịch hẹn (đổi 1 dòng ở đây để chuyển sang Google Calendar cho mọi trang)
  var BOOKING_URL = "https://zalo.me/420776896807";
  var bodyBooking = document.body && document.body.getAttribute("data-booking-url");
  var activeBookingUrl = bodyBooking || BOOKING_URL;
  if (document.body && !bodyBooking) document.body.setAttribute("data-booking-url", activeBookingUrl);
  var bookingLinks = document.querySelectorAll("a[data-booking-url]");
  for (var b = 0; b < bookingLinks.length; b++) {
    bookingLinks[b].setAttribute("href", activeBookingUrl);
  }

  // Hiện bảng style-guide tạm khi mở /?styleguide
  var sg = document.getElementById("styleguidePanel");
  if (sg && /(?:^|[?&])styleguide(?:=|&|$)/.test(location.search)) {
    sg.hidden = false;
  }

  mountMascots();

  // Hiệu ứng xuất hiện khi cuộn + vẽ nét squiggle & đường chấm
  var reveals = document.querySelectorAll(".reveal, .draw-on-scroll");
  if (!reduceMotion && "IntersectionObserver" in window && reveals.length) {
    document.documentElement.classList.add("has-reveal");
    var vh = window.innerHeight || 844;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        io.unobserve(entry.target);
      });
    }, { threshold: 0.02, rootMargin: "0px 0px 80px 0px" });

    for (var j = 0; j < reveals.length; j++) {
      var el = reveals[j];
      if (el.getBoundingClientRect().top < vh * 0.96) el.classList.add("is-visible");
      else io.observe(el);
    }
    window.addEventListener("hashchange", function () {
      for (var k = 0; k < reveals.length; k++) {
        reveals[k].classList.add("is-visible");
        io.unobserve(reveals[k]);
      }
    });
  }

  // Moment 1: Sticker nghiêng nhẹ theo con trỏ (chỉ bật/tắt class, không đụng style inline)
  if (!reduceMotion) {
    var stickers = document.querySelectorAll(".sticker");
    for (var s = 0; s < stickers.length; s++) {
      (function (st) {
        st.addEventListener("pointermove", function (e) {
          var r = st.getBoundingClientRect();
          var left = (e.clientX - r.left) < r.width / 2;
          st.classList.toggle("tilt-l", left);
          st.classList.toggle("tilt-r", !left);
        });
        st.addEventListener("pointerleave", function () {
          st.classList.remove("tilt-l", "tilt-r");
        });
      })(stickers[s]);
    }
  }

  // Thanh hành động cố định dưới màn hình di động: ẩn khi cuộn xuống, hiện lại khi cuộn lên
  var mobileBar = document.querySelector(".mobile-bar");
  if (mobileBar && !reduceMotion) {
    var lastY = window.scrollY || 0;
    window.addEventListener("scroll", function () {
      var y = window.scrollY || 0;
      if (y > 140 && y > lastY + 8) mobileBar.classList.add("is-hidden");
      else if (y < lastY - 6 || y < 80) mobileBar.classList.remove("is-hidden");
      lastY = y;
    }, { passive: true });
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
