// Kiểm thử dữ liệu và trang Giấy tờ cần chuẩn bị (public/checklists.js + giay-to-can-chuan-bi.html)
import fs from "node:fs";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const lists = require("./public/checklists.js");

assert.ok(Array.isArray(lists) && lists.length === 3, "phải có đúng 3 thủ tục");
assert.deepEqual(lists.map((x) => x.title), ["Gia hạn pobyt", "Trvalý pobyt", "Đăng ký EET"]);

for (const svc of lists) {
  assert.ok(Array.isArray(svc.items) && svc.items.length >= 3, `${svc.title}: cần ít nhất 3 mục mẫu`);
  for (const item of svc.items) {
    assert.ok(item.includes("(CHƯA KIỂM TRA)"), `mục chưa đánh dấu (CHƯA KIỂM TRA): ${item}`);
  }
}

const html = fs.readFileSync("public/giay-to-can-chuan-bi.html", "utf8");
assert.ok(html.includes('name="robots" content="noindex, nofollow"'), "thiếu noindex");
assert.ok(html.includes("Thông tin chỉ để tham khảo. Hãy kiểm tra lại với văn phòng hoặc liên hệ Ateka."), "thiếu dòng lưu ý bắt buộc");
assert.ok(html.includes("Nhắn Ateka qua Zalo"), "thiếu nút Zalo");
assert.ok(!/<script(?![^>]*src=)/.test(html), "không được có inline script");
assert.ok(!/\sstyle=/.test(html), "không được có inline style");

const js = fs.readFileSync("public/giay-to-can-chuan-bi.js", "utf8");
assert.ok(!/localStorage|sessionStorage|document\.cookie|innerHTML|fetch\(/.test(js), "không được lưu dữ liệu hay gọi mạng");

console.log("CHECKLIST TESTS PASSED");
