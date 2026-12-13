// Kiểm thử /api/health, mã lỗi an toàn (questions + admin), làm sạch DATABASE_URL và log không lộ bí mật
import fs from "node:fs";
import assert from "node:assert/strict";

const SECRET_PW = "SuperSecretPw123";
const HOST = "ep-secret-host-123.eu-central-1.aws.neon.tech";
const ADMIN = "AdminSecret-9876";
const URL_OK = `postgresql://appuser:${SECRET_PW}@${HOST}/neondb?sslmode=require`;
process.env.DATABASE_URL = URL_OK;
process.env.ADMIN_PASSWORD = ADMIN;

const { neon } = await import("@neondatabase/serverless");
const schema = fs.readFileSync("schema.sql", "utf8");
const sql = neon();
await sql.exec(schema);

const health = (await import("./netlify/functions/health.js")).default;
const questions = (await import("./netlify/functions/questions.js")).default;
const admin = (await import("./netlify/functions/admin.js")).default;
const shared = await import("./netlify/functions/lib/shared.js");

const H = async (method = "GET") => {
  const r = await health(new Request("https://site.test/api/health", { method }));
  return { s: r.status, h: r.headers, t: await r.text() };
};
const noSecrets = (t, label) => {
  for (const x of [SECRET_PW, HOST, ADMIN, "appuser", "postgresql://"]) {
    assert.ok(!t.includes(x), `${label}: lộ "${x}"`);
  }
};

const logs = [];
const origErr = console.error;
console.error = (...a) => logs.push(a.map(String).join(" "));

// 1. Khỏe mạnh
let r = await H();
assert.equal(r.s, 200);
assert.deepEqual(JSON.parse(r.t), { db: "ok" });
assert.match(r.h.get("x-robots-tag"), /noindex/);
noSecrets(r.t, "ok");
assert.equal((await H("POST")).s, 405);

// 2. Thiếu hoặc sai định dạng DATABASE_URL
delete process.env.DATABASE_URL;
r = await H(); let b = JSON.parse(r.t);
assert.equal(r.s, 503); assert.equal(b.code, "ENV_DB_URL_MISSING");
assert.deepEqual(b.env, { DATABASE_URL: false, ADMIN_PASSWORD: true });
noSecrets(r.t, "missing");

process.env.DATABASE_URL = "npg_not_a_url";
r = await H(); b = JSON.parse(r.t);
assert.equal(b.code, "ENV_DB_URL_FORMAT");
noSecrets(r.t, "format");

// 3. Làm sạch lệnh psql / dấu nháy / xuống dòng
const clean = "postgresql://u:p@h.example/db?sslmode=require";
for (const raw of [`psql '${clean}'`, `"${clean}"`, `  ${clean}\n`, `'${clean}'`, clean]) {
  assert.equal(shared.normalizeDbUrl(raw), clean);
}
process.env.DATABASE_URL = `psql '${URL_OK}'`;
assert.deepEqual(JSON.parse((await H()).t), { db: "ok" });
process.env.DATABASE_URL = URL_OK;

// 4. Thiếu bảng hoặc thiếu hàm vn_fold
await sql.exec("drop table rate_events");
r = await H(); b = JSON.parse(r.t);
assert.equal(r.s, 200); assert.equal(b.schema, "missing"); assert.deepEqual(b.missing, ["rate_events"]);

// 5. Gửi câu hỏi & đăng nhập admin khi DB thiếu bảng → trả mã lỗi DB_42P01, log sạch không lộ bí mật
const post = (p, body) => new Request("https://site.test" + p, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
logs.length = 0;
let res = await questions(post("/api/questions", { category: "Visa & pobyt", title: "Gia hạn thẻ cư trú khi nào?", body: "Thẻ hết hạn tháng sau cần làm gì ạ?", display_name: "", contact: "", consent: true, website: "" }), { ip: "5.5.5.5" });
b = await res.json();
assert.equal(res.status, 500); assert.equal(b.code, "DB_42P01"); noSecrets(JSON.stringify(b), "q500");
assert.equal(logs.length, 1); noSecrets(logs[0], "qlog");

logs.length = 0;
res = await admin(post("/api/admin", { action: "login", password: ADMIN }), { ip: "5.5.5.5" });
b = await res.json();
assert.equal(res.status, 500); assert.equal(b.code, "DB_42P01"); noSecrets(JSON.stringify(b), "a500");
assert.equal(logs.length, 1); noSecrets(logs[0], "alog");

await sql.exec(schema);
assert.deepEqual(JSON.parse((await H()).t), { db: "ok" });

// 6. logError luôn lọc bí mật
logs.length = 0;
shared.logError("unit", Object.assign(new Error(`failed ${URL_OK} ${HOST} ${SECRET_PW} ${ADMIN}`), { code: "ECONNREFUSED" }));
noSecrets(logs[0], "scrub");

console.error = origErr;
console.log("HEALTH + ERROR CODE TESTS PASSED");
