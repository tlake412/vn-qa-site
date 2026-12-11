import fs from "node:fs";
process.env.DATABASE_URL = "postgres://fake";
const { neon } = await import("@neondatabase/serverless");
const sql = neon(); await sql.exec(fs.readFileSync("schema.sql", "utf8"));
const board = (await import("./netlify/functions/board-page.js")).default;
await sql`insert into listings (kind,category,city,title,body,band,amount_text,has_housing,contact,tags,status,approved_at) values
 ('job','nails','Cheb','Tuyển thợ nail ở Cheb','Cần thợ nail có kinh nghiệm, làm full-time, có chỗ ở miễn phí.','35_50k','tip tốt',true,'Zalo 0900 000 000','Cheb Nails tìm việc','approved', now() - interval '3 days'),
 ('job','gastro','Praha','Phụ bếp nhà hàng Á','Nhà hàng cần phụ bếp, ca tối, lương thỏa thuận.','negotiable',null,false,'Zalo nhahang','Praha','approved', now() - interval '1 day')`;
fs.writeFileSync("../board.html", await (await board(new Request("https://site.test/viec-lam"))).text());
