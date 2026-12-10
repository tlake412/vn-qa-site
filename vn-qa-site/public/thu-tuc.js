"use strict";
// /thu-tuc: danh sách việc cần làm. Nội dung dữ liệu nằm ở GUIDES; mọi dữ kiện cụ thể còn là [CẦN XÁC MINH].
(function () {
  var TBD = " [CẦN XÁC MINH]";
  var GUIDES = [
    { id: "moi", title: "Mời bố mẹ / người thân từ Việt Nam", form: "/#dich-vu-visa", formLabel: "Gửi yêu cầu tư vấn visa & mời người thân",
      groups: [
        { name: "🇨🇿 Chuẩn bị ở Séc", steps: [
          { id: "cz1", t: "Xác định loại visa phù hợp (thăm thân, đoàn tụ…)", n: "Loại visa, thời gian lưu trú tối đa:" + TBD },
          { id: "cz2", t: "Giấy mời / xác nhận chỗ ở", n: "Mẫu giấy, nơi làm, lệ phí:" + TBD },
          { id: "cz3", t: "Giấy tờ chứng minh thu nhập và chỗ ở của người mời", n: "Danh sách giấy tờ:" + TBD },
          { id: "cz4", t: "Bảo hiểm y tế du lịch cho người được mời", n: "Mức bảo hiểm tối thiểu:" + TBD }
        ] },
        { name: "🇻🇳 Chuẩn bị ở Việt Nam", steps: [
          { id: "vn1", t: "Hộ chiếu của người được mời còn hạn", n: "Thời hạn còn lại tối thiểu:" + TBD },
          { id: "vn2", t: "Giấy tờ chứng minh quan hệ (dịch và hợp pháp hoá nếu cần)", n: "Yêu cầu hợp pháp hoá / dịch:" + TBD },
          { id: "vn3", t: "Ảnh, đơn xin visa, đặt lịch hẹn", n: "Nơi nộp, lịch hẹn, lệ phí:" + TBD }
        ] },
        { name: "✈️ Trước khi bay", steps: [
          { id: "fl1", t: "Đặt vé khi đã rõ kế hoạch visa", n: "Cần xác nhận visa trước khi mua vé hay không:" + TBD }
        ] }
      ] },
    { id: "osvc", title: "OSVČ: thuế, VZP và ČSSZ", form: "/#dich-vu-tax", formLabel: "Gửi yêu cầu tư vấn thuế & VZP",
      groups: [
        { name: "Khi bắt đầu làm OSVČ", steps: [
          { id: "o1", t: "Đăng ký ở živnostenský úřad", n: "Giấy tờ, lệ phí:" + TBD },
          { id: "o2", t: "Thông báo cho finanční úřad", n: "Hạn thông báo:" + TBD },
          { id: "o3", t: "Đăng ký ČSSZ (bảo hiểm xã hội)", n: "Hạn và mẫu đơn:" + TBD },
          { id: "o4", t: "Thông báo cho công ty bảo hiểm y tế (VZP hoặc khác)", n: "Hạn thông báo:" + TBD }
        ] },
        { name: "Hằng tháng / hằng quý", steps: [
          { id: "m1", t: "Đóng bảo hiểm y tế và xã hội đúng hạn", n: "Mức đóng tối thiểu, ngày đóng:" + TBD },
          { id: "m2", t: "Lưu hoá đơn, chứng từ thu chi", n: "Thời gian phải lưu:" + TBD }
        ] },
        { name: "Hằng năm", steps: [
          { id: "y1", t: "Nộp tờ khai thuế thu nhập (přiznání k dani z příjmů)", n: "Hạn nộp (giấy / điện tử / có tư vấn thuế):" + TBD },
          { id: "y2", t: "Nộp tổng kết cho ČSSZ (přehled)", n: "Hạn nộp:" + TBD },
          { id: "y3", t: "Nộp tổng kết cho công ty bảo hiểm y tế", n: "Hạn nộp:" + TBD },
          { id: "y4", t: "Chọn chế độ: paušální daň, chi phí khoán 60/40 hay chi phí thực tế", n: "Điều kiện từng chế độ. Thử ở /cong-cu:" + TBD }
        ] }
      ] },
    { id: "nha", title: "Mua nhà ở Séc (người Việt)", form: "/#dich-vu-property", formLabel: "Gửi yêu cầu tư vấn nhà đất & vay",
      groups: [
        { name: "Trước khi tìm nhà", steps: [
          { id: "p1", t: "Kiểm tra quyền mua bất động sản với tình trạng cư trú của bạn", n: "Quy định cho công dân ngoài EU:" + TBD },
          { id: "p2", t: "Tính ngân sách: vốn tự có, thuế, phí môi giới, luật sư", n: "Các loại thuế và phí:" + TBD },
          { id: "p3", t: "Hỏi ngân hàng về khả năng vay (hypotéka)", n: "Điều kiện cho người nước ngoài, LTV, giấy tờ:" + TBD }
        ] },
        { name: "Khi đã chọn được nhà", steps: [
          { id: "p4", t: "Kiểm tra giấy chủ quyền (list vlastnictví) và nợ/thế chấp trên nhà", n: "Nơi tra cứu:" + TBD },
          { id: "p5", t: "Hợp đồng đặt cọc / hợp đồng mua bán, nên có luật sư hoặc escrow", n: "Cách giữ tiền an toàn:" + TBD },
          { id: "p6", t: "Nộp đơn đăng ký quyền sở hữu ở katastr", n: "Lệ phí, thời gian:" + TBD }
        ] },
        { name: "Sau khi mua", steps: [
          { id: "p7", t: "Khai thuế liên quan đến việc mua / bán", n: "Loại thuế, hạn nộp:" + TBD },
          { id: "p8", t: "Đăng ký điện, nước, gas, bảo hiểm nhà", n: "Giấy tờ cần:" + TBD }
        ] }
      ] }
  ];

  function el(tag, props, kids) {
    var e = document.createElement(tag);
    if (props) Object.keys(props).forEach(function (k) { if (k === "text") e.textContent = props[k]; else e.setAttribute(k, props[k]); });
    (kids || []).forEach(function (c) { if (c) e.appendChild(c); });
    return e;
  }
  function load(gid) {
    try { var v = JSON.parse(localStorage.getItem("tt:" + gid) || "[]"); return Array.isArray(v) ? v : []; } catch (e) { return []; }
  }
  function save(gid, arr) { try { localStorage.setItem("tt:" + gid, JSON.stringify(arr)); } catch (e) { /* bộ nhớ bị chặn: bỏ qua */ } }

  var tabs = document.getElementById("guideTabs"), box = document.getElementById("guide");

  function show(id) {
    var g = GUIDES.filter(function (x) { return x.id === id; })[0] || GUIDES[0];
    Array.prototype.forEach.call(tabs.children, function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-g") === g.id ? "true" : "false"); });
    var done = load(g.id), total = 0;
    g.groups.forEach(function (gr) { total += gr.steps.length; });
    var bar = el("p", { class: "progress", id: "progress" });
    function upd() { bar.textContent = "Đã xong " + done.length + " / " + total + " bước"; }
    upd();
    var wrap = el("div", null, [el("h2", { text: g.title }), bar]);
    g.groups.forEach(function (gr) {
      wrap.appendChild(el("h3", { text: gr.name }));
      var ul = el("ul", { class: "plain checklist" });
      gr.steps.forEach(function (s) {
        var cb = el("input", { type: "checkbox", id: "st-" + s.id });
        cb.checked = done.indexOf(s.id) >= 0;
        cb.addEventListener("change", function () {
          var i = done.indexOf(s.id);
          if (cb.checked && i < 0) done.push(s.id);
          if (!cb.checked && i >= 0) done.splice(i, 1);
          save(g.id, done); upd();
        });
        ul.appendChild(el("li", { class: "card ck" }, [
          el("label", { for: "st-" + s.id }, [cb, el("span", { text: " " + s.t })]),
          el("p", { class: "small", text: s.n })
        ]));
      });
      wrap.appendChild(ul);
    });
    wrap.appendChild(el("p", null, [el("a", { class: "btn btn-red", href: g.form, text: g.formLabel })]));
    var reset = el("button", { type: "button", class: "btn btn-small btn-ghost", text: "Xoá tiến độ chủ đề này" });
    reset.addEventListener("click", function () { save(g.id, []); show(g.id); });
    wrap.appendChild(el("p", null, [reset]));
    box.textContent = ""; box.appendChild(wrap);
    if (history.replaceState) history.replaceState(null, "", "#" + g.id);
  }

  GUIDES.forEach(function (g) {
    var b = el("button", { type: "button", class: "chip", "data-g": g.id, "aria-pressed": "false", text: g.title });
    b.addEventListener("click", function () { show(g.id); });
    tabs.appendChild(b);
  });
  show(location.hash.slice(1));

  // Hạn quan trọng (dùng chung bảng deadlines với trang chủ).
  fetch("/api/deadlines", { headers: { Accept: "application/json" } }).then(function (r) { return r.json(); }).then(function (d) {
    var items = (d && d.items) || [];
    if (!items.length) return;
    var ul = document.getElementById("hanList");
    items.forEach(function (it) {
      var p = it.due_date.split("-"), li = el("li", null, [el("strong", { text: p[2] + "/" + p[1] + "/" + p[0] + " – " + it.title })]);
      if (it.note) li.appendChild(el("div", { class: "small", text: it.note }));
      if (it.source_url && /^https?:\/\//i.test(it.source_url)) li.appendChild(el("a", { href: it.source_url, target: "_blank", rel: "noopener", text: "Nguồn" }));
      ul.appendChild(li);
    });
    document.getElementById("han").hidden = false;
  }).catch(function () { /* không có hạn: bỏ qua */ });
})();
