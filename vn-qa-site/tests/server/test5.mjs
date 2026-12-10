import fs from "node:fs";
import assert from "node:assert/strict";
process.env.DATABASE_URL = "postgres://fake";
const { neon } = await import("@neondatabase/serverless");
const sql = neon();
await sql.exec(fs.readFileSync("schema.sql", "utf8"));
await sql.exec(fs.readFileSync("schema.sql", "utf8")); // chạy lại an toàn
const list = (await import("./netlify/functions/questions.js")).default;
const page = (await import("./netlify/functions/question-page.js")).default;
const { slugify } = await import("./netlify/functions/lib/shared.js");
const B = "https://site.test";

async function mk({ cat = "Khác", title, body = "Nội dung câu hỏi đủ dài.", status, name = "Ẩn danh", answers = [], contact }) {
  const [{ id }] = await sql`insert into questions (category,title,body,display_name,status) values (${cat},${title},${body},${name},${status}) returning id`;
  for (const a of answers) await sql`insert into answers (question_id, body, source_url, verified) values (${id}::bigint, ${a.body}, ${a.url ?? null}, ${!!a.verified})`;
  if (contact) await sql`insert into question_contacts (question_id, contact) values (${id}::bigint, ${contact})`;
  return id;
}
const q1 = await mk({ cat: "Visa & pobyt", title: "Gia hạn thẻ cư trú khi nào?", status: "answered", contact: "ZALO-SECRET-0000",
  answers: [{ body: "Nộp trước hạn 120 ngày [CẦN XÁC MINH]", url: "https://www.mvcr.cz/x", verified: true }] });
const q2 = await mk({ cat: "Thuế & EET", title: "Đăng ký EET cho tiệm nail", status: "approved" });
const q3 = await mk({ title: "Bí mật thẻ cư trú chưa duyệt", status: "pending" });
const q4 = await mk({ title: "Giảm giá 100% và file_name", status: "answered", answers: [{ body: "ok", verified: false }] });
const q5 = await mk({ title: "<script>alert(1)</script> thẻ", body: '"><img src=x onerror=alert(1)>', name: "<b>x</b>", status: "answered",
  answers: [{ body: "<svg onload=alert(1)>", url: "javascript:alert(1)", verified: false }] });

const search = async (q, cat) => {
  const u = new URL(B + "/api/questions"); if (q !== undefined) u.searchParams.set("q", q); if (cat) u.searchParams.set("category", cat);
  const r = await list(new Request(u), { ip: "1.1.1.1" }); assert.equal(r.status, 200);
  return (await r.json()).items;
};
const ids = (items) => items.map((x) => x.id).sort((a, b) => a - b);

// ---- TÌM KIẾM ----
assert.deepEqual(ids(await search()), [q1, q2, q4, q5]);                        // pending không bao giờ hiện
assert.deepEqual(ids(await search("the cu tru")), [q1]); // không dấu tìm ra có dấu
assert.deepEqual(ids(await search("THẺ CƯ TRÚ")), [q1]); // có dấu + hoa
assert.deepEqual(ids(await search("thẻ cư trú".normalize("NFD"))), [q1]); // dấu rời (NFD)
assert.deepEqual(ids(await search("the cu tru gia han")), [q1]);                // mọi từ phải khớp
assert.deepEqual(ids(await search("  dang   ky  ")), [q2]);                     // thừa khoảng trắng
assert.deepEqual(ids(await search("đăng ký")), [q2]);
assert.deepEqual(ids(await search("dang ky eet")), [q2]);
assert.deepEqual(ids(await search("120 ngay")), [q1]);                          // tìm trong câu trả lời
assert.deepEqual(ids(await search("%")), [q4]);                                 // ký tự đặc biệt không khớp tất cả
assert.deepEqual(ids(await search("_")), [q4]);
assert.deepEqual(ids(await search("zzzz khong co")), []);
assert.deepEqual(ids(await search("a".repeat(500))), []);                       // quá dài: cắt, không lỗi
assert.deepEqual(ids(await search("the cu tru", "Thuế & EET")), []);            // kết hợp bộ lọc chủ đề
assert.deepEqual(ids(await search("dang ky", "Thuế & EET")), [q2]);
assert.deepEqual(ids(await search("ZALO-SECRET")), []);                         // liên lạc không bao giờ tìm được
assert.deepEqual(ids(await search("bi mat chua duyet")), []);                   // pending không tìm được

