// Kiểm thử dữ liệu và trang Giấy tờ cần chuẩn bị (public/checklists.js + giay-to-can-chuan-bi.html)
import fs from "node:fs";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const lists = require("./public/checklists.js");

assert.ok(Array.isArray(lists) && lists.length === 3, "phải có đúng 3 thủ tục");
assert.deepEqual(lists.map((x) => x.title), ["Gia hạn pobyt", "Trvalý pobyt", "Đăng ký EET"]);

const dataSrc = fs.readFileSync("public/checklists.js", "utf8");
assert.ok(!dataSrc.includes("CHƯA KIỂM TRA"), "không được còn mục mẫu CHƯA KIỂM TRA");
assert.ok(!dataSrc.includes("Mục mẫu"), "không được bịa mục giấy tờ");
for (const svc of lists) {
  assert.ok(Array.isArray(svc.items) && svc.items.length === 0, `${svc.title}: để trống cho đến khi có danh sách đã kiểm tra`);
}

const html = fs.readFileSync("public/giay-to-can-chuan-bi.html", "utf8");
assert.ok(html.includes('name="robots" content="noindex, nofollow"'), "thiếu noindex");
assert.ok(html.includes("Sắp có"), "thiếu trạng thái Sắp có");
assert.ok(!html.includes("CHƯA KIỂM TRA") && !html.includes("Mục mẫu"), "trang không được hiện mục mẫu");
assert.ok(html.includes("Thông tin chỉ để tham khảo. Hãy kiểm tra lại với văn phòng hoặc liên hệ Ateka."), "thiếu dòng lưu ý bắt buộc");
assert.ok(html.includes("Nhắn Ateka qua Zalo"), "thiếu nút Zalo");
assert.ok(!/<script(?![^>]*src=)/.test(html), "không được có inline script");
assert.ok(!/\sstyle=/.test(html), "không được có inline style");

const js = fs.readFileSync("public/giay-to-can-chuan-bi.js", "utf8");
assert.ok(!/localStorage|sessionStorage|document\.cookie|innerHTML|fetch\(/.test(js), "không được lưu dữ liệu hay gọi mạng");
assert.ok(js.includes("hasItems"), "trang phải ẩn danh sách khi chưa có mục thật");

console.log("CHECKLIST TESTS PASSED");
