// Công khai (chỉ đọc): GET /api/health → kiểm tra kết nối cơ sở dữ liệu + 4 bảng cốt lõi v1 + hàm vn_fold().
// Không bao giờ trả chuỗi kết nối, mật khẩu hay nội dung lỗi gốc.
import { getSql, json, errorCode, logError } from "./lib/shared.js";

const HEADERS = { "x-robots-tag": "noindex, nofollow" };
const TABLES = ["questions", "question_contacts", "answers", "rate_events"];

export default async (req) => {
  if (req.method !== "GET") return json({ error: "Phương thức không được hỗ trợ." }, 405, HEADERS);
  try {
    const sql = getSql();
    await sql`select 1 as ok`;
    const r = (await sql`select
      to_regclass('public.questions') is not null as questions,
      to_regclass('public.question_contacts') is not null as question_contacts,
      to_regclass('public.answers') is not null as answers,
      to_regclass('public.rate_events') is not null as rate_events,
      to_regprocedure('public.vn_fold(text)') is not null as vn_fold`)[0];
    const missing = TABLES.filter((t) => !r[t]);
    if (!r.vn_fold) missing.push("vn_fold(text)");
    if (missing.length) return json({ db: "ok", schema: "missing", missing }, 200, HEADERS);
    return json({ db: "ok" }, 200, HEADERS);
  } catch (err) {
    logError("health", err);
    const env = { DATABASE_URL: !!process.env.DATABASE_URL, ADMIN_PASSWORD: !!process.env.ADMIN_PASSWORD };
    return json({ db: "error", code: errorCode(err), env }, 503, HEADERS);
  }
};

export const config = { path: "/api/health" };
