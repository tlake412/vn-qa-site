import fs from "node:fs";
import assert from "node:assert/strict";
process.env.DATABASE_URL = "postgres://fake";
process.env.ADMIN_PASSWORD = "correct-horse-battery";
const { neon } = await import("@neondatabase/serverless");
const sql = neon();
await sql.exec(fs.readFileSync("schema.sql", "utf8"));
await sql.exec(fs.readFileSync("schema.sql", "utf8")); // chạy lại an toàn (có ALTER ... if not exists)
const admin = (await import("./netlify/functions/admin.js")).default;
const B = "https://site.test";
const ap = (b, h = {}) => admin(new Request(B + "/api/admin", { method: "POST", headers: { "content-type": "application/json", ...h }, body: JSON.stringify(b) }), { ip: "7.7.7.7" });
const J = async (r) => ({ s: r.status, ...(await r.json()) });
assert.equal((await ap({ action: "stats" })).status, 401);
const tok = (await J(await ap({ action: "login", password: "correct-horse-battery" }))).token;
const adm = async (b) => J(await ap(b, { authorization: "Bearer " + tok }));

async function mk(cat, title, status, hoursAgo, { imported = false, ans = null } = {}) {
  const [{ id }] = await sql`insert into questions (category,title,body,status,is_imported,created_at)
    values (${cat},${title},'Nội dung câu hỏi đủ dài.',${status},${imported}, now() - make_interval(hours => ${hoursAgo}::int)) returning id`;
  if (ans) await sql`insert into answers (question_id, body, verified, verified_at)
    values (${id}::bigint, 'tl', ${ans.verified}, case when ${ans.afterH}::int is null then null else (now() - make_interval(hours => ${hoursAgo}::int)) + make_interval(hours => ${ans.afterH ?? 0}::int) end)`;
  return id;
}
await mk("Visa & pobyt", "Visa câu một", "answered", 10, { ans: { verified: true, afterH: 2 } });
await mk("Visa & pobyt", "Visa câu hai", "answered", 100, { ans: { verified: true, afterH: 6 } });
await mk("Visa & pobyt", "Visa câu ba cũ", "answered", 50, { ans: { verified: true, afterH: null } });   // đã kiểm chứng nhưng không có verified_at
await mk("Tài chính", "Tài chính câu một", "answered", 5, { ans: { verified: false, afterH: null } });
await mk("Khác", "Khác câu chờ duyệt", "pending", 30);
await mk("Vé máy bay", "Câu nhập mẫu cũ", "answered", 1000, { imported: true, ans: { verified: true, afterH: 1000 } }); // nhập mẫu: không tính

const s = await adm({ action: "stats" });
assert.equal(s.s, 200);
assert.deepEqual(s.overall, { n: 2, avg_h: 4, med_h: 4 });                       // (2h + 6h)/2
const get = (c) => s.categories.find((x) => x.category === c);
assert.deepEqual(s.categories.map((x) => x.category), ["Visa & pobyt", "Thuế & EET", "Tài chính", "Vé máy bay", "Khác"]);
assert.deepEqual([get("Visa & pobyt").total, get("Visa & pobyt").verified, get("Visa & pobyt").checked_n, get("Visa & pobyt").avg_h], [3, 3, 2, 4]);
assert.deepEqual([get("Tài chính").total, get("Tài chính").verified, get("Tài chính").checked_n, get("Tài chính").avg_h], [1, 0, 0, null]);
assert.deepEqual([get("Khác").total, get("Khác").pending, get("Khác").published], [1, 1, 0]);
assert.deepEqual([get("Vé máy bay").total, get("Thuế & EET").total], [0, 0]);   // câu nhập mẫu không tính
assert.equal(s.imported, 1);
assert.equal(s.backlog.pending, 1); assert.equal(s.backlog.oldest_h, 30);

// verified_at do admin thao tác
await sql.exec("delete from answers; delete from questions;");
const [{ id: qid }] = await sql`insert into questions (category,title,body,status) values ('Khác','Câu hỏi thử nghiệm','Nội dung đủ dài ở đây.','approved') returning id`;
await adm({ action: "addAnswer", question_id: qid, body: "chưa kiểm chứng", verified: false });
await adm({ action: "addAnswer", question_id: qid, body: "đã kiểm chứng", verified: true });
let rows = await sql`select body, verified, verified_at from answers order by id`;
assert.equal(rows[0].verified_at, null); assert.ok(rows[1].verified_at);
const a0 = (await sql`select id from answers order by id`)[0].id, a1 = (await sql`select id from answers order by id`)[1].id;
await adm({ action: "updateAnswer", id: a0, body: "chưa kiểm chứng", verified: true });        // tick lần đầu → đặt giờ
let r0 = (await sql`select verified_at from answers where id=${a0}::bigint`)[0].verified_at; assert.ok(r0);
await new Promise((r) => setTimeout(r, 30));
await adm({ action: "updateAnswer", id: a0, body: "sửa chữ nhưng vẫn tick", verified: true });  // sửa tiếp → giữ nguyên giờ
assert.equal(+(await sql`select verified_at from answers where id=${a0}::bigint`)[0].verified_at, +r0);
await adm({ action: "updateAnswer", id: a1, body: "bỏ tick", verified: false });                // bỏ tick → xoá giờ
assert.equal((await sql`select verified_at from answers where id=${a1}::bigint`)[0].verified_at, null);
// nhập mẫu đánh dấu is_imported + không có verified_at
await adm({ action: "importQuestions", items: [{ category: "Khác", title: "Câu nhập mẫu số một", body: "Nội dung nhập mẫu đủ dài.", answer: "tl" }] });
const imp = (await sql`select q.is_imported, a.verified, a.verified_at from questions q join answers a on a.question_id=q.id where q.title='Câu nhập mẫu số một'`)[0];
assert.deepEqual([imp.is_imported, imp.verified, imp.verified_at], [true, false, null]);
const s2 = await adm({ action: "stats" }); assert.equal(s2.imported, 1); assert.equal(s2.categories.find((x) => x.category === "Khác").total, 1);
console.log("STATS TESTS PASSED");
