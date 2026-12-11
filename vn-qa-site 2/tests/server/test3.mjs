import fs from "node:fs";
import assert from "node:assert/strict";
process.env.DATABASE_URL = "postgres://fake";
process.env.ADMIN_PASSWORD = "correct-horse-battery";
const { neon } = await import("@neondatabase/serverless");
const sql = neon();
await sql.exec(fs.readFileSync("schema.sql", "utf8"));
const a = (await import("./netlify/functions/admin.js")).default;
const B = "https://site.test";
const post = (body, h = {}) => new Request(B + "/api/admin", { method: "POST", headers: { "content-type": "application/json", ...h }, body: JSON.stringify(body) });
const J = async (r) => ({ s: r.status, ...(await r.json()) });
const ctx = { ip: "8.8.4.4" };
const tok = (await J(await a(post({ action: "login", password: "correct-horse-battery" }), ctx))).token;
const adm = (b) => a(post(b, { authorization: "Bearer " + tok }), ctx).then(J);

// helper: tạo câu hỏi + (câu trả lời cách đây N tháng)
async function mk(title, status, monthsAgo = [], qMonths = 1) {
  const [{ id }] = await sql`insert into questions (category,title,body,status,created_at)
    values ('Khác', ${title}, 'Nội dung thử nghiệm dài', ${status}, now() - make_interval(months => ${qMonths}::int)) returning id`;
  await sql`insert into question_contacts (question_id, contact) values (${id}::bigint, 'contact-' || ${title}::text)`;
  for (const m of monthsAgo) await sql`insert into answers (question_id, body, created_at) values (${id}::bigint, 'tl', now() - make_interval(months => ${m}::int))`;
  return id;
}
const ids = {
  oldAnswered: await mk("Q-old-13", "answered", [13], 20),
  recent: await mk("Q-recent-11", "answered", [11], 20),
  mixed: await mk("Q-mixed-14-and-2", "answered", [14, 2], 20),
  unanswered: await mk("Q-unanswered-20", "approved", [], 20),
  oldPending: await mk("Q-old-pending", "pending", [15], 20),
};

// Chưa đăng nhập → 401
assert.equal((await J(await a(post({ action: "deleteOld", expected: 2 }), ctx))).s, 401);

// list: cờ is_old đúng
const items = (await adm({ action: "list" })).items;
const old = items.filter((q) => q.is_old).map((q) => q.title).sort();
assert.deepEqual(old, ["Q-old-13", "Q-old-pending"]);
assert.equal(items.find((q) => q.title === "Q-unanswered-20").is_old, false);   // chưa trả lời → không tính
assert.equal(items.find((q) => q.title === "Q-mixed-14-and-2").is_old, false);  // câu trả lời cuối còn mới
assert.ok(items.find((q) => q.title === "Q-old-13").last_answer_at);

// Sai số lượng xác nhận → 409, không xoá gì
let r = await adm({ action: "deleteOld", expected: 5 }); assert.equal(r.s, 409);
r = await adm({ action: "deleteOld" }); assert.equal(r.s, 400);
assert.equal((await adm({ action: "list" })).items.length, 5);

// Đúng số lượng → xoá đúng 2, kèm liên lạc + câu trả lời
r = await adm({ action: "deleteOld", expected: 2 }); assert.equal(r.ok, true); assert.equal(r.deleted, 2);
const left = (await adm({ action: "list" })).items.map((q) => q.title).sort();
assert.deepEqual(left, ["Q-mixed-14-and-2", "Q-recent-11", "Q-unanswered-20"]);
const [{ n: c }] = await sql`select count(*)::int n from question_contacts`; assert.equal(c, 3);
const [{ n: an }] = await sql`select count(*)::int n from answers`; assert.equal(an, 1 + 2);

// Chạy lại khi không còn gì → 0
r = await adm({ action: "deleteOld", expected: 0 }); assert.equal(r.deleted, 0);
console.log("OLD-DELETE TESTS PASSED");
