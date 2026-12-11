// Công khai (chỉ đọc): GET /api/health → kiểm tra kết nối cơ sở dữ liệu bằng SELECT 1.
// Trả {"db":"ok"} hoặc {"db":"error","code":"..."}. Không bao giờ trả chuỗi kết nối, mật khẩu hay nội dung lỗi gốc.
import { getSql, json, errorCode, logError } from "./lib/shared.js";

const HEADERS = { "x-robots-tag": "noindex, nofollow" };
const TABLES = ["questions", "question_contacts", "answers", "deadlines", "rate_events", "flight_quotes", "service_leads", "listings"];

export default async (req) => {
  if (req.method !== "GET") return json({ error: "Phương thức không được hỗ trợ." }, 405, HEADERS);
  try {
    const sql = getSql();
    await sql`select 1 as ok`;
    // Nếu kết nối được nhưng thiếu bảng: schema.sql chưa chạy trong ĐÚNG database/branch mà DATABASE_URL trỏ tới.
    const r = (await sql`select
      to_regclass('public.questions') is not null as questions,
      to_regclass('public.question_contacts') is not null as question_contacts,
      to_regclass('public.answers') is not null as answers,
      to_regclass('public.deadlines') is not null as deadlines,
      to_regclass('public.rate_events') is not null as rate_events,
      to_regclass('public.flight_quotes') is not null as flight_quotes,
      to_regclass('public.service_leads') is not null as service_leads,
      to_regclass('public.listings') is not null as listings`)[0];
    const missing = TABLES.filter((t) => !r[t]);
    if (missing.length) return json({ db: "ok", schema: "missing", missing }, 200, HEADERS);
    return json({ db: "ok" }, 200, HEADERS);
  } catch (err) {
    logError("health", err);
    // Chỉ cho biết biến môi trường có hay không (true/false), không bao giờ cho biết giá trị.
    const env = { DATABASE_URL: !!process.env.DATABASE_URL, ADMIN_PASSWORD: !!process.env.ADMIN_PASSWORD };
    return json({ db: "error", code: errorCode(err), env }, 503, HEADERS);
  }
};

export const config = { path: "/api/health" };
