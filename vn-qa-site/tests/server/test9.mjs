import fs from "node:fs";
import assert from "node:assert/strict";
process.env.DATABASE_URL = "postgres://fake";
process.env.ADMIN_PASSWORD = "correct-horse-battery";
const { neon } = await import("@neondatabase/serverless");
const sql = neon();
await sql.exec(fs.readFileSync("schema.sql", "utf8"));
await sql.exec(fs.readFileSync("schema.sql", "utf8"));
const post = (await import("./netlify/functions/listing.js")).default;
const board = (await import("./netlify/functions/board-page.js")).default;
const admin = (await import("./netlify/functions/admin.js")).default;
const list = (await import("./netlify/functions/questions.js")).default;
const B = "https://site.test";
const J = async (r) => ({ s: r.status, ...(await r.json()) });
const send = (b, ip = "1.1.1.1", headers = {}) => post(new Request(B + "/api/listing", { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(b) }), { ip });
const page = async (path) => { const r = await board(new Request(B + path)); return { r, html: await r.text() }; };
const count = async () => (await sql`select count(*)::int n from listings`)[0].n;

const job = { kind: "job", category: "nails", city: "Cheb", title: "Tuyển thợ nail ở Cheb", body: "Cần thợ nail có kinh nghiệm, làm full-time.",
  band: "35_50k", amount_text: "tip tốt", has_housing: true, contact: "ZALO-JOB-111", consent: true, website: "" };
const room = { kind: "housing", category: "room", city: "Praha", title: "Cho thuê phòng gần metro", body: "Phòng 15m2, đầy đủ nội thất, gần trạm metro.",
  band: "8_15k", amount_text: "9.500 Kč", contact: "ZALO-ROOM-222", consent: true, website: "" };

// ---- Gửi tin: hợp lệ → pending ----
assert.equal((await J(await send(job))).ok, true);
assert.equal((await J(await send(room, "1.1.1.2"))).ok, true);
let rows = await sql`select kind, status, approved_at, has_housing, tags from listings order by id`;
assert.deepEqual(rows.map((r) => r.status), ["pending", "pending"]); assert.ok(rows.every((r) => r.approved_at === null));
assert.equal(rows[0].has_housing, true); assert.equal(rows[1].has_housing, false);
assert.ok(rows[0].tags.includes("Cheb") && rows[0].tags.includes("tìm việc"));

// ---- Chưa duyệt → KHÔNG hiện, liên hệ không lộ ----
for (const p of ["/viec-lam", "/nha-o", "/viec-lam?q=cheb"]) {
  const { r, html } = await page(p);
  assert.equal(r.status, 200); assert.ok(!html.includes("ZALO-JOB-111") && !html.includes("ZALO-ROOM-222") && !html.includes("Tuyển thợ nail"));
}

// ---- Từ chối dữ liệu xấu ----
const bad = async (patch, status = 400, ip = "2.2.2.2", base = job) => { const b = await count(); const r = await send({ ...base, ...patch }, ip); assert.equal(r.status, status, JSON.stringify(patch)); assert.equal(await count(), b); };
await bad({ kind: "x" }); await bad({ kind: "__proto__" }); await bad({ consent: false }); await bad({ category: "room" });   // room không thuộc bảng việc làm
await bad({ city: "Hanoi" }); await bad({ band: "under_8k" }); await bad({ title: "abc" }); await bad({ title: "x".repeat(101) });
await bad({ body: "ngắn" }); await bad({ body: "x".repeat(1501) }); await bad({ amount_text: "x".repeat(41) });
await bad({ contact: "" }); await bad({ contact: "ab" }); await bad({ body: "http://a.com http://b.com http://c.com" });
await bad({ category: "nails" }, 400, "2.2.2.2", room);
{ const b = await count(); assert.equal((await send({ ...job, website: "spam" }, "3.3.3.3")).status, 200); assert.equal(await count(), b); }
assert.equal((await send(job, "x", { origin: "https://evil.test" })).status, 403);
assert.equal((await post(new Request(B + "/api/listing"), { ip: "1.1.1.1" })).status, 405);
{ // has_housing chỉ áp dụng cho việc làm
  assert.equal((await send({ ...room, has_housing: true }, "4.4.4.4")).status, 200);
  assert.equal((await sql`select has_housing from listings order by id desc limit 1`)[0].has_housing, false);
}
// rate limit: 3/giờ/IP
for (let i = 0; i < 3; i++) assert.equal((await send(job, "9.9.9.9")).status, 200);
assert.equal((await send(job, "9.9.9.9")).status, 429);

