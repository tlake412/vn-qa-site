import fs from "node:fs";
import assert from "node:assert/strict";
process.env.DATABASE_URL = "postgres://fake";
process.env.ADMIN_PASSWORD = "correct-horse-battery";

const { neon } = await import("@neondatabase/serverless");
await neon().exec(fs.readFileSync("schema.sql", "utf8"));
await neon().exec(fs.readFileSync("schema.sql", "utf8")); // chạy lại phải an toàn

const q = (await import("./netlify/functions/questions.js")).default;
const a = (await import("./netlify/functions/admin.js")).default;
const URL0 = "https://site.test";
const ctx = (ip) => ({ ip });
const post = (path, body, ip = "1.1.1.1", headers = {}) =>
  new Request(URL0 + path, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) });
const get = (path) => new Request(URL0 + path);
const J = async (r) => ({ s: r.status, ...(await r.json()) });

const good = { category: "Visa & pobyt", title: "Gia hạn thẻ cư trú khi nào?", body: "Thẻ của tôi hết hạn tháng sau, phải làm gì?",
  display_name: "", contact: "Zalo 0000 000 000", consent: true, website: "" };

let r;
// 1. Gửi câu hỏi hợp lệ
r = await J(await q(post("/api/questions", good), ctx("1.1.1.1"))); assert.equal(r.s, 200); assert.equal(r.ok, true);
// 2. Chưa duyệt → feed công khai trống
r = await J(await q(get("/api/questions"), ctx("9.9.9.9"))); assert.equal(r.items.length, 0);
// 3. Thiếu consent / honeypot / thiếu trường / link rác
r = await J(await q(post("/api/questions", { ...good, consent: false }), ctx("2.2.2.2"))); assert.equal(r.s, 400);
r = await J(await q(post("/api/questions", { ...good, website: "spam.com" }), ctx("3.3.3.3"))); assert.equal(r.s, 200);
r = await J(await q(post("/api/questions", { ...good, category: "Hack" }), ctx("2.2.2.2"))); assert.equal(r.s, 400);
r = await J(await q(post("/api/questions", { ...good, body: "http://a.com http://b.com http://c.com" }), ctx("2.2.2.2"))); assert.equal(r.s, 400);
r = await J(await q(post("/api/questions", good, "x", { origin: "https://evil.test" }), ctx("2.2.2.2"))); assert.equal(r.s, 403);
// 4. Rate limit: IP 1.1.1.1 đã gửi 1, gửi thêm 2 OK, lần 4 bị chặn
for (let i = 0; i < 2; i++) assert.equal((await J(await q(post("/api/questions", good), ctx("1.1.1.1")))).s, 200);
r = await J(await q(post("/api/questions", good), ctx("1.1.1.1"))); assert.equal(r.s, 429);

// 5. Admin: sai mật khẩu, thiếu token
r = await J(await a(post("/api/admin", { action: "login", password: "nope" }), ctx("5.5.5.5"))); assert.equal(r.s, 401);
r = await J(await a(post("/api/admin", { action: "list" }), ctx("5.5.5.5"))); assert.equal(r.s, 401);
r = await J(await a(post("/api/admin", { action: "login", password: "correct-horse-battery" }), ctx("5.5.5.5"))); assert.ok(r.token);
const T = { authorization: "Bearer " + r.token };
const adm = async (body) => J(await a(post("/api/admin", body, "", T), ctx("5.5.5.5")));
r = await a(post("/api/admin", { action: "list" }, "", { authorization: "Bearer " + r.token.slice(0, -2) + "xx" }), ctx("5.5.5.5")); assert.equal(r.status, 401);

// 6. Admin thấy liên lạc; tên mặc định "Ẩn danh"
let list = (await adm({ action: "list" })).items;
assert.equal(list.length, 3); assert.equal(list[0].display_name, "Ẩn danh"); assert.equal(list[0].status, "pending");
assert.equal(list[0].contact, "Zalo 0000 000 000");
const id = list[0].id;

// 7. Thêm câu trả lời khi còn pending → vẫn ẩn
r = await adm({ action: "addAnswer", question_id: id, body: "Nộp trước hạn 120 ngày.", source_url: "https://example.cz/x", verified: true }); assert.equal(r.ok, true);
r = await J(await q(get("/api/questions"), ctx("9.9.9.9"))); assert.equal(r.items.length, 0);
assert.equal((await adm({ action: "list" })).items.find((x) => x.id === id).status, "pending");
// 8. Duyệt → thành answered, hiện công khai kèm huy hiệu/nguồn, KHÔNG có contact
await adm({ action: "setStatus", id, status: "approved" });
r = await J(await q(get("/api/questions"), ctx("9.9.9.9")));
assert.equal(r.items.length, 1); assert.equal(r.items[0].answers[0].verified, true);
assert.equal(r.items[0].answers[0].source_url, "https://example.cz/x");
assert.equal(JSON.stringify(r).includes("0000"), false); assert.equal("contact" in r.items[0], false);
assert.equal((await adm({ action: "list" })).items.find((x) => x.id === id).status, "answered");
// 9. Lọc theo chủ đề
r = await J(await q(get("/api/questions?category=" + encodeURIComponent("Khác")), ctx("9.9.9.9"))); assert.equal(r.items.length, 0);
r = await J(await q(get("/api/questions?category=" + encodeURIComponent("Visa & pobyt")), ctx("9.9.9.9"))); assert.equal(r.items.length, 1);
// 10. Link nguồn xấu bị từ chối
r = await adm({ action: "addAnswer", question_id: id, body: "x", source_url: "javascript:alert(1)" }); assert.equal(r.s, 400);
// 11. Sửa câu hỏi
r = await adm({ action: "updateQuestion", id, category: "Tài chính", title: "Tiêu đề đã sửa", body: "Nội dung đã sửa xong.", display_name: "Lan" }); assert.equal(r.ok, true);
// 12. Xóa câu trả lời cuối → về approved
const ans = (await adm({ action: "list" })).items.find((x) => x.id === id).answers[0];
await adm({ action: "deleteAnswer", id: ans.id });
assert.equal((await adm({ action: "list" })).items.find((x) => x.id === id).status, "approved");
// 13. Xóa câu hỏi → xóa luôn liên lạc
await adm({ action: "deleteQuestion", id });
const left = await neon()`select count(*)::int n from question_contacts where question_id = ${id}::bigint`;
assert.equal(left[0].n, 1 - 1);
// 14. Brute-force đăng nhập bị chặn sau 8 lần sai
for (let i = 0; i < 8; i++) await a(post("/api/admin", { action: "login", password: "bad" + i }), ctx("6.6.6.6"));
r = await J(await a(post("/api/admin", { action: "login", password: "correct-horse-battery" }), ctx("6.6.6.6"))); assert.equal(r.s, 429);
// 15. Chưa cài ADMIN_PASSWORD
delete process.env.ADMIN_PASSWORD;
r = await J(await a(post("/api/admin", { action: "login", password: "" }), ctx("7.7.7.7"))); assert.equal(r.s, 500);
console.log("ALL TESTS PASSED");
