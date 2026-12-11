import fs from "node:fs";
import assert from "node:assert/strict";
process.env.DATABASE_URL = "postgres://fake";
process.env.ADMIN_PASSWORD = "correct-horse-battery";
const { neon } = await import("@neondatabase/serverless");
const sql = neon();
await sql.exec(fs.readFileSync("schema.sql", "utf8"));
const quoteApi = (await import("./netlify/functions/flight-quote.js")).default;
const admin = (await import("./netlify/functions/admin.js")).default;
const week = (await import("./netlify/functions/week-page.js")).default;
const qpage = (await import("./netlify/functions/question-page.js")).default;
const list = (await import("./netlify/functions/questions.js")).default;
const dl = (await import("./netlify/functions/deadlines.js")).default;
const { pragueToday, addDays } = await import("./netlify/functions/lib/shared.js");
const B = "https://site.test";
const J = async (r) => ({ s: r.status, ...(await r.json()) });
const today = pragueToday();

// ---- helpers ngày ----
assert.match(today, /^\d{4}-\d{2}-\d{2}$/);
assert.equal(addDays("2027-01-31", 1), "2027-02-01");
assert.equal(addDays("2027-03-01", -1), "2027-02-28");

// ================= BÁO GIÁ VÉ =================
const good = { origin: "Praha", destination: "Hà Nội", depart_date: addDays(today, 30), return_date: addDays(today, 60),
  adults: "2", children: "1", zalo: "ZALO-SECRET-777", consent: true, website: "" };
const post = (b, ip = "1.1.1.1", headers = {}) => quoteApi(new Request(B + "/api/flight-quote", { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(b) }), { ip });
const count = async () => (await sql`select count(*)::int n from flight_quotes`)[0].n;

assert.equal((await J(await post(good))).ok, true);
let row = (await sql`select * from flight_quotes`)[0];
assert.equal(row.status, "new"); assert.equal(row.adults, 2); assert.equal(row.children, 1); assert.equal(row.origin, "Praha");

const bad = async (patch, status = 400, ip = "2.2.2.2") => { const before = await count(); const r = await J(await post({ ...good, ...patch }, ip)); assert.equal(r.s, status, JSON.stringify(patch)); assert.equal(await count(), before, "không được lưu: " + JSON.stringify(patch)); };
await bad({ consent: false });
await bad({ origin: "P" });
await bad({ destination: "" });
await bad({ depart_date: addDays(today, -1) });                 // quá khứ
await bad({ depart_date: addDays(today, 600), return_date: "" }); // quá xa
await bad({ depart_date: "2027-02-30" });                       // ngày không có thật
await bad({ return_date: addDays(today, 10) });                 // về trước đi
await bad({ adults: "0" }); await bad({ adults: "10" }); await bad({ adults: "x" });
await bad({ children: "9" }); await bad({ children: "-1" });
await bad({ zalo: "" }); await bad({ zalo: "ab" });
// một chiều + con = 0 OK; honeypot: giả vờ OK nhưng không lưu
{ const b = await count(); assert.equal((await J(await post({ ...good, return_date: "", children: "" }, "3.3.3.3"))).ok, true); assert.equal(await count(), b + 1); }
{ const b = await count(); assert.equal((await J(await post({ ...good, website: "spam" }, "3.3.3.3"))).s, 200); assert.equal(await count(), b); }
assert.equal((await post(good, "x", { origin: "https://evil.test" })).status, 403);
assert.equal((await quoteApi(new Request(B + "/api/flight-quote"), { ip: "1.1.1.1" })).status, 405);
// rate limit: IP 9.9.9.9 gửi 3 lần OK, lần 4 bị chặn
for (let i = 0; i < 3; i++) assert.equal((await post(good, "9.9.9.9")).status, 200);
assert.equal((await post(good, "9.9.9.9")).status, 429);

