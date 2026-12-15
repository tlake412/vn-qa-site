"use strict";
// DỮ LIỆU DANH SÁCH GIẤY TỜ CẦN CHUẨN BỊ (1 file duy nhất để anh/chị tự sửa chữ dễ dàng).
// Cách sửa: chỉ cần thay chữ trong dấu ngoặc kép "..." bên dưới; thêm/bớt dòng thoải mái.
// Lưu ý: Hiện tại tất cả đều là mục mẫu "(CHƯA KIỂM TRA)" – hãy đối chiếu với văn phòng trước khi điền danh sách thật.
(function (root) {
  var CHECKLISTS = [
    {
      id: "gia-han-pobyt",
      title: "Gia hạn pobyt",
      office: "OAMP",
      note: "Danh sách mẫu – vui lòng đối chiếu yêu cầu mới nhất tại văn phòng OAMP trước khi nộp.",
      items: [
        "Mục mẫu 1 – Giấy tờ tuỳ thân & thẻ cư trú hiện tại (CHƯA KIỂM TRA)",
        "Mục mẫu 2 – Giấy tờ chứng minh mục đích cư trú (CHƯA KIỂM TRA)",
        "Mục mẫu 3 – Giấy tờ chỗ ở, bảo hiểm VZP & tài chính (CHƯA KIỂM TRA)",
        "Mục mẫu 4 – Mẫu đơn & lệ phí theo quy định OAMP (CHƯA KIỂM TRA)"
      ]
    },
    {
      id: "trvaly-pobyt",
      title: "Trvalý pobyt",
      office: "OAMP",
      note: "Danh sách mẫu – vui lòng đối chiếu yêu cầu mới nhất tại văn phòng OAMP trước khi nộp.",
      items: [
        "Mục mẫu 1 – Giấy tờ tuỳ thân & điều kiện thời gian cư trú (CHƯA KIỂM TRA)",
        "Mục mẫu 2 – Giấy tờ chứng minh thu nhập ổn định & chỗ ở (CHƯA KIỂM TRA)",
        "Mục mẫu 3 – Chứng chỉ tiếng Séc theo yêu cầu OAMP (CHƯA KIỂM TRA)",
        "Mục mẫu 4 – Mẫu đơn, lệ phí & lịch hẹn nộp hồ sơ (CHƯA KIỂM TRA)"
      ]
    },
    {
      id: "dang-ky-eet",
      title: "Đăng ký EET",
      office: "finanční úřad",
      note: "Danh sách mẫu – vui lòng xác nhận quy định hiện hành với finanční úřad trước khi làm.",
      items: [
        "Mục mẫu 1 – Xác nhận quy định EET hiện hành với finanční úřad (CHƯA KIỂM TRA)",
        "Mục mẫu 2 – Quyền truy cập cổng MOJE daně hoặc datová schránka (CHƯA KIỂM TRA)",
        "Mục mẫu 3 – Thông tin giấy phép kinh doanh & đăng ký thuế (CHƯA KIỂM TRA)",
        "Mục mẫu 4 – Chứng chỉ & thiết bị xuất hoá đơn theo yêu cầu (CHƯA KIỂM TRA)"
      ]
    }
  ];

  if (typeof module === "object" && module.exports) module.exports = CHECKLISTS;
  root.CHECKLISTS = CHECKLISTS;
})(typeof globalThis !== "undefined" ? globalThis : window);
