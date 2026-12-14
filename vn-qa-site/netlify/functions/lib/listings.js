// Bảng tin Việc làm & Nhà ở: MỘT nguồn cho danh mục, thành phố, mức giá và kiểm tra dữ liệu.
import { clean } from "./shared.js";

export const CITIES = ["Praha", "Brno", "Plzeň", "Cheb", "Ostrava", "Karlovy Vary", "Khác"];
export const LIVE_DAYS = 30; // tin chỉ hiện trong 30 ngày sau khi được duyệt

export const BOARDS = {
  job: {
    path: "/viec-lam", title: "Việc làm", other: "housing",
    words: "tìm việc việc làm tuyển dụng", // để gõ "tim viec cheb" vẫn khớp
    categories: [["nails", "Nails"], ["gastro", "Nhà hàng (Gastronomy)"], ["warehouse", "Kho (Warehouse)"], ["office", "Văn phòng (Office)"]],
    bands: [["under_25k", "Dưới 25\u00A0000\u00A0Kč/tháng"], ["25_35k", "25\u00A0000 – 35\u00A0000\u00A0Kč/tháng"], ["35_50k", "35\u00A0000 – 50\u00A0000\u00A0Kč/tháng"],
            ["over_50k", "Trên 50\u00A0000\u00A0Kč/tháng"], ["negotiable", "Thỏa thuận"]],
    bandLabel: "Mức lương", hasHousingLabel: "Có chỗ ở",
  },
  housing: {
    path: "/nha-o", title: "Nhà ở", other: "job",
    words: "tìm phòng thuê phòng thuê nhà thuê căn hộ nhà ở sang nhượng",
    categories: [["room", "Phòng (Rooms)"], ["apartment", "Căn hộ (Apartments)"], ["business", "Sang nhượng / mặt bằng (Business spaces)"]],
    bands: [["under_8k", "Dưới 8\u00A0000\u00A0Kč/tháng"], ["8_15k", "8\u00A0000 – 15\u00A0000\u00A0Kč/tháng"], ["15_25k", "15\u00A0000 – 25\u00A0000\u00A0Kč/tháng"],
            ["over_25k", "Trên 25\u00A0000\u00A0Kč/tháng"], ["negotiable", "Thỏa thuận"]],
    bandLabel: "Giá thuê", hasHousingLabel: null,
  },
};
export const boardByPath = (p) => Object.entries(BOARDS).find(([, b]) => b.path === p)?.[0] ?? null;
const label = (pairs, code) => pairs.find((x) => x[0] === code)?.[1] ?? code;
export const categoryLabel = (kind, code) => label(BOARDS[kind].categories, code);
export const bandLabel = (kind, code) => label(BOARDS[kind].bands, code);

export function validateListing(input) {
  const kind = clean(input.kind);
  if (!Object.hasOwn(BOARDS, kind)) return { error: "Loại tin không hợp lệ." };
  const B = BOARDS[kind];
  const category = clean(input.category), band = clean(input.band), city = clean(input.city);
  const title = clean(input.title).replace(/\s+/g, " ");
  const body = clean(input.body);
  const amount = clean(input.amount_text).replace(/\s+/g, " ");
  const contact = clean(input.contact).replace(/\s+/g, " ");
  if (!B.categories.some((c) => c[0] === category)) return { error: "Vui lòng chọn danh mục." };
  if (!CITIES.includes(city)) return { error: "Vui lòng chọn thành phố." };
  if (!B.bands.some((b) => b[0] === band)) return { error: `Vui lòng chọn: ${B.bandLabel}.` };
  if (title.length < 5 || title.length > 100) return { error: "Tiêu đề cần từ 5 đến 100 ký tự." };
  if (body.length < 10 || body.length > 1500) return { error: "Nội dung cần từ 10 đến 1500 ký tự." };
  if (amount.length > 40) return { error: "Ghi chú mức giá tối đa 40 ký tự." };
  if (contact.length < 3 || contact.length > 100) return { error: "Vui lòng nhập Zalo hoặc số điện thoại." };
  if (((title + " " + body).match(/https?:\/\/|www\./gi) || []).length > 2) return { error: "Vui lòng không dán nhiều đường link." };
  const has_housing = kind === "job" && input.has_housing === true;
  // Từ khoá ẩn để tìm kiếm không dấu: thành phố, nhãn danh mục, nhãn mức, từ của bảng tin, "có chỗ ở"
  const tags = [city, categoryLabel(kind, category), bandLabel(kind, band), B.words, has_housing ? "có chỗ ở" : ""].join(" ");
  return { value: { kind, category, city, title, body, band, amount_text: amount || null, has_housing, contact, tags } };
}
