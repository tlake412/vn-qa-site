import fs from "node:fs";
import assert from "node:assert/strict";
process.env.DATABASE_URL = "postgres://fake";
process.env.ADMIN_PASSWORD = "correct-horse-battery";
const { neon } = await import("@neondatabase/serverless");
const sql = neon();
await sql.exec(fs.readFileSync("schema.sql", "utf8"));
const a = (await import("./netlify/functions/admin.js")).default;
const pubq = (await import("./netlify/functions/questions.js")).default;
const B = "https://site.test";
const post = (body, h = {}) => new Request(B + "/api/admin", { method: "POST", headers: { "content-type": "application/json", ...h }, body: JSON.stringify(body) });
const J = async (r) => ({ s: r.status, ...(await r.json()) });
const ctx = { ip: "4.4.4.4" };
const tok = (await J(await a(post({ action: "login", password: "correct-horse-battery" }), ctx))).token;
const adm = (b) => a(post(b, { authorization: "Bearer " + tok }), ctx).then(J);
const feed = async () => (await J(await pubq(new Request(B + "/api/questions"), ctx))).items;
const imp = (items) => adm({ action: "importQuestions", items });

// Đã có sẵn một câu hỏi (để thử "trùng với dữ liệu có sẵn")
await sql`insert into questions (category,title,body,status) values ('Khác','Câu hỏi đã có sẵn','Nội dung đã có sẵn dài','approved')`;

// Không đăng nhập → 401; sai dạng → 400
assert.equal((await J(await a(post({ action: "importQuestions", items: [] }), ctx))).s, 401);
assert.equal((await imp({ not: "array" })).s, 400);
assert.equal((await imp([])).s, 400);
assert.equal((await imp(Array.from({ length: 101 }, () => ({})))).s, 400);

const file = JSON.parse(fs.readFileSync("example.json", "utf8")); // đúng file ví dụ giao cho người dùng
assert.equal(file.length, 1);
const items = [
  ...file,                                                                                   // 1 hợp lệ (ví dụ)
  { category: "Tài chính", title: "Không có câu trả lời", body: "Chỉ có câu hỏi, chưa có trả lời." }, // 2 hợp lệ, không answer
  { category: "Khác", title: "Cố ý ghi đã kiểm chứng", body: "File cố ép trạng thái và verified.",
    answer: "Trả lời thử", source_url: "https://example.cz/x", verified: true, status: "approved" },   // 3 hợp lệ, bị ép về pending/unverified
  { category: "Khác", title: "KHÔNG CÓ CÂU TRẢ LỜI", body: "Trùng tiêu đề mục 2 (khác hoa thường)." },   // 4 trùng trong file
  { category: "Khác", title: "Câu hỏi đã có sẵn", body: "Trùng với dữ liệu trong DB." },               // 5 trùng DB
  { category: "Hack", title: "Sai chủ đề ở đây", body: "Chủ đề không nằm trong danh sách." },         // 6 lỗi
  { category: "Khác", title: "abc", body: "Tiêu đề quá ngắn nên lỗi." },                              // 7 lỗi
  { category: "Khác", title: "Trường sai kiểu dữ liệu", body: 12345 },                                // 8 lỗi
  { category: "Khác", title: "Có nguồn nhưng thiếu answer", body: "source_url mà không có answer.", source_url: "https://example.cz" }, // 9 lỗi
  { category: "Khác", title: "Link nguồn nguy hiểm ở đây", body: "Link javascript phải bị từ chối.", answer: "ok", source_url: "javascript:alert(1)" }, // 10 lỗi
  "không phải đối tượng",                                                                              // 11 lỗi
];
let r = await imp(items);
assert.equal(r.s, 200);
assert.equal(r.imported, 3);
assert.deepEqual(r.skipped.map((x) => x.n), [4, 5]);
assert.deepEqual(r.errors.map((x) => x.n), [6, 7, 8, 9, 10, 11]);

// Trạng thái trong DB: mọi mục nhập đều pending, câu trả lời đều chưa kiểm chứng, không có liên lạc
const rows = await sql`select q.title, q.status, q.display_name, a.verified, a.source_url
                       from questions q left join answers a on a.question_id = q.id
                       where q.title <> 'Câu hỏi đã có sẵn' order by q.id`;
assert.equal(rows.length, 3);
assert.ok(rows.every((x) => x.status === "pending"));
assert.ok(rows.every((x) => x.display_name === "Ẩn danh"));
assert.deepEqual(rows.map((x) => x.verified), [false, null, false]);   // mục 2 không có answer
assert.equal((await sql`select count(*)::int n from question_contacts`)[0].n, 0);
assert.equal((await sql`select count(*)::int n from answers where verified`)[0].n, 0);

// Chưa duyệt thì công khai không thấy (chỉ thấy câu hỏi có sẵn)
assert.deepEqual((await feed()).map((x) => x.title), ["Câu hỏi đã có sẵn"]);

// Nhập lại cùng file → 0 nhập mới, mọi mục hợp lệ bị bỏ qua
r = await imp(items); assert.equal(r.imported, 0); assert.equal(r.skipped.length, 5); // 1,2,3 + 4,5
assert.equal((await sql`select count(*)::int n from questions`)[0].n, 4);

// Duyệt từng câu: lên công khai, câu trả lời VẪN chưa kiểm chứng (không huy hiệu) cho đến khi admin tự tick
const list = (await adm({ action: "list" })).items;
const q3 = list.find((x) => x.title === "Cố ý ghi đã kiểm chứng");
await adm({ action: "setStatus", id: q3.id, status: "approved" });
let pub = await feed();
const shown = pub.find((x) => x.title === "Cố ý ghi đã kiểm chứng");
assert.ok(shown); assert.equal(shown.answers[0].verified, false);
await adm({ action: "updateAnswer", id: shown.answers[0].id, body: "Trả lời thử", source_url: "https://example.cz/x", verified: true });
pub = await feed(); assert.equal(pub.find((x) => x.title === "Cố ý ghi đã kiểm chứng").answers[0].verified, true);
assert.equal(pub.length, 2); // chỉ 1 câu đã duyệt + câu có sẵn

console.log("IMPORT TESTS PASSED");
