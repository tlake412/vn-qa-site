// Kiểm thử logic tính ngày gia hạn thẻ cư trú (public/renewal-calc.js)
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const calc = require("./public/renewal-calc.js");
const utc = (y, m, d) => new Date(Date.UTC(y, m - 1, d));

// 1. Trường hợp chuẩn: hết hạn 19.12.2026 → sớm nhất 21.08.2026
let r = calc.calculateRenewal("19.12.2026", utc(2026, 9, 1));
assert.equal(r.earliest, "21.08.2026");
assert.equal(r.latest, "19.12.2026");
assert.equal(r.status, "open");
assert.equal(r.color, "green");
assert.equal(r.daysLeft, 109);
assert.equal(r.countdownText, "Hôm nay còn 109 ngày đến hạn chót");

// 2. Năm nhuận (2028 có 29/02): hết hạn 01.03.2028 → sớm nhất 02.11.2027
r = calc.calculateRenewal("01.03.2028", utc(2027, 10, 1));
assert.equal(r.earliest, "02.11.2027");
assert.equal(r.latest, "01.03.2028");
assert.equal(r.status, "early");
assert.equal(r.color, "orange");
assert.ok(r.statusText.includes("02.11.2027"));
assert.equal(r.daysUntilOpen, 32);

// 3. Ngày đã qua → trạng thái đỏ "Đã quá hạn – liên hệ ngay"
r = calc.calculateRenewal("15.01.2025", utc(2026, 12, 13));
assert.equal(r.status, "expired");
assert.equal(r.color, "red");
assert.equal(r.statusText, "Đã quá hạn – liên hệ ngay");
assert.ok(r.daysLeft < 0);

// 4. Đúng ngày mở cửa sổ & đúng ngày hết hạn → vẫn xanh (trong hạn)
assert.equal(calc.calculateRenewal("19.12.2026", utc(2026, 8, 21)).status, "open");
assert.equal(calc.calculateRenewal("19.12.2026", utc(2026, 12, 19)).status, "open");
assert.equal(calc.calculateRenewal("19.12.2026", utc(2026, 12, 19)).daysLeft, 0);
assert.equal(calc.calculateRenewal("19.12.2026", utc(2026, 8, 20)).status, "early");
assert.equal(calc.calculateRenewal("19.12.2026", utc(2026, 12, 20)).status, "expired");

// 5. Dữ liệu sai định dạng / ngày không tồn tại (31.02, 29.02 năm thường)
for (const bad of ["", "abc", "2026-12-19", "31.02.2026", "29.02.2027", "32.01.2026", "00.05.2026"]) {
  assert.ok(calc.calculateRenewal(bad, utc(2026, 12, 13)).error, `phải báo lỗi: ${bad}`);
}

console.log("RENEWAL CALC TESTS PASSED");