// ---- Zalo/yêu cầu báo giá KHÔNG BAO GIỜ xuất hiện công khai ----
const [{ id: qa }] = await sql`insert into questions (category,title,body,status) values ('Vé máy bay','Vé đi Hà Nội mùa hè','Nội dung câu hỏi đủ dài.','answered') returning id`;
await sql`insert into answers (question_id, body, verified) values (${qa}::bigint, 'Trả lời mẫu', false)`;
const pubBlobs = [
  await (await list(new Request(B + "/api/questions"), { ip: "5.5.5.5" })).text(),
  await (await list(new Request(B + "/api/questions?q=ZALO-SECRET"), { ip: "5.5.5.5" })).text(),
  await (await qpage(new Request(B + `/hoi-dap/${qa}-ve-di-ha-noi-mua-he`))).text(),
  await (await week(new Request(B + "/tuan-nay"))).text(),
  await (await dl(new Request(B + "/api/deadlines"), { ip: "5.5.5.5" })).text(),
];
assert.ok(pubBlobs.every((t) => !t.includes("ZALO-SECRET")));
assert.deepEqual((await J(await list(new Request(B + "/api/questions?q=ZALO-SECRET"), { ip: "5.5.5.5" }))).items, []);

// ---- Admin ----
const ap = (b, h = {}) => admin(new Request(B + "/api/admin", { method: "POST", headers: { "content-type": "application/json", ...h }, body: JSON.stringify(b) }), { ip: "6.6.6.6" });
assert.equal((await ap({ action: "listQuotes" })).status, 401);
const tok = (await J(await ap({ action: "login", password: "correct-horse-battery" }))).token;
const adm = async (b) => J(await ap(b, { authorization: "Bearer " + tok }));
let qs = (await adm({ action: "listQuotes" })).items;
assert.equal(qs.length, await count()); assert.ok(qs.some((x) => x.zalo === "ZALO-SECRET-777"));
assert.equal(qs[0].depart_date, good.depart_date); assert.equal(qs.find((x) => x.return_date === null).children, 0);
// đánh dấu xong → xuống cuối danh sách
const first = qs[0].id; await adm({ action: "setQuoteStatus", id: first, status: "done" });
qs = (await adm({ action: "listQuotes" })).items; assert.equal(qs.find((x) => x.id === first).status, "done");
assert.equal(qs[qs.length - 1].status, "done"); assert.equal((await adm({ action: "setQuoteStatus", id: first, status: "x" })).s, 400);
// xoá 1 yêu cầu
const total = qs.length; await adm({ action: "deleteQuote", id: first }); assert.equal(await count(), total - 1);
// xoá cũ hơn 12 tháng: 2 yêu cầu cũ (13 tháng) bị xoá, phần còn lại giữ nguyên
for (let i = 0; i < 2; i++) await sql`insert into flight_quotes (origin,destination,depart_date,adults,zalo,created_at) values ('A1','B1', ${addDays(today, 5)}::date, 1, 'old-zalo', now() - interval '13 months')`;
await sql`insert into flight_quotes (origin,destination,depart_date,adults,zalo,created_at) values ('A2','B2', ${addDays(today, 5)}::date, 1, 'recent-zalo', now() - interval '11 months')`;
qs = (await adm({ action: "listQuotes" })).items;
assert.deepEqual(qs.filter((x) => x.is_old).map((x) => x.zalo), ["old-zalo", "old-zalo"]);
const beforeOld = await count();
assert.equal((await adm({ action: "deleteOldQuotes", expected: 5 })).s, 409);
assert.equal((await adm({ action: "deleteOldQuotes" })).s, 400);
assert.equal(await count(), beforeOld);
const del = await adm({ action: "deleteOldQuotes", expected: 2 }); assert.equal(del.deleted, 2);
assert.equal(await count(), beforeOld - 2);
assert.equal((await sql`select count(*)::int n from flight_quotes where zalo='recent-zalo'`)[0].n, 1);
assert.equal((await ap({ action: "deleteOldQuotes", expected: 0 })).status, 401);

// ================= CÂU HỎI TUẦN NÀY =================
await sql.exec("delete from answers; delete from questions;");
async function mk(title, status, { qDaysAgo = 0, aDaysAgo = null, aBody = "Trả lời", verified = false, body = "Nội dung câu hỏi đủ dài.", cat = "Khác" } = {}) {
  const [{ id }] = await sql`insert into questions (category,title,body,status,created_at) values (${cat},${title},${body},${status}, now() - make_interval(days => ${qDaysAgo}::int)) returning id`;
  if (aDaysAgo !== null) await sql`insert into answers (question_id, body, verified, created_at) values (${id}::bigint, ${aBody}, ${verified}, now() - make_interval(days => ${aDaysAgo}::int))`;
  return id;
}
const getWeek = async () => { const r = await week(new Request(B + "/tuan-nay")); return { r, html: await r.text() }; };

