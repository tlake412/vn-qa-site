// Kiểm thử thẻ xem trước Open Graph + Twitter (Zalo/Facebook) và ảnh 1200x630
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";

// 1. Ảnh og-preview.png tồn tại, đúng PNG 1200x630, nhỏ hơn 300 KB
const imgPath = path.join("public", "og-preview.png");
assert.ok(fs.existsSync(imgPath), "thiếu public/og-preview.png");
const buf = fs.readFileSync(imgPath);
assert.ok(buf.length > 1000 && buf.length < 300 * 1024, `ảnh quá lớn hoặc rỗng: ${buf.length} bytes`);
assert.equal(buf.subarray(0, 8).toString("hex"), "89504e470d0a1a0a", "không phải file PNG hợp lệ");
assert.equal(buf.readUInt32BE(16), 1200, "chiều rộng phải là 1200px");
assert.equal(buf.readUInt32BE(20), 630, "chiều cao phải là 630px");

// 2. Mọi trang HTML tĩnh đều có noindex + đầy đủ thẻ OG & Twitter tiếng Việt
const htmlFiles = fs.readdirSync("public").filter((f) => f.endsWith(".html"));
assert.ok(htmlFiles.length >= 4, "thiếu trang HTML trong public/");
const required = [
  'name="robots" content="noindex, nofollow"',
  'property="og:title"',
  'property="og:description"',
  'property="og:image"',
  'og-preview.png',
  'name="twitter:card"',
  'name="twitter:title"',
  'name="twitter:description"',
  'name="twitter:image"',
];
for (const f of htmlFiles) {
  const html = fs.readFileSync(path.join("public", f), "utf8");
  for (const tag of required) {
    assert.ok(html.includes(tag), `${f}: thiếu ${tag}`);
  }
}

// 3. Trang SSR /hoi-dap/* cũng có og:image và twitter:*
const qpSrc = fs.readFileSync(path.join("netlify", "functions", "question-page.js"), "utf8");
for (const tag of ['property="og:image"', 'name="twitter:card"', 'name="twitter:image"', "/og-preview.png"]) {
  assert.ok(qpSrc.includes(tag), `question-page.js: thiếu ${tag}`);
}

console.log("META + OG PREVIEW TESTS PASSED");
