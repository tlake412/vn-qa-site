import fs from "node:fs";
import assert from "node:assert/strict";
process.env.DATABASE_URL = "postgres://fake";
process.env.ADMIN_PASSWORD = "correct-horse-battery";
const { neon } = await import("@neondatabase/serverless");
await neon().exec(fs.readFileSync("schema.sql", "utf8"));
const dl = (await import("./netlify/functions/deadlines.js")).default;
const a = (await import("./netlify/functions/admin.js")).default;
const B = "https://site.test";
const post = (body, headers = {}) => new Request(B + "/api/admin", { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) });
const J = async (r) => ({ s: r.status, ...(await r.json()) });
const ctx = { ip: "8.8.8.8" };
const tok = (await J(await a(post({ action: "login", password: "correct-horse-battery" }), ctx))).token;
const adm = async (b) => J(await a(post(b, { authorization: "Bearer " + tok }), ctx));
const pub = async () => J(await dl(new Request(B + "/api/deadlines"), ctx));
let r;

// Ban đầu trống
assert.deepEqual((await pub()).items, []);
// Không đăng nhập thì không thêm được
r = await J(await a(post({ action: "addDeadline", title: "abc", due_date: "2099-01-01" }), ctx)); assert.equal(r.s, 401);
// Validate
assert.equal((await adm({ action: "addDeadline", title: "Hạn thử", due_date: "2099-02-30" })).s, 400);
assert.equal((await adm({ action: "addDeadline", title: "Hạn thử", due_date: "abc" })).s, 400);
assert.equal((await adm({ action: "addDeadline", title: "ab", due_date: "2099-01-01" })).s, 400);
assert.equal((await adm({ action: "addDeadline", title: "Hạn thử", due_date: "2099-01-01", source_url: "javascript:alert(1)" })).s, 400);
// Thêm: một hạn tương lai, một hạn đã qua
assert.equal((await adm({ action: "addDeadline", title: "Hạn tương lai", due_date: "2099-05-01", note: "ghi chú", source_url: "https://example.cz/a" })).ok, true);
assert.equal((await adm({ action: "addDeadline", title: "Hạn tương lai gần", due_date: "2098-01-01" })).ok, true);
assert.equal((await adm({ action: "addDeadline", title: "Hạn đã qua", due_date: "2000-01-01" })).ok, true);
// Công khai: chỉ hạn chưa qua, xếp theo ngày, due_date là chuỗi YYYY-MM-DD
r = await pub(); assert.equal(r.items.length, 2);
assert.equal(r.items[0].title, "Hạn tương lai gần"); assert.equal(r.items[1].due_date, "2099-05-01");
assert.equal(r.items[1].source_url, "https://example.cz/a");
// Admin thấy cả hạn đã qua
const all = (await adm({ action: "listDeadlines" })).items; assert.equal(all.length, 3);
// Sửa + xóa
const id = all.find((x) => x.title === "Hạn tương lai").id;
assert.equal((await adm({ action: "updateDeadline", id, title: "Đã sửa", due_date: "2099-06-01", note: "", source_url: "" })).ok, true);
assert.equal((await pub()).items.find((x) => x.title === "Đã sửa").note, null);
await adm({ action: "deleteDeadline", id });
assert.equal((await pub()).items.length, 1);
// POST vào API công khai bị từ chối
r = await J(await dl(new Request(B + "/api/deadlines", { method: "POST", body: "{}" }), ctx)); assert.equal(r.s, 405);
console.log("DEADLINE TESTS PASSED");
