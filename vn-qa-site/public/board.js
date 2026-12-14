"use strict";
// Gửi tin Việc làm / Nhà ở. Xem/lọc/tìm kiếm không cần JavaScript (trang do máy chủ tạo).
(function () {
  var form = document.getElementById("postForm");
  if (!form) return;
  var $ = function (id) { return document.getElementById(id); };
  var msg = $("p_msg"), btn = $("p_send"), kind = form.getAttribute("data-kind");
  function say(c, t) { msg.className = "msg " + c; msg.textContent = t; }
  form.addEventListener("submit", function (e) {
    e.preventDefault(); msg.className = "msg"; msg.textContent = "";
    var need = [["p_category", "danh mục"], ["p_city", "thành phố"], ["p_band", "mức giá"]];
    for (var i = 0; i < need.length; i++) if (!$(need[i][0]).value) return say("err", "Vui lòng chọn " + need[i][1] + ".");
    if ($("p_title").value.trim().length < 5) return say("err", "Tiêu đề cần ít nhất 5 ký tự.");
    if ($("p_body").value.trim().length < 10) return say("err", "Nội dung cần ít nhất 10 ký tự.");
    if ($("p_contact").value.trim().length < 3) return say("err", "Vui lòng nhập Zalo hoặc số điện thoại.");
    if (!$("p_consent").checked) return say("err", "Anh/chị cần đánh dấu đồng ý hiển thị liên hệ và xử lý dữ liệu.");
    btn.disabled = true; btn.textContent = "Đang gửi…";
    fetch("/api/listing", {
      method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        kind: kind, category: $("p_category").value, city: $("p_city").value, title: $("p_title").value, body: $("p_body").value,
        band: $("p_band").value, amount_text: $("p_amount").value, has_housing: $("p_housing") ? $("p_housing").checked : false,
        contact: $("p_contact").value, consent: $("p_consent").checked, website: $("p_website").value
      })
    }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, d: d }; }); })
      .then(function (res) {
        if (res.ok) { form.reset(); say("ok", "Cảm ơn anh/chị! Tin đã được gửi và sẽ hiển thị sau khi chúng tôi duyệt."); }
        else say("err", res.d.error || "Gửi chưa được. Vui lòng thử lại.");
      })
      .catch(function () { say("err", "Gửi chưa được. Vui lòng kiểm tra mạng và thử lại."); })
      .then(function () { btn.disabled = false; btn.textContent = "Gửi tin để duyệt"; });
  });
})();