// ---- Admin ----
const ap = (b, h = {}) => admin(new Request(B + "/api/admin", { method: "POST", headers: { "content-type": "application/json", ...h }, body: JSON.stringify(b) }), { ip: "7.7.7.7" });
assert.equal((await ap({ action: "listListings" })).status, 401);
for (const a of ["approveListing", "fillListing", "deleteListing"]) assert.equal((await ap({ action: a, id: 1 })).status, 401);
const tok = (await J(await ap({ action: "login", password: "correct-horse-battery" }))).token;
const adm = async (b) => J(await ap(b, { authorization: "Bearer " + tok }));
let items = (await adm({ action: "listListings" })).items;
const J1 = items.find((x) => x.contact === "ZALO-JOB-111"), R1 = items.find((x) => x.contact === "ZALO-ROOM-222");
assert.equal(J1.status, "pending"); assert.equal(J1.category_label, "Nails"); assert.equal(J1.band_label, "35\u00A0000 – 50\u00A0000\u00A0Kč/tháng");
assert.equal(items[0].status, "pending"); // chờ duyệt lên đầu

// Duyệt → hiện công khai, kèm liên hệ
await adm({ action: "approveListing", id: J1.id }); await adm({ action: "approveListing", id: R1.id });
let w = await page("/viec-lam"); assert.ok(w.html.includes("Tuyển thợ nail ở Cheb") && w.html.includes("ZALO-JOB-111") && w.html.includes("Có chỗ ở") && w.html.includes("còn 30 ngày"));
assert.ok(!w.html.includes("Cho thuê phòng") && !w.html.includes("ZALO-ROOM-222"));   // phòng ở bảng nhà ở, không ở bảng việc làm
let h = await page("/nha-o"); assert.ok(h.html.includes("Cho thuê phòng gần metro") && h.html.includes("ZALO-ROOM-222") && !h.html.includes("Tuyển thợ nail"));
assert.equal(w.r.headers.get("x-robots-tag"), "noindex, nofollow"); assert.ok(w.html.includes('name="robots"'));
assert.ok(w.html.includes("Luật, phí và hạn nộp vui lòng kiểm tra lại với văn phòng.") && w.html.includes('<script src="/board.js" defer>'));
// không rò rỉ sang API hỏi đáp / tìm kiếm câu hỏi
assert.ok(!(await (await list(new Request(B + "/api/questions?q=ZALO-JOB"), { ip: "1.1.1.1" })).text()).includes("ZALO-JOB"));

// ---- Tìm kiếm không dấu + bộ lọc ----
const has = async (path, ...yes) => { const { html } = await page(path); for (const y of yes) assert.ok(html.includes(y), path + " thiếu " + y); return html; };
const lacks = async (path, ...no) => { const { html } = await page(path); for (const n of no) assert.ok(!html.includes(n), path + " không được có " + n); };
await has("/viec-lam?q=tim+viec+cheb", "Tuyển thợ nail ở Cheb");           // ví dụ của bạn
await has("/viec-lam?q=" + encodeURIComponent("tìm việc Cheb"), "Tuyển thợ nail ở Cheb");
await has("/viec-lam?q=viec+lam+nails", "Tuyển thợ nail ở Cheb");           // theo nhãn danh mục
await has("/viec-lam?q=co+cho+o", "Tuyển thợ nail ở Cheb");                // "có chỗ ở"
await has("/nha-o?q=thue+phong+praha", "Cho thuê phòng gần metro");          // ví dụ của bạn
await lacks("/viec-lam?q=thue+phong+praha", "Tuyển thợ nail");
await lacks("/viec-lam?q=tim+viec+praha", "Tuyển thợ nail");                // sai thành phố
await has("/viec-lam?city=Cheb", "Tuyển thợ nail"); await lacks("/viec-lam?city=Brno", "Tuyển thợ nail");
await has("/viec-lam?category=nails", "Tuyển thợ nail"); await lacks("/viec-lam?category=gastro", "Tuyển thợ nail");
await has("/viec-lam?band=35_50k", "Tuyển thợ nail"); await lacks("/viec-lam?band=under_25k", "Tuyển thợ nail");
await has("/viec-lam?acc=1", "Tuyển thợ nail");
await lacks("/viec-lam?q=%25", "Tuyển thợ nail");                            // ký tự đặc biệt không khớp tất cả
await has("/viec-lam?city=Hack&band=zzz&category=zzz&acc=zzz&offset=abc", "Tuyển thợ nail"); // tham số lạ bị bỏ qua
await lacks("/viec-lam?q=" + "a".repeat(500), "Tuyển thợ nail");

