// /api/health + mã lỗi + log không lộ bí mật
import fs from "node:fs"; import assert from "node:assert/strict";
const SECRET_PW = "SuperSecretPw123", HOST = "ep-secret-host-123.eu-central-1.aws.neon.tech", ADMIN = "AdminSecret-9876";
const URL_OK = `postgresql://appuser:${SECRET_PW}@${HOST}/neondb?sslmode=require`;
process.env.DATABASE_URL = URL_OK; process.env.ADMIN_PASSWORD = ADMIN;
const { neon } = await import("@neondatabase/serverless");
const schema = fs.readFileSync("schema.sql", "utf8");
const sql = neon(); await sql.exec(schema);
const health = (await import("./netlify/functions/health.js")).default;
const questions = (await import("./netlify/functions/questions.js")).default;
const shared = await import("./netlify/functions/lib/shared.js");
const H = async (method = "GET") => { const r = await health(new Request("https://site.test/api/health", { method })); return { s: r.status, h: r.headers, t: await r.text() }; };
const noSecrets = (t, label) => { for (const x of [SECRET_PW, HOST, ADMIN, "appuser", "postgresql://"]) assert.ok(!t.includes(x), `${label}: lộ "${x}"`); };

// bắt console.error
const logs = []; const origErr = console.error; console.error = (...a) => logs.push(a.map(String).join(" "));

// 1. Bình thường
let r = await H(); assert.equal(r.s, 200); assert.deepEqual(JSON.parse(r.t), { db: "ok" }); assert.match(r.h.get("x-robots-tag"), /noindex/); noSecrets(r.t, "ok");
assert.equal((await H("POST")).s, 405);

// 2. Thiếu DATABASE_URL
delete process.env.DATABASE_URL; r = await H(); let b = JSON.parse(r.t);
assert.equal(r.s, 503); assert.equal(b.db, "error"); assert.equal(b.code, "ENV_DB_URL_MISSING"); assert.deepEqual(b.env, { DATABASE_URL: false, ADMIN_PASSWORD: true }); noSecrets(r.t, "missing");
// 3. Sai định dạng (không chứa bí mật nào để lộ, nhưng không được lộ ADMIN)
process.env.DATABASE_URL = "npg_not_a_url"; r = await H(); b = JSON.parse(r.t); assert.equal(b.code, "ENV_DB_URL_FORMAT"); assert.equal(b.env.DATABASE_URL, true); noSecrets(r.t, "format");
// 4. Dán cả lệnh psql / có nháy / xuống dòng vẫn dùng được
const clean = "postgresql://u:p@h.example/db?sslmode=require";
for (const raw of [`psql '${clean}'`, `"${clean}"`, `  ${clean}\n`, `'${clean}'`, clean]) assert.equal(shared.normalizeDbUrl(raw), clean);
assert.throws(() => shared.normalizeDbUrl(""), (e) => e.appCode === "ENV_DB_URL_MISSING");
assert.throws(() => shared.normalizeDbUrl("   "), (e) => e.appCode === "ENV_DB_URL_MISSING");
process.env.DATABASE_URL = `psql '${URL_OK}'`; r = await H(); assert.deepEqual(JSON.parse(r.t), { db: "ok" });
process.env.DATABASE_URL = URL_OK;

// 5. Kết nối được nhưng thiếu bảng (schema chạy nhầm database/branch)
await sql.exec("drop table listings"); r = await H(); b = JSON.parse(r.t); assert.equal(r.s, 200); assert.equal(b.db, "ok"); assert.equal(b.schema, "missing"); assert.deepEqual(b.missing, ["listings"]);
await sql.exec(schema); r = await H(); assert.deepEqual(JSON.parse(r.t), { db: "ok" });

// 6. Gửi câu hỏi khi DB lỗi: có mã lỗi trong JSON, log có mã + thông báo đã lọc, không có bí mật
const good = { category: "Visa & pobyt", title: "Gia hạn thẻ cư trú khi nào?", body: "Thẻ của tôi hết hạn tháng sau, phải làm gì?", display_name: "", contact: "Zalo 0900", consent: true, website: "" };
const post = (body) => new Request("https://site.test/api/questions", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
await sql.exec("drop table rate_events"); logs.length = 0;
let res = await questions(post(good), { ip: "5.5.5.5" }); b = await res.json(); const raw = JSON.stringify(b);
assert.equal(res.status, 500); assert.equal(b.error, "Có lỗi xảy ra. Vui lòng thử lại sau."); assert.equal(b.code, "DB_42P01"); assert.deepEqual(Object.keys(b).sort(), ["code", "error"]); noSecrets(raw, "post body");
assert.equal(logs.length, 1); const entry = JSON.parse(logs[0]); assert.equal(entry.code, "DB_42P01"); assert.equal(entry.where, "questions POST"); assert.ok(entry.message.length > 0); noSecrets(logs[0], "log");
await sql.exec(schema);
// thiếu biến môi trường khi gửi
delete process.env.DATABASE_URL; logs.length = 0; res = await questions(post(good), { ip: "6.6.6.6" }); b = await res.json(); assert.equal(res.status, 500); assert.equal(b.code, "ENV_DB_URL_MISSING"); noSecrets(logs.join("\n"), "log2");
process.env.DATABASE_URL = URL_OK;
// lỗi dữ liệu người dùng vẫn là 400, không phải lỗi máy chủ và không ghi log lỗi
logs.length = 0; res = await questions(post({ ...good, consent: false }), { ip: "7.7.7.7" }); assert.equal(res.status, 400); assert.equal((await res.json()).code, undefined); assert.equal(logs.length, 0);
// gửi bình thường vẫn chạy
res = await questions(post(good), { ip: "8.8.8.8" }); assert.equal(res.status, 200);

// 7. logError lọc bí mật kể cả khi thông báo lỗi gốc chứa chúng
logs.length = 0;
shared.logError("unit", Object.assign(new Error(`connect failed ${URL_OK} host ${HOST} user appuser pw ${SECRET_PW} admin ${ADMIN}`), { code: "ECONNREFUSED" }));
const e2 = JSON.parse(logs[0]); assert.equal(e2.code, "NET_ECONNREFUSED"); noSecrets(logs[0], "scrub"); assert.ok(e2.message.includes("[url]") || e2.message.includes("[hidden]"));
// 8. Bảng mã lỗi
const ec = shared.errorCode;
assert.equal(ec({ code: "28P01" }), "DB_28P01"); assert.equal(ec({ code: "42P01" }), "DB_42P01"); assert.equal(ec({ code: "3D000" }), "DB_3D000");
assert.equal(ec({ code: "ENOTFOUND" }), "NET_ENOTFOUND"); assert.equal(ec({ code: "ETIMEDOUT" }), "NET_ETIMEDOUT");
assert.equal(ec(new Error("fetch failed")), "NET_CONNECT"); assert.equal(ec(new Error("Error connecting to database: x")), "NET_CONNECT");
assert.equal(ec(new Error("password authentication failed for user")), "DB_28P01");
assert.equal(ec(new Error("whatever")), "ERR_UNKNOWN"); assert.equal(ec({ code: "EPERM" }), "ERR_UNKNOWN"); assert.equal(ec(null), "ERR_UNKNOWN");
console.error = origErr;
console.log("HEALTH + ERROR CODE TESTS PASSED");
