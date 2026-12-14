// Kiểm thử lõi v1: gửi câu hỏi → lưu pending → admin duyệt & trả lời → tìm kiếm không dấu → trang chia sẻ /hoi-dap/*
import fs from "node:fs";
import assert from "node:assert/strict";
process.env.DATABASE_URL = "postgres://fake";
process.env.ADMIN_PASSWORD = "correct-horse-battery";

const { neon } = await import("@neondatabase/serverless");
const sql = neon();
const schema = fs.readFileSync("schema.sql", "utf8");
await sql.exec(schema);
await sql.exec(schema); // chạy lại phải an toàn (idempotent)

const q = (await import("./netlify/functions/questions.js")).default;
const a = (await import("./netlify/functions/admin.js")).default;
const qp = (await import("./netlify/functions/question-page.js")).default;
const { CATEGORIES, questionPath } = await import("./netlify/functions/lib/shared.js");

const URL0 = "https://site.test";
const ctx = (ip) => ({ ip });
const post = (path, body, headers = {}) =>
  new Request(URL0 + path, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) });
const get = (path) => new Request(URL0 + path);
const J = async (r) => ({ s: r.status, ...(await r.json()) });

const good = {
  category: "ČSSZ & VZP",
  title: "Thẻ cư trú & bảo hiểm VZP cần nộp khi nào?",
  body: "Thẻ của tôi hết hạn tháng sau, tôi cần chuẩn bị giấy tờ gì ạ?",
  display_name: "",
  contact: "Zalo 0000 000 000",
  consent: true,
  website: "",
};

// 1. Gửi câu hỏi hợp lệ → pending, feed công khai trống nhưng có danh sách chủ đề chuẩn
let r = await J(await q(post("/api/questions", good), ctx("1.1.1.1")));
assert.equal(r.s, 200); assert.equal(r.ok, true);
r = await J(await q(get("/api/questions"), ctx("9.9.9.9")));
assert.equal(r.items.length, 0);
assert.deepEqual(r.categories, CATEGORIES);

// 2. Chống dữ liệu sai / spam / cross-origin / rate limit
assert.equal((await J(await q(post("/api/questions", { ...good, consent: false }), ctx("2.2.2.2")))).s, 400);
assert.equal((await J(await q(post("/api/questions", { ...good, website: "spam.com" }), ctx("3.3.3.3")))).s, 200);
assert.equal((await J(await q(post("/api/questions", { ...good, category: "Hack" }), ctx("2.2.2.2")))).s, 400);
assert.equal((await J(await q(post("/api/questions", { ...good, body: "http://a.com http://b.com http://c.com" }), ctx("2.2.2.2")))).s, 400);
assert.equal((await J(await q(post("/api/questions", good, { origin: "https://evil.test" }), ctx("2.2.2.2")))).s, 403);
for (let i = 0; i < 2; i++) assert.equal((await J(await q(post("/api/questions", good), ctx("1.1.1.1")))).s, 200);
assert.equal((await J(await q(post("/api/questions", good), ctx("1.1.1.1")))).s, 429);

// 3. Admin auth: sai mật khẩu, thiếu token, token giả
assert.equal((await J(await a(post("/api/admin", { action: "login", password: "nope" }), ctx("5.5.5.5")))).s, 401);
assert.equal((await J(await a(post("/api/admin", { action: "list" }), ctx("5.5.5.5")))).s, 401);
r = await J(await a(post("/api/admin", { action: "login", password: "correct-horse-battery" }), ctx("5.5.5.5")));
assert.ok(r.token);
const T = { authorization: "Bearer " + r.token };
const adm = async (body) => J(await a(post("/api/admin", body, T), ctx("5.5.5.5")));
assert.equal((await a(post("/api/admin", { action: "list" }, { authorization: "Bearer " + r.token.slice(0, -2) + "xx" }), ctx("5.5.5.5"))).status, 401);