// ---- Hết hạn sau 30 ngày kể từ lúc duyệt ----
await sql`update listings set approved_at = now() - interval '29 days' where id = ${J1.id}::bigint`;
await has("/viec-lam", "Tuyển thợ nail ở Cheb", "còn 1 ngày");
await sql`update listings set approved_at = now() - interval '31 days' where id = ${J1.id}::bigint`;
await lacks("/viec-lam", "Tuyển thợ nail", "ZALO-JOB-111");
items = (await adm({ action: "listListings" })).items; const j = items.find((x) => x.id === J1.id); assert.equal(j.is_live, false); assert.equal(j.days_left, 0);
// Gia hạn = duyệt lại → hiện 30 ngày nữa
await adm({ action: "approveListing", id: J1.id }); await has("/viec-lam", "Tuyển thợ nail ở Cheb", "còn 30 ngày");
// 1 cú nhấp "Đã tuyển / Ẩn"
await adm({ action: "fillListing", id: J1.id }); await lacks("/viec-lam", "Tuyển thợ nail", "ZALO-JOB-111");
assert.equal((await adm({ action: "listListings" })).items.find((x) => x.id === J1.id).status, "filled");

// ---- XSS ----
assert.equal((await send({ ...job, title: "<script>alert(1)</script> Cần người", body: '"><img src=x onerror=alert(1)> nội dung dài', contact: "<b>zalo</b>" }, "8.8.8.8")).status, 200);
const X = (await adm({ action: "listListings" })).items.find((x) => x.title.includes("<script>"));
await adm({ action: "approveListing", id: X.id });
{ const { html } = await page("/viec-lam"); assert.ok(!html.includes("<script>alert") && !html.includes("<img src=x") && !html.includes("<b>zalo</b>") && html.includes("&lt;script&gt;")); }

// ---- Sửa / xoá / xoá cũ ----
assert.equal((await adm({ action: "updateListing", id: X.id, title: "abc", body: "nội dung đủ dài" })).s, 400);
assert.equal((await adm({ action: "updateListing", id: X.id, title: "Tiêu đề đã sửa lại", body: "Nội dung đã che số giấy tờ." })).ok, true);
await has("/viec-lam", "Tiêu đề đã sửa lại"); await has("/viec-lam?q=tieu+de+da+sua", "Tiêu đề đã sửa lại");
const n0 = await count(); await adm({ action: "deleteListing", id: X.id }); assert.equal(await count(), n0 - 1);
for (let i = 0; i < 2; i++) await sql`insert into listings (kind,category,city,title,body,band,contact,created_at) values ('job','nails','Cheb','Tin cũ hơn 12 tháng','Nội dung tin cũ đủ dài','negotiable','old-contact', now() - interval '13 months')`;
const nb = await count();
assert.equal((await adm({ action: "deleteOldListings", expected: 9 })).s, 409); assert.equal((await adm({ action: "deleteOldListings" })).s, 400); assert.equal(await count(), nb);
assert.equal((await adm({ action: "deleteOldListings", expected: 2 })).deleted, 2); assert.equal(await count(), nb - 2);
assert.equal((await ap({ action: "deleteOldListings", expected: 0 })).status, 401);

// ---- Phân trang ----
await sql.exec("delete from listings");
for (let i = 1; i <= 12; i++) await sql`insert into listings (kind,category,city,title,body,band,contact,tags,status,approved_at) values ('housing','room','Brno', ${"Phòng số " + String(i).padStart(2, "0") + " cho thuê"}, 'Nội dung phòng đủ dài', 'negotiable', 'ccc', 'Brno', 'approved', now() - make_interval(mins => ${i}::int))`;
const p1 = await page("/nha-o"); assert.ok(p1.html.includes("Phòng số 01") && p1.html.includes("Phòng số 10") && !p1.html.includes("Phòng số 11"));
assert.ok(p1.html.includes("offset=10"));
const p2 = await page("/nha-o?offset=10"); assert.ok(p2.html.includes("Phòng số 11") && p2.html.includes("Phòng số 12") && !p2.html.includes("Phòng số 01") && !p2.html.includes("Xem thêm"));
// đường dẫn lạ → 404; POST → 404
assert.equal((await board(new Request(B + "/khac"))).status, 404);
assert.equal((await board(new Request(B + "/viec-lam", { method: "POST", body: "{}" }))).status, 404);
// SITE_INDEXING=on bỏ noindex
process.env.SITE_INDEXING = "on"; assert.equal((await page("/nha-o")).r.headers.get("x-robots-tag"), null); delete process.env.SITE_INDEXING;

console.log("SLICE 2 (BOARD) TESTS PASSED");
