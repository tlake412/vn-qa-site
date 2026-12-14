import fs from "node:fs";
import assert from "node:assert/strict";
process.env.DATABASE_URL = "postgres://fake";
process.env.ADMIN_PASSWORD = "correct-horse-battery";
const { neon } = await import("@neondatabase/serverless");
const sql = neon();
await sql.exec(fs.readFileSync("schema.sql", "utf8"));
await sql.exec(fs.readFileSync("schema.sql", "utf8")); // idempotent
const lead = (await import("./netlify/functions/lead.js")).default;
const admin = (await import("./netlify/functions/admin.js")).default;
const list = (await import("./netlify/functions/questions.js")).default;
const week = (await import("./netlify/functions/week-page.js")).default;
const { LEADS, validateLead, describeLead } = await import("./netlify/functions/lib/leads.js");
const { pragueToday } = await import("./netlify/functions/lib/shared.js");
const B = "https://site.test";
const J = async (r) => ({ s: r.status, ...(await r.json()) });
const today = pragueToday();
const ym = (n) => { const [y, m] = today.slice(0, 7).split("-").map(Number); const t = y * 12 + (m - 1) + n; return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`; };
const post = (b, ip = "1.1.1.1", headers = {}) => lead(new Request(B + "/api/lead", { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(b) }), { ip });
const count = async () => (await sql`select count(*)::int n from service_leads`)[0].n;

// ---- GET: chỉ cấu trúc form ----
const spec = await J(await lead(new Request(B + "/api/lead"), { ip: "1.1.1.1" }));
assert.deepEqual(Object.keys(spec.kinds), ["visa", "property", "tax"]);
assert.ok(JSON.stringify(spec).includes("Thăm thân") && JSON.stringify(spec).includes("OSVČ") && JSON.stringify(spec).includes("Vay Hypotéka"));
assert.equal(spec.kinds.visa.fields.length, 3); assert.equal(spec.kinds.property.fields.length, 3); assert.equal(spec.kinds.tax.fields.length, 2);
// không trường nào thu tên / hộ chiếu
const keys = Object.values(spec.kinds).flatMap((k) => k.fields.map((f) => f.key));
assert.ok(!keys.some((k) => /name|passport|ten|hochieu|birth|rodne/i.test(k)));

// ---- Dữ liệu hợp lệ cho từng phễu ----
const goods = {
  visa: { kind: "visa", visa_type: "family_reunion", arrival_month: ym(3), residence: "long_term", contact: "ZALO-SECRET-111", consent: true, website: "" },
  property: { kind: "property", goal: "mortgage", city: "Praha", budget: "4_6m", contact: "ZALO-SECRET-222", consent: true, website: "" },
  tax: { kind: "tax", profile: "osvc", service: "annual_return", contact: "ZALO-SECRET-333", consent: true, website: "" },
};
for (const [i, g] of Object.entries(goods)) assert.equal((await J(await post(g, "10.0.0." + i.length))).ok, true, i);
assert.equal(await count(), 3);
const rows = await sql`select kind, details, contact, status from service_leads order by id`;
assert.deepEqual(rows.map((r) => r.kind), ["visa", "property", "tax"]);
assert.ok(rows.every((r) => r.status === "new"));
const d0 = typeof rows[0].details === "string" ? JSON.parse(rows[0].details) : rows[0].details;
assert.deepEqual(d0, { visa_type: "family_reunion", arrival_month: ym(3), residence: "long_term" });

// ---- Từ chối dữ liệu xấu (và không lưu gì) ----
const bad = async (base, patch, status = 400, ip = "2.2.2.2") => {
  const before = await count(); const r = await J(await post({ ...goods[base], ...patch }, ip));
  assert.equal(r.s, status, base + JSON.stringify(patch)); assert.equal(await count(), before);
};
await bad("visa", { kind: "hack" }); await bad("visa", { kind: "__proto__" }); await bad("visa", { kind: "constructor" });
await bad("visa", { consent: false }); await bad("visa", { consent: "true" });
await bad("visa", { visa_type: "tourist" }); await bad("visa", { visa_type: "" });
await bad("visa", { arrival_month: ym(-1) });          // tháng đã qua
await bad("visa", { arrival_month: ym(25) });          // quá xa
await bad("visa", { arrival_month: "2027-13" }); await bad("visa", { arrival_month: "abc" });
await bad("visa", { residence: "x" });
await bad("visa", { contact: "" }); await bad("visa", { contact: "ab" }); await bad("visa", { contact: "x".repeat(101) });
await bad("property", { goal: "rent" }); await bad("property", { budget: "1000" }); await bad("property", { city: "P" }); await bad("property", { city: "x".repeat(61) });
await bad("tax", { profile: "ceo" }); await bad("tax", { service: "" });
// biên hợp lệ
assert.equal((await J(await post({ ...goods.visa, contact: "edge-0", arrival_month: ym(0) }, "3.3.3.3"))).ok, true);
assert.equal((await J(await post({ ...goods.visa, contact: "edge-24", arrival_month: ym(24) }, "3.3.3.3"))).ok, true);
// trường thừa (tên, hộ chiếu) bị bỏ, không lưu
const before = await count();
await post({ ...goods.tax, name: "Nguyen Van A", passport: "P1234567", rodne_cislo: "800101/1234" }, "4.4.4.4");
assert.equal(await count(), before + 1);
const stored = JSON.stringify(await sql`select details, contact from service_leads order by id desc limit 1`);
assert.ok(!/Nguyen|P1234567|800101/.test(stored));
// honeypot: giả vờ OK, không lưu
{ const b = await count(); assert.equal((await post({ ...goods.tax, website: "spam" }, "5.5.5.5")).status, 200); assert.equal(await count(), b); }
assert.equal((await post(goods.tax, "x", { origin: "https://evil.test" })).status, 403);
assert.equal((await lead(new Request(B + "/api/lead", { method: "DELETE" }), { ip: "1.1.1.1" })).status, 405);
// rate limit: 3 / giờ / IP
for (let i = 0; i < 3; i++) assert.equal((await post(goods.tax, "9.9.9.9")).status, 200);
assert.equal((await post(goods.tax, "9.9.9.9")).status, 429);

// ---- Không bao giờ lộ công khai ----
const [{ id: qa }] = await sql`insert into questions (category,title,body,status) values ('Khác','Câu hỏi công khai thử','Nội dung đủ dài ở đây.','approved') returning id`;
const blobs = [
  await (await list(new Request(B + "/api/questions"), { ip: "6.6.6.6" })).text(),
  await (await list(new Request(B + "/api/questions?q=ZALO-SECRET"), { ip: "6.6.6.6" })).text(),
  await (await week(new Request(B + "/tuan-nay"))).text(),
  JSON.stringify(spec),
];
assert.ok(blobs.every((t) => !/ZALO-SECRET/.test(t)));

// ---- Admin ----
const ap = (b, h = {}) => admin(new Request(B + "/api/admin", { method: "POST", headers: { "content-type": "application/json", ...h }, body: JSON.stringify(b) }), { ip: "7.7.7.7" });
assert.equal((await ap({ action: "listLeads" })).status, 401);
const tok = (await J(await ap({ action: "login", password: "correct-horse-battery" }))).token;
const adm = async (b) => J(await ap(b, { authorization: "Bearer " + tok }));
let items = (await adm({ action: "listLeads" })).items;
assert.equal(items.length, await count());
const v = items.find((x) => x.contact === "ZALO-SECRET-111");
assert.deepEqual(v.summary, [["Loại visa", "Đoàn tụ gia đình (Family Reunion)"], ["Tháng dự kiến đến Séc", `${ym(3).slice(5)}/${ym(3).slice(0, 4)}`], ["Tình trạng cư trú hiện tại của bạn ở Séc", "Cư trú dài hạn (thẻ cư trú, dlouhodobý pobyt)"]]);
assert.ok(!("details" in v) || v.details === undefined);
assert.deepEqual(items.find((x) => x.contact === "ZALO-SECRET-222").summary.map((p) => p[1]), ["Vay Hypotéka", "Praha", "4 – 6 triệu\u00A0Kč"]);
// trạng thái / xoá lẻ
await adm({ action: "setLeadStatus", id: v.id, status: "done" });
items = (await adm({ action: "listLeads" })).items; assert.equal(items.find((x) => x.id === v.id).status, "done"); assert.equal(items.at(-1).status, "done");
assert.equal((await adm({ action: "setLeadStatus", id: v.id, status: "x" })).s, 400);
const n0 = await count(); await adm({ action: "deleteLead", id: v.id }); assert.equal(await count(), n0 - 1);
// xoá cũ hơn 12 tháng (kèm xác nhận số lượng)
for (let i = 0; i < 2; i++) await sql`insert into service_leads (kind, details, contact, created_at) values ('tax', '{"profile":"osvc","service":"vzp"}'::jsonb, 'old-contact', now() - interval '13 months')`;
await sql`insert into service_leads (kind, details, contact, created_at) values ('tax', '{"profile":"osvc","service":"vzp"}'::jsonb, 'recent-contact', now() - interval '11 months')`;
items = (await adm({ action: "listLeads" })).items;
assert.deepEqual(items.filter((x) => x.is_old).map((x) => x.contact), ["old-contact", "old-contact"]);
const nb = await count();
assert.equal((await adm({ action: "deleteOldLeads", expected: 7 })).s, 409);
assert.equal((await adm({ action: "deleteOldLeads" })).s, 400);
assert.equal(await count(), nb);
assert.equal((await adm({ action: "deleteOldLeads", expected: 2 })).deleted, 2);
assert.equal(await count(), nb - 2);
assert.equal((await sql`select count(*)::int n from service_leads where contact='recent-contact'`)[0].n, 1);
assert.equal((await ap({ action: "deleteOldLeads", expected: 0 })).status, 401);
// describeLead an toàn với kind lạ
assert.deepEqual(describeLead("zzz", {}), []);

console.log("SLICE 1 (LEADS) TESTS PASSED");