// Link trang riêng chỉ cho câu hỏi đã trả lời
const all = await search();
assert.equal(all.find((x) => x.id === q1).url, `/hoi-dap/${q1}-gia-han-the-cu-tru-khi-nao`);
assert.equal(all.find((x) => x.id === q2).url, null);
assert.ok(!JSON.stringify(all).includes("ZALO-SECRET"));

// ---- slug ----
assert.equal(slugify("Đăng ký thẻ cư trú!"), "dang-ky-the-cu-tru");
assert.equal(slugify("???"), "");

// ---- TRANG RIÊNG ----
const get = (p, init) => page(new Request(B + p, init));
let r = await get(`/hoi-dap/${q1}-gia-han-the-cu-tru-khi-nao`);
let html = await r.text();
assert.equal(r.status, 200);
assert.ok(html.includes("Gia hạn thẻ cư trú khi nào?"));
assert.ok(html.includes("✔ Đã kiểm chứng") && html.includes("mvcr.cz"));
assert.ok(html.includes("Luật, phí và hạn nộp vui lòng kiểm tra lại với văn phòng."));
assert.ok(html.includes(`<link rel="canonical" href="${B}/hoi-dap/${q1}-gia-han-the-cu-tru-khi-nao">`));
assert.ok(html.includes('property="og:title"') && html.includes('property="og:description"'));
assert.ok(html.includes('<meta name="robots" content="noindex, nofollow">'));
assert.equal(r.headers.get("x-robots-tag"), "noindex, nofollow");
assert.ok(r.headers.get("content-security-policy").includes("script-src 'self'"));
assert.ok(!html.includes("ZALO-SECRET"));
assert.deepEqual(html.match(/<script[^>]*>/g), ['<script src="/share.js" defer>']); // chỉ script của chính site, không inline

// Slug sai → chuyển hướng 301 về link chuẩn; chỉ id cũng được
r = await get(`/hoi-dap/${q1}-slug-cu`); assert.equal(r.status, 301); assert.equal(r.headers.get("location"), `/hoi-dap/${q1}-gia-han-the-cu-tru-khi-nao`);
r = await get(`/hoi-dap/${q1}`); assert.equal(r.status, 301);

// Chưa trả lời / chưa duyệt / không tồn tại / đường dẫn lạ → 404
for (const p of [`/hoi-dap/${q2}-x`, `/hoi-dap/${q3}-x`, `/hoi-dap/999999-x`, `/hoi-dap/abc`, `/hoi-dap/`, `/hoi-dap/1/../../etc`]) {
  assert.equal((await get(p)).status, 404, p);
}
assert.equal((await get(`/hoi-dap/${q1}-x`, { method: "POST", body: "{}" })).status, 404);
html = await (await get(`/hoi-dap/${q3}`)).text(); assert.ok(!html.includes("Bí mật"));

// Câu trả lời chưa kiểm chứng: không có huy hiệu
r = await get(`/hoi-dap/${q4}-giam-gia-100-va-file-name`); html = await r.text();
assert.equal(r.status, 200); assert.ok(!html.includes("Đã kiểm chứng")); assert.ok(html.includes("Luật, phí và hạn nộp"));

// XSS: mọi thứ được escape, link javascript: không thành link
const x = await get(`/hoi-dap/${q5}-` + slugify("<script>alert(1)</script> thẻ")); html = await x.text();
assert.equal(x.status, 200);
assert.ok(!html.includes("<script>alert") && !html.includes("<img src=x") && !html.includes("<svg onload") && !html.includes("<b>x</b>"));
assert.ok(html.includes("&lt;script&gt;alert(1)&lt;/script&gt;"));
assert.ok(!/href="javascript/i.test(html));

// Bật indexing bằng biến môi trường → bỏ noindex
process.env.SITE_INDEXING = "on";
r = await get(`/hoi-dap/${q1}-gia-han-the-cu-tru-khi-nao`); html = await r.text();
assert.equal(r.headers.get("x-robots-tag"), null); assert.ok(!html.includes('name="robots"'));
delete process.env.SITE_INDEXING;

console.log("SEARCH + PAGE TESTS PASSED");