// trống
let w = await getWeek(); assert.equal(w.r.status, 200); assert.ok(w.html.includes("Tuần này chưa có câu hỏi mới"));

const A = await mk("Câu A đã trả lời mới", "answered", { aDaysAgo: 0, aBody: "Nội dung trả lời không kiểm chứng", verified: false });
const Bq = await mk("Câu B chờ trả lời", "approved");
const C = await mk("Câu C chưa duyệt", "pending");
const D = await mk("Câu D cũ", "answered", { qDaysAgo: 30, aDaysAgo: 30 });
const E = await mk("Câu E cũ nhưng mới có trả lời", "answered", { qDaysAgo: 30, aDaysAgo: 1 });
const F = await mk("<script>alert(1)</script> câu F", "answered", { aDaysAgo: 0, aBody: "<img src=x onerror=alert(1)>" });
const G = await mk("Câu G có nhiều trả lời", "answered", { aDaysAgo: 0, aBody: "Trả lời CHƯA kiểm chứng", verified: false });
await sql`insert into answers (question_id, body, verified) values (${G}::bigint, 'Trả lời ĐÃ kiểm chứng', true)`;

w = await getWeek();
const h = w.html;
assert.ok(h.includes("Câu A đã trả lời mới") && h.includes(`/hoi-dap/${A}-cau-a-da-tra-loi-moi`));
assert.ok(h.includes("Câu B chờ trả lời") && h.includes("Đang chờ câu trả lời") && !h.includes(`/hoi-dap/${Bq}-`));
assert.ok(!h.includes("Câu C chưa duyệt"), "pending không được hiện");
assert.ok(!h.includes("Câu D cũ"), "câu cũ không hiện");
assert.ok(h.includes("Câu E cũ nhưng mới có trả lời"), "câu cũ có trả lời mới thì hiện");
assert.ok(!h.includes("<script>alert") && !h.includes("<img src=x") && h.includes("&lt;script&gt;"));
assert.ok(h.includes("Trả lời ĐÃ kiểm chứng") && !h.includes("Trả lời CHƯA kiểm chứng"));  // ưu tiên câu trả lời đã kiểm chứng
assert.equal((h.match(/✔ Đã kiểm chứng/g) || []).length, 1);                              // huy hiệu chỉ cho câu G
assert.ok(h.includes("Câu hỏi tuần này") && h.includes('property="og:title"') && h.includes("canonical"));
assert.ok(h.includes("facebook.com/sharer/sharer.php?u=https%3A%2F%2Fsite.test%2Ftuan-nay"));
assert.ok(h.includes('data-share="native"') && h.includes('data-share="copy"') && h.includes('<script src="/share.js" defer>'));
assert.ok((h.match(/class="legal"/g) || []).length >= 4, "mỗi đoạn trích câu trả lời có dòng Luật, phí…");  // A, E, F, G có trả lời
assert.ok(h.includes("Luật, phí và hạn nộp vui lòng kiểm tra lại với văn phòng."));          // chân trang
assert.equal(w.r.headers.get("x-robots-tag"), "noindex, nofollow"); assert.ok(h.includes('name="robots"'));
assert.ok(!h.includes("<script>") || h.includes('src="/share.js"'));
assert.equal((await week(new Request(B + "/tuan-nay", { method: "POST", body: "{}" }))).status, 405);
process.env.SITE_INDEXING = "on"; w = await getWeek(); assert.equal(w.r.headers.get("x-robots-tag"), null); delete process.env.SITE_INDEXING;

// Trang câu hỏi cũng có nút chia sẻ (Facebook + Zalo/ứng dụng khác + sao chép)
const qp = await (await qpage(new Request(B + `/hoi-dap/${A}-cau-a-da-tra-loi-moi`))).text();
assert.ok(qp.includes("facebook.com/sharer/sharer.php?u=" + encodeURIComponent(`${B}/hoi-dap/${A}-cau-a-da-tra-loi-moi`)));
assert.ok(qp.includes('data-share="native"') && qp.includes(`data-url="${B}/hoi-dap/${A}-cau-a-da-tra-loi-moi"`));

console.log("MONTH 2 TESTS PASSED");
