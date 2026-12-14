// MỘT nguồn duy nhất cho các phễu dịch vụ (visa / nhà & tài chính / thuế & VZP).
// Máy chủ kiểm tra theo danh sách này; trình duyệt dựng form từ GET /api/lead; admin hiển thị nhãn từ đây.
// Chỉ thu dữ liệu tối thiểu: KHÔNG tên, KHÔNG số hộ chiếu. Chỉ có lựa chọn cố định + liên hệ (Zalo/điện thoại).
import { clean, addDays } from "./shared.js";

const RESIDENCE = [
  ["permanent", "Thường trú (trvalý pobyt)"],
  ["long_term", "Cư trú dài hạn (thẻ cư trú, dlouhodobý pobyt)"],
  ["citizen", "Quốc tịch Séc"],
  ["other", "Khác"],
];

export const LEADS = {
  visa: {
    title: "Mời người thân / Visa",
    fields: [
      { key: "visa_type", label: "Loại visa", type: "select", options: [
        ["visitor", "Thăm thân (Visitor)"], ["family_reunion", "Đoàn tụ gia đình (Family Reunion)"],
        ["employee_card", "Thẻ lao động (Employee Card)"], ["business", "Kinh doanh (Business)"]] },
      { key: "arrival_month", label: "Tháng dự kiến đến Séc", type: "month" },
      { key: "residence", label: "Tình trạng cư trú hiện tại của bạn ở Séc", type: "select", options: RESIDENCE },
    ],
  },
  property: {
    title: "Mua nhà & Tài chính",
    fields: [
      { key: "goal", label: "Mục tiêu", type: "select", options: [
        ["buy", "Mua nhà"], ["mortgage", "Vay Hypotéka"], ["refinance", "Tái tài trợ (Refinancing)"]] },
      { key: "city", label: "Thành phố / vùng muốn mua", type: "text", placeholder: "Ví dụ: Praha" },
      { key: "budget", label: "Ngân sách dự kiến (CZK)", type: "select", options: [
        ["under_2m", "Dưới 2 triệu\u00A0Kč"], ["2_4m", "2 – 4 triệu\u00A0Kč"], ["4_6m", "4 – 6 triệu\u00A0Kč"],
        ["6_10m", "6 – 10 triệu\u00A0Kč"], ["over_10m", "Trên 10 triệu\u00A0Kč"], ["unknown", "Chưa biết"]] },
    ],
  },
  tax: {
    title: "Thuế & Bảo hiểm VZP",
    fields: [
      { key: "profile", label: "Bạn là", type: "select", options: [
        ["osvc", "OSVČ (tự kinh doanh)"], ["sro", "S.R.O. (công ty)"], ["employee", "Nhân viên (Employee)"]] },
      { key: "service", label: "Cần dịch vụ", type: "select", options: [
        ["annual_return", "Quyết toán thuế (Annual tax return)"], ["vzp", "Đăng ký / đổi VZP"], ["accounting", "Kế toán (Accounting)"]] },
    ],
  },
};

const ym = (d) => d.slice(0, 7);
function addMonths(ymStr, n) {
  const [y, m] = ymStr.split("-").map(Number);
  const t = y * 12 + (m - 1) + n;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`;
}

export function validateLead(input, today) {
  const kind = clean(input.kind);
  if (!Object.hasOwn(LEADS, kind)) return { error: "Loại dịch vụ không hợp lệ." };
  const details = {};
  for (const f of LEADS[kind].fields) {
    const raw = clean(input[f.key]).replace(/\s+/g, " ");
    if (f.type === "select") {
      if (!f.options.some((o) => o[0] === raw)) return { error: `Vui lòng chọn: ${f.label}.` };
    } else if (f.type === "month") {
      const now = ym(today);
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(raw) || raw < now || raw > addMonths(now, 24)) {
        return { error: `Vui lòng chọn: ${f.label}.` };
      }
    } else if (raw.length < 2 || raw.length > 60) {
      return { error: `Vui lòng nhập: ${f.label} (2–60 ký tự).` };
    }
    details[f.key] = raw;
  }
  const contact = clean(input.contact).replace(/\s+/g, " ");
  if (contact.length < 3 || contact.length > 100) return { error: "Vui lòng nhập Zalo hoặc số điện thoại." };
  return { value: { kind, details, contact } };
}

// Cho admin: [[nhãn, giá trị dễ đọc], ...]
export function describeLead(kind, details) {
  const spec = Object.hasOwn(LEADS, kind) ? LEADS[kind] : null;
  if (!spec) return [];
  return spec.fields.map((f) => {
    const v = details?.[f.key];
    const o = f.type === "select" ? f.options.find((x) => x[0] === v) : null;
    return [f.label, f.type === "month" && v ? `${v.slice(5)}/${v.slice(0, 4)}` : o ? o[1] : v ?? "—"];
  });
}