// 4. Admin thấy liên lạc riêng; trả lời khi còn pending vẫn ẩn; duyệt → hiện công khai KHÔNG có liên lạc
let listRes = await adm({ action: "list" });
assert.deepEqual(listRes.categories, CATEGORIES);
assert.equal(listRes.items.length, 3);
assert.equal(listRes.items[0].display_name, "Ẩn danh");
assert.equal(listRes.items[0].contact, "Zalo 0000 000 000");
const id = listRes.items[0].id;

assert.equal((await adm({ action: "addAnswer", question_id: id, body: "Nộp trước hạn 120 ngày.", source_url: "https://www.vzp.cz/x", verified: true })).ok, true);
assert.equal((await J(await q(get("/api/questions"), ctx("9.9.9.9")))).items.length, 0);
assert.equal((await qp(get(questionPath(id, good.title)))).status, 404);

await adm({ action: "setStatus", id, status: "approved" });
r = await J(await q(get("/api/questions"), ctx("9.9.9.9")));
assert.equal(r.items.length, 1);
assert.equal(r.items[0].answers[0].verified, true);
assert.equal(JSON.stringify(r).includes("0000"), false);
assert.equal("contact" in r.items[0], false);

// 5. Tìm kiếm không dấu & lọc theo chủ đề
assert.equal((await J(await q(get("/api/questions?q=" + encodeURIComponent("the cu tru vzp")), ctx("9.9.9.9")))).items.length, 1);
assert.equal((await J(await q(get("/api/questions?category=" + encodeURIComponent("ČSSZ & VZP")), ctx("9.9.9.9")))).items.length, 1);
assert.equal((await J(await q(get("/api/questions?category=" + encodeURIComponent("Khác")), ctx("9.9.9.9")))).items.length, 0);

// 6. Trang riêng /hoi-dap/* (SSR, OG, CSP, noindex, canonical 301, không lộ liên lạc)
const pageRes = await qp(get(questionPath(id, good.title)));
const html = await pageRes.text();
assert.equal(pageRes.status, 200);
assert.match(pageRes.headers.get("x-robots-tag"), /noindex/);
assert.match(pageRes.headers.get("content-security-policy"), /script-src 'self'/);
assert.ok(html.includes('property="og:title"') && html.includes("Đã kiểm chứng") && !html.includes("0000"));
assert.equal((await qp(get(`/hoi-dap/${id}-sai-slug`))).status, 301);

// 7. Sửa, xoá câu trả lời, xoá câu hỏi + 12-month deleteOld với kiểm tra xung đột 409
assert.equal((await adm({ action: "addAnswer", question_id: id, body: "x", source_url: "javascript:alert(1)" })).s, 400);
assert.equal((await adm({ action: "updateQuestion", id, category: "Bác sĩ & y tế", title: "Tiêu đề đã sửa <script>", body: "Nội dung đã sửa xong.", display_name: "Lan" })).ok, true);
const pageEsc = await (await qp(get(questionPath(id, "Tiêu đề đã sửa <script>")))).text();
assert.ok(!pageEsc.includes("<script>") && pageEsc.includes("&lt;script&gt;"));

await sql`update answers set created_at = now() - interval '13 months' where question_id = ${id}::bigint`;
assert.equal((await adm({ action: "deleteOld", expected: 0 })).s, 409);
const delOld = await adm({ action: "deleteOld", expected: 1 });
assert.equal(delOld.ok, true); assert.equal(delOld.deleted, 1);
const left = await sql`select count(*)::int as n from question_contacts where question_id = ${id}::bigint`;
assert.equal(left[0].n, 0);

// 8. Chặn brute-force đăng nhập & thiếu ADMIN_PASSWORD
for (let i = 0; i < 8; i++) await a(post("/api/admin", { action: "login", password: "bad" + i }), ctx("6.6.6.6"));
assert.equal((await J(await a(post("/api/admin", { action: "login", password: "correct-horse-battery" }), ctx("6.6.6.6")))).s, 429);
delete process.env.ADMIN_PASSWORD;
assert.equal((await J(await a(post("/api/admin", { action: "login", password: "" }), ctx("7.7.7.7")))).s, 500);

console.log("CORE V1 TESTS PASSED");
