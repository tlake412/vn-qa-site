// Quản trị v1: POST /api/admin { action: "..." }
// Mật khẩu nằm trong biến môi trường ADMIN_PASSWORD (Netlify). Token HMAC hết hạn sau 12 giờ.
import crypto from "node:crypto";
import {
  CATEGORIES, getSql, json, fail, sameOrigin, readJson, clientIp, hashIp,
  countEvents, recordEvent, validateQuestion, validateAnswer, logError, errorCode,
} from "./lib/shared.js";

const TOKEN_HOURS = 12;
const MAX_LOGIN_FAILS = 8; // mỗi 15 phút / mỗi IP

const sha = (s) => crypto.createHash("sha256").update(String(s)).digest();
const safeEqual = (a, b) => crypto.timingSafeEqual(sha(a), sha(b));
const signKey = () => sha("vn-admin-token|" + process.env.ADMIN_PASSWORD);

function makeToken() {
  const payload = Buffer.from(JSON.stringify({ exp: Date.now() + TOKEN_HOURS * 3600e3 })).toString("base64url");
  const sig = crypto.createHmac("sha256", signKey()).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

function verifyToken(header) {
  const m = /^Bearer (.+)$/.exec(header || "");
  if (!m) return false;
  const [payload, sig] = m[1].split(".");
  if (!payload || !sig) return false;
  const good = crypto.createHmac("sha256", signKey()).update(payload).digest("base64url");
  if (!safeEqual(sig, good)) return false;
  try {
    return JSON.parse(Buffer.from(payload, "base64url").toString()).exp > Date.now();
  } catch {
    return false;
  }
}

const id = (v) => {
  const n = Number(v);
  if (!Number.isSafeInteger(n) || n <= 0) throw Object.assign(new Error("Mã không hợp lệ."), { status: 400 });
  return n;
};

export default async (req, context) => {
  try {
    if (req.method !== "POST") return fail("Phương thức không được hỗ trợ.", 405);
    if (!sameOrigin(req)) return fail("Yêu cầu không hợp lệ.", 403);
    if (!process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD.length < 8) {
      return fail("Chưa cài ADMIN_PASSWORD (tối thiểu 8 ký tự) trong Netlify.", 500);
    }

    const input = await readJson(req, 50000);
    const sql = getSql();

    if (input.action === "login") {
      const ipHash = hashIp(clientIp(req, context));
      if ((await countEvents(sql, "adminfail", ipHash, 15)) >= MAX_LOGIN_FAILS) {
        return fail("Thử sai quá nhiều lần. Vui lòng đợi 15 phút.", 429);
      }
      if (!safeEqual(input.password ?? "", process.env.ADMIN_PASSWORD)) {
        await recordEvent(sql, "adminfail", ipHash);
        return fail("Sai mật khẩu.", 401);
      }
      return json({ token: makeToken() });
    }

    if (!verifyToken(req.headers.get("authorization"))) return fail("Chưa đăng nhập.", 401);

    switch (input.action) {
      case "list": {
        const rows = await sql`
          select q.id, q.created_at, q.category, q.title, q.body, q.display_name, q.status,
                 c.contact,
                 max(a.created_at) as last_answer_at,
                 coalesce(max(a.created_at) < now() - interval '12 months', false) as is_old,
            coalesce(
              json_agg(json_build_object(
                'id', a.id, 'body', a.body, 'source_url', a.source_url,
                'verified', a.verified, 'created_at', a.created_at
              ) order by a.created_at) filter (where a.id is not null),
              '[]'::json
            ) as answers
          from questions q
          left join question_contacts c on c.question_id = q.id
          left join answers a on a.question_id = q.id
          group by q.id, c.contact
          order by q.created_at desc, q.id desc
          limit 300`;
        return json({
          categories: CATEGORIES,
          items: rows.map((r) => ({ ...r, answers: typeof r.answers === "string" ? JSON.parse(r.answers) : r.answers })),
        });
      }

      case "setStatus": {
        const qid = id(input.id);
        if (input.status !== "approved" && input.status !== "pending") return fail("Trạng thái không hợp lệ.");
        await sql`
          update questions set status = case
              when ${input.status}::text = 'pending' then 'pending'
              when exists (select 1 from answers where question_id = ${qid}::bigint) then 'answered'
              else 'approved' end
          where id = ${qid}::bigint`;
        return json({ ok: true });
      }

      case "updateQuestion": {
        const qid = id(input.id);
        const v = validateQuestion(input);
        if (v.error) return fail(v.error);
        const { category, title, body, display_name } = v.value;
        await sql`
          update questions set category = ${category}, title = ${title}, body = ${body}, display_name = ${display_name}
          where id = ${qid}::bigint`;
        return json({ ok: true });
      }

      case "deleteQuestion": {
        const qid = id(input.id);
        await sql`delete from questions where id = ${qid}::bigint`;
        return json({ ok: true });
      }

      case "addAnswer": {
        const qid = id(input.question_id);
        const v = validateAnswer(input);
        if (v.error) return fail(v.error);
        const { body, source_url, verified } = v.value;
        await sql.transaction([
          sql`insert into answers (question_id, body, source_url, verified)
              values (${qid}::bigint, ${body}, ${source_url}, ${verified})`,
          sql`update questions set status = 'answered' where id = ${qid}::bigint and status = 'approved'`,
        ]);
        return json({ ok: true });
      }

      case "updateAnswer": {
        const aid = id(input.id);
        const v = validateAnswer(input);
        if (v.error) return fail(v.error);
        const { body, source_url, verified } = v.value;
        await sql`update answers set body = ${body}, source_url = ${source_url}, verified = ${verified} where id = ${aid}::bigint`;
        return json({ ok: true });
      }

      case "deleteAnswer": {
        const aid = id(input.id);
        await sql.transaction([
          sql`with d as (delete from answers where id = ${aid}::bigint returning question_id)
              update questions set status = 'approved'
              where status = 'answered' and id in (select question_id from d)
                and not exists (select 1 from answers a2 where a2.question_id = questions.id and a2.id <> ${aid}::bigint)`,
        ]);
        return json({ ok: true });
      }

      case "deleteOld": {
        const expected = Number(input.expected);
        if (!Number.isInteger(expected) || expected < 0) return fail("Thiếu số lượng xác nhận.");
        const [{ n: eligible }] = await sql`
          select count(*)::int as n from (
            select question_id from answers group by question_id
            having max(created_at) < now() - interval '12 months') t`;
        if (eligible !== expected) return fail("Danh sách đã thay đổi. Vui lòng tải lại trang rồi thử lại.", 409);
        const [{ n }] = await sql`
          with d as (
            delete from questions where id in (
              select question_id from answers group by question_id
              having max(created_at) < now() - interval '12 months')
            returning id)
          select count(*)::int as n from d`;
        return json({ ok: true, deleted: n });
      }

      default:
        return fail("Thao tác không hợp lệ.");
    }
  } catch (err) {
    if (err.status) return fail(err.message, err.status);
    logError("admin", err);
    return json({ error: "Có lỗi xảy ra. Vui lòng thử lại sau.", code: errorCode(err) }, 500);
  }
};

export const config = { path: "/api/admin" };
