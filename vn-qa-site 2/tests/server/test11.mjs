// Trang chủ mới: lượt xem ẩn danh + /api/home
import fs from "node:fs"; import assert from "node:assert/strict";
process.env.DATABASE_URL = "postgres://fake"; process.env.ADMIN_PASSWORD = "pw";
const { neon } = await import("@neondatabase/serverless");
const sql = neon(); await sql.exec(fs.readFileSync("schema.sql", "utf8")); await sql.exec(fs.readFileSync("schema.sql", "utf8")); // chạy lại được
const qp = (await import("./netlify/functions/question-page.js")).default;
const home = (await import("./netlify/functions/home.js")).default;
const { questionPath } = await import("./netlify/functions/lib/shared.js");
const mk = async (cat, title, status) => { const r = await sql`insert into questions (category,title,body,display_name,status) values (${cat},${title},'Nội dung câu hỏi đủ dài','Ẩn danh',${status}) returning id`; if (status === 'answered') await sql`insert into answers (question_id, body, verified) values (${r[0].id}, 'Trả lời', false)`; return r[0].id; };
const a = await mk('Visa & pobyt', 'Câu A về thẻ cư trú', 'answered'), b = await mk('Visa & pobyt', 'Câu B về thẻ cư trú', 'answered');
const pend = await mk('Visa & pobyt', 'Câu chờ duyệt C', 'pending'), appr = await mk('Thuế & EET', 'Câu đã duyệt chưa trả lời D', 'approved');
const get = (id, title, ip, ua = "Mozilla/5.0 (Linux; Android 11) Chrome/120") => qp(new Request("https://s.test" + questionPath(id, title), { headers: { "user-agent": ua, "x-forwarded-for": ip } }), { ip });
const views = async (id) => (await sql`select views from questions where id=${id}`)[0].views;
assert.equal(await views(a), 0);
assert.equal((await get(a, 'Câu A về thẻ cư trú', '1.1.1.1')).status, 200); assert.equal(await views(a), 1);
await get(a, 'Câu A về thẻ cư trú', '1.1.1.1'); assert.equal(await views(a), 1, "cùng người trong 24h chỉ tính 1");
await get(a, 'Câu A về thẻ cư trú', '2.2.2.2'); assert.equal(await views(a), 2, "người khác tính thêm");
await get(a, 'Câu A về thẻ cư trú', '3.3.3.3', 'Googlebot/2.1'); await get(a, 'Câu A về thẻ cư trú', '4.4.4.4', 'facebookexternalhit/1.1'); assert.equal(await views(a), 2, "robot không tính");
const r301 = await get(a, 'tieu-de-sai', '5.5.5.5'); assert.equal(await views(a), 2, "chuyển hướng không tính");
assert.equal((await qp(new Request("https://s.test" + questionPath(pend, 'Câu chờ duyệt C')), { ip: '6.6.6.6' })).status, 404); assert.equal(await views(pend), 0, "câu chưa trả lời không có trang, không tính");
// Không lưu gì ngoài số nguyên: rate_events chỉ có ip_hash (băm), không có IP thô
const ev = await sql`select kind, ip_hash from rate_events where kind like 'view:%'`; assert.ok(ev.length >= 2 && ev.every(e => /^[0-9a-f]{20,}$/.test(e.ip_hash) && !e.ip_hash.includes('.')), "chỉ lưu băm");
for (let i = 0; i < 5; i++) await get(b, 'Câu B về thẻ cư trú', '9.9.9.' + i); assert.equal(await views(b), 5);

const res = await home(new Request("https://s.test/api/home")); assert.equal(res.status, 200); assert.equal(res.headers.get("cache-control"), "public, max-age=60");
const d = await res.json();
assert.deepEqual(d.top.map(x => x.id), [b, a], "xếp theo lượt xem giảm dần"); assert.equal(d.top[0].views, 5);
assert.ok(!JSON.stringify(d).includes('Câu chờ duyệt C') && !JSON.stringify(d).includes('chưa trả lời D'), "chỉ câu đã trả lời");
assert.deepEqual(d.sections.map(s => s.category), ["Visa & pobyt", "Thuế & EET", "Tài chính", "Vé máy bay", "Khác"]);
assert.equal(d.sections[0].items.length, 2); assert.equal(d.sections[1].items.length, 0);
assert.ok(d.top[0].url.startsWith('/hoi-dap/') && !('body' in d.top[0]) && !('contact' in d.top[0]));
// 5 mới nhất mỗi mục + top 10
for (let i = 0; i < 12; i++) await mk('Tài chính', 'Câu tài chính số ' + i + ' nội dung', 'answered');
const d2 = await (await home(new Request("https://s.test/api/home"))).json();
assert.equal(d2.sections[2].items.length, 5); assert.equal(d2.top.length, 10);
assert.ok(d2.sections[2].items[0].title.endsWith('11 nội dung'), "mới nhất trước");
assert.equal((await home(new Request("https://s.test/api/home", { method: "POST" }))).status, 405);
console.log("HOME (VIEWS + API) TESTS PASSED");
