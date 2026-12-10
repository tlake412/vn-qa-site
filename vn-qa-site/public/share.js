"use strict";
// Nút chia sẻ (không dùng script bên thứ ba).
(function () {
  var hasShare = typeof navigator.share === "function";
  function say(btn, text) {
    var box = btn.closest(".share");
    var m = box && box.querySelector(".share-msg");
    if (m) m.textContent = text;
  }
  function copy(url) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(url);
    return new Promise(function (resolve, reject) {
      var ta = document.createElement("textarea");
      ta.value = url; ta.setAttribute("readonly", ""); ta.className = "hp";
      document.body.appendChild(ta); ta.select();
      var ok = false;
      try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      ok ? resolve() : reject(new Error("copy"));
    });
  }
  function copyAndSay(btn, url) {
    copy(url).then(function () { say(btn, "Đã sao chép link. Hãy dán vào Zalo hoặc Facebook."); })
      .catch(function () { say(btn, "Không sao chép được. Hãy chọn và sao chép link trên thanh địa chỉ."); });
  }
  Array.prototype.forEach.call(document.querySelectorAll("[data-share]"), function (btn) {
    var url = btn.getAttribute("data-url");
    var kind = btn.getAttribute("data-share");
    if (kind === "native" && !hasShare) { btn.hidden = true; return; } // máy tính: chỉ còn Facebook + Sao chép
    btn.addEventListener("click", function () {
      if (kind === "native") {
        navigator.share({ title: document.title, url: url }).catch(function (e) {
          if (!e || e.name !== "AbortError") copyAndSay(btn, url);
        });
      } else copyAndSay(btn, url);
    });
  });
})();
