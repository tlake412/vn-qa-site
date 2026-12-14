"use strict";
// DỮ LIỆU DANH SÁCH GIẤY TỜ CẦN CHUẨN BỊ.
// Khi đã đối chiếu với văn phòng, thêm từng mục thật vào mảng items.
// items để trống thì trang chỉ hiện "Sắp có", không hiện hộp đánh dấu.
(function (root) {
  var CHECKLISTS = [
    {
      id: "gia-han-pobyt",
      title: "Gia hạn pobyt",
      office: "OAMP",
      items: []
    },
    {
      id: "trvaly-pobyt",
      title: "Trvalý pobyt",
      office: "OAMP",
      items: []
    },
    {
      id: "dang-ky-eet",
      title: "Đăng ký EET",
      office: "finanční úřad",
      items: []
    }
  ];

  if (typeof module === "object" && module.exports) module.exports = CHECKLISTS;
  root.CHECKLISTS = CHECKLISTS;
})(typeof globalThis !== "undefined" ? globalThis : window);
