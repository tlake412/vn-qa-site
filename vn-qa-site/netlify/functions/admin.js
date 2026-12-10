// Quản trị: POST /api/admin  { action: "...", ... }
// Mật khẩu nằm trong biến môi trường ADMIN_PASSWORD (Netlify). Mọi thao tác trừ "login"
// đều cần token do máy chủ cấp sau khi đăng nhập đúng (hết hạn sau 12 giờ).
import crypto from "node:crypto";
import { describeLead } from "./lib/leads.js";
import { categoryLabel, bandLabel, LIVE_DAYS } from "./lib/listings.js";
import {
  CATEGORIES, getSql, json, fail, sameOrigin, readJson, clientIp, hashIp,
  countEvents, recordEvent, validateQuestion, validateAnswer, validateDeadline,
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

    const input = await readJson(req, 1_000_000); // đủ cho file nhập mẫu (tối đa ~1 MB)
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
          items: rows.map((r) => ({ ...r, answers: typeof r.answers === "string" ? JSON.parse(r.answers) : r.answers })),
        });
      }

      case "setStatus": {
        const qid = id(input.id);
        if (input.status !== "approved" && input.status !== "pending") return fail("Trạng thái không hợp lệ.");
        // Duyệt: có câu trả lời → "answered", chưa có → "approved". Ẩn: về "pending".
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
        await sql`delete from questions where id = ${qid}::bigint`; // liên lạc + câu trả lời tự xóa theo
        return json({ ok: true });
      }

      case "addAnswer": {
        const qid = id(input.question_id);
        const v = validateAnswer(input);
        if (v.error) return fail(v.error);
        const { body, source_url, verified } = v.value;
        await sql.transaction([
          sql`insert into answers (question_id, body, source_url, verified, verified_at)
              values (${qid}::bigint, ${body}, ${source_url}, ${verified}, case when ${verified}::boolean then now() end)`,
          // Chỉ chuyển sang "answered" nếu câu hỏi đã được duyệt; câu đang chờ duyệt vẫn bị ẩn.
          sql`update questions set status = 'answered' where id = ${qid}::bigint and status = 'approved'`,
        ]);
        return json({ ok: true });
      }

      case "updateAnswer": {
        const aid = id(input.id);
        const v = validateAnswer(input);
        if (v.error) return fail(v.error);
        const { body, source_url, verified } = v.value;
        // verified_at: xoá khi bỏ tick; đặt lúc mới tick; giữ nguyên nếu đã kiểm chứng từ trước
        await sql`update answers set body = ${body}, source_url = ${source_url}, verified = ${verified},
                    verified_at = case when ${verified}::boolean = false then null
                                       when answers.verified then answers.verified_at
                                       else now() end
                  where id = ${aid}::bigint`;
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

      case "importQuestions": {
        // Nhập câu hỏi mẫu: LUÔN lưu "pending" và câu trả lời LUÔN "chưa kiểm chứng",
        // bất kể file ghi gì. Trùng tiêu đề (với dữ liệu có sẵn hoặc trong cùng file) thì bỏ qua.
        const MAX_ITEMS = 100;
        if (!Array.isArray(input.items)) return fail("File phải là một danh sách JSON: [ {...}, {...} ]");
        if (input.items.length === 0) return fail("File không có câu hỏi nào.");
        if (input.items.length > MAX_ITEMS) return fail(`Tối đa ${MAX_ITEMS} câu hỏi mỗi lần nhập.`);

        const norm = (t) => String(t).normalize("NFC").toLowerCase();
        const seen = new Set((await sql`select title from questions`).map((r) => norm(r.title)));
        const imported = [], skipped = [], errors = [];
        const queries = [];

        input.items.forEach((it, i) => {
          const n = i + 1;
          const label = it && typeof it.title === "string" ? it.title.slice(0, 80) : "";
          const bad = (reason) => errors.push({ n, title: label, reason });
          if (!it || typeof it !== "object" || Array.isArray(it)) return bad("Mục không phải là một đối tượng {...}.");
          for (const k of ["category", "title", "body", "answer", "source_url"]) {
            if (it[k] != null && typeof it[k] !== "string") return bad(`Trường "${k}" phải là chữ.`);
          }
          const q = validateQuestion({ category: it.category, title: it.title, body: it.body, display_name: "" });
          if (q.error) return bad(q.error);

          let ans = null;
          if (it.answer != null && it.answer.trim() !== "") {
            const a = validateAnswer({ body: it.answer, source_url: it.source_url, verified: false });
            if (a.error) return bad(a.error);
            ans = a.value;
          } else if (it.source_url != null && it.source_url.trim() !== "") {
            return bad('Có "source_url" nhưng không có "answer".');
          }

          const key = norm(q.value.title);
          if (seen.has(key)) return skipped.push({ n, title: q.value.title, reason: "Trùng tiêu đề." });
          seen.add(key);

          const { category, title, body, display_name } = q.value;
          const ansBody = ans ? ans.body : null;
          const ansUrl = ans ? ans.source_url : null;
          queries.push(sql`
            with q as (
              insert into questions (category, title, body, display_name, status, is_imported)
              values (${category}, ${title}, ${body}, ${display_name}, 'pending', true)
              returning id)
            insert into answers (question_id, body, source_url, verified)
            select id, ${ansBody}::text, ${ansUrl}::text, false from q where ${ansBody}::text is not null`);
          imported.push({ n, title });
        });

        if (queries.length) await sql.transaction(queries); // một lần, tất cả hoặc không gì cả
        return json({ ok: true, imported: imported.length, skipped, errors });
      }

      case "deleteOld": {
        // Xoá mọi câu hỏi CÓ câu trả lời mà câu trả lời cuối cùng cũ hơn 12 tháng
        // (cùng điều kiện với cột is_old ở "list"). Kèm số lượng admin đã thấy để chống xoá nhầm.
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

      case "stats": {
        // Chỉ tính câu hỏi do người dùng gửi (không tính nội dung nhập mẫu).
        const cats = await sql`
          select q.category,
                 count(*)::int as total,
                 count(*) filter (where q.status = 'pending')::int as pending,
                 count(*) filter (where q.status in ('approved','answered'))::int as published,
                 count(*) filter (where exists (select 1 from answers a where a.question_id = q.id and a.verified))::int as verified
          from questions q where not q.is_imported group by q.category`;
        // Thời gian từ lúc gửi câu hỏi đến câu trả lời ĐÃ KIỂM CHỨNG đầu tiên (giờ)
        const times = await sql`
          with t as (
            select q.category, extract(epoch from (min(a.verified_at) - q.created_at)) / 3600.0 as h
            from questions q
            join answers a on a.question_id = q.id and a.verified and a.verified_at is not null
            where not q.is_imported
            group by q.id)
          select category, count(*)::int as n, avg(h)::float8 as avg_h,
                 (percentile_cont(0.5) within group (order by h))::float8 as med_h
          from t group by grouping sets ((category), ())`;
        const [backlog] = await sql`
          select count(*)::int as pending,
                 coalesce(max(extract(epoch from (now() - created_at)) / 3600.0), 0)::float8 as oldest_h
          from questions where status = 'pending' and not is_imported`;
        const [imp] = await sql`select count(*)::int as n from questions where is_imported`;
        const round = (x) => (x == null ? null : Math.round(Number(x) * 10) / 10);
        const overall = times.find((t) => t.category === null) || null;
        return json({
          categories: CATEGORIES.map((c) => {
            const k = cats.find((x) => x.category === c) || { total: 0, pending: 0, published: 0, verified: 0 };
            const t = times.find((x) => x.category === c);
            return { category: c, ...k, checked_n: t ? t.n : 0, avg_h: t ? round(t.avg_h) : null, med_h: t ? round(t.med_h) : null };
          }),
          overall: overall ? { n: overall.n, avg_h: round(overall.avg_h), med_h: round(overall.med_h) } : { n: 0, avg_h: null, med_h: null },
          backlog: { pending: backlog.pending, oldest_h: round(backlog.oldest_h) },
          imported: imp.n,
        });
      }

      case "listLeads": {
        const rows = await sql`
          select id, created_at, kind, details, contact, status,
                 created_at < now() - interval '12 months' as is_old
          from service_leads order by (status = 'new') desc, created_at desc, id desc limit 300`;
        return json({ items: rows.map((r) => {
          const d = typeof r.details === "string" ? JSON.parse(r.details) : r.details;
          return { ...r, details: undefined, summary: describeLead(r.kind, d) };
        }) });
      }

      case "setLeadStatus": {
        const lid = id(input.id);
        if (input.status !== "new" && input.status !== "done") return fail("Trạng thái không hợp lệ.");
        await sql`update service_leads set status = ${input.status} where id = ${lid}::bigint`;
        return json({ ok: true });
      }

      case "deleteLead": {
        const lid = id(input.id);
        await sql`delete from service_leads where id = ${lid}::bigint`;
        return json({ ok: true });
      }

      case "deleteOldLeads": {
        const expected = Number(input.expected);
        if (!Number.isInteger(expected) || expected < 0) return fail("Thiếu số lượng xác nhận.");
        const [{ n: eligible }] = await sql`select count(*)::int as n from service_leads where created_at < now() - interval '12 months'`;
        if (eligible !== expected) return fail("Danh sách đã thay đổi. Vui lòng tải lại trang rồi thử lại.", 409);
        const [{ n }] = await sql`with d as (delete from service_leads where created_at < now() - interval '12 months' returning id)
                                  select count(*)::int as n from d`;
        return json({ ok: true, deleted: n });
      }

      case "listListings": {
        const rows = await sql`
          select id, created_at, approved_at, kind, category, city, title, body, band, amount_text, has_housing, contact, status,
                 (status = 'approved' and approved_at > now() - make_interval(days => ${LIVE_DAYS}::int)) as is_live,
                 case when approved_at is null then null
                      else greatest(0, ceil(extract(epoch from (approved_at + make_interval(days => ${LIVE_DAYS}::int) - now())) / 86400.0))::int end as days_left,
                 created_at < now() - interval '12 months' as is_old
          from listings
          order by (status = 'pending') desc, created_at desc, id desc limit 300`;
        return json({ items: rows.map((r) => ({ ...r, category_label: categoryLabel(r.kind, r.category), band_label: bandLabel(r.kind, r.band) })) });
      }

      case "approveListing": {
        // Duyệt hoặc GIA HẠN: đặt lại approved_at = bây giờ (thêm 30 ngày hiển thị)
        const lid = id(input.id);
        await sql`update listings set status = 'approved', approved_at = now() where id = ${lid}::bigint`;
        return json({ ok: true });
      }

      case "fillListing": {
        const lid = id(input.id); // 1 cú nhấp: đã tuyển / đã cho thuê → ẩn khỏi công khai
        await sql`update listings set status = 'filled' where id = ${lid}::bigint`;
        return json({ ok: true });
      }

      case "updateListing": {
        const lid = id(input.id);
        const title = String(input.title ?? "").replace(/\s+/g, " ").trim();
        const body = String(input.body ?? "").trim();
        if (title.length < 5 || title.length > 100) return fail("Tiêu đề cần từ 5 đến 100 ký tự.");
        if (body.length < 10 || body.length > 1500) return fail("Nội dung cần từ 10 đến 1500 ký tự.");
        await sql`update listings set title = ${title}, body = ${body} where id = ${lid}::bigint`;
        return json({ ok: true });
      }

      case "deleteListing": {
        const lid = id(input.id);
        await sql`delete from listings where id = ${lid}::bigint`;
        return json({ ok: true });
      }

      case "deleteOldListings": {
        const expected = Number(input.expected);
        if (!Number.isInteger(expected) || expected < 0) return fail("Thiếu số lượng xác nhận.");
        const [{ n: eligible }] = await sql`select count(*)::int as n from listings where created_at < now() - interval '12 months'`;
        if (eligible !== expected) return fail("Danh sách đã thay đổi. Vui lòng tải lại trang rồi thử lại.", 409);
        const [{ n }] = await sql`with d as (delete from listings where created_at < now() - interval '12 months' returning id)
                                  select count(*)::int as n from d`;
        return json({ ok: true, deleted: n });
      }

      case "listQuotes": {
        const items = await sql`
          select id, created_at, origin, destination, depart_date::text as depart_date, return_date::text as return_date,
                 adults, children, zalo, status,
                 created_at < now() - interval '12 months' as is_old
          from flight_quotes order by (status = 'new') desc, created_at desc, id desc limit 300`;
        return json({ items });
      }

      case "setQuoteStatus": {
        const qid = id(input.id);
        if (input.status !== "new" && input.status !== "done") return fail("Trạng thái không hợp lệ.");
        await sql`update flight_quotes set status = ${input.status} where id = ${qid}::bigint`;
        return json({ ok: true });
      }

      case "deleteQuote": {
        const qid = id(input.id);
        await sql`delete from flight_quotes where id = ${qid}::bigint`;
        return json({ ok: true });
      }

      case "deleteOldQuotes": {
        // Xoá yêu cầu báo giá cũ hơn 12 tháng (kể từ lúc gửi). Kèm số lượng admin đã thấy để chống xoá nhầm.
        const expected = Number(input.expected);
        if (!Number.isInteger(expected) || expected < 0) return fail("Thiếu số lượng xác nhận.");
        const [{ n: eligible }] = await sql`select count(*)::int as n from flight_quotes where created_at < now() - interval '12 months'`;
        if (eligible !== expected) return fail("Danh sách đã thay đổi. Vui lòng tải lại trang rồi thử lại.", 409);
        const [{ n }] = await sql`with d as (delete from flight_quotes where created_at < now() - interval '12 months' returning id)
                                  select count(*)::int as n from d`;
        return json({ ok: true, deleted: n });
      }

      case "listDeadlines": {
        const items = await sql`
          select id, title, due_date::text as due_date, note, source_url
          from deadlines order by due_date, id limit 200`;
        return json({ items });
      }

      case "addDeadline": {
        const v = validateDeadline(input);
        if (v.error) return fail(v.error);
        const { title, due_date, note, source_url } = v.value;
        await sql`insert into deadlines (title, due_date, note, source_url)
                  values (${title}, ${due_date}::date, ${note}, ${source_url})`;
        return json({ ok: true });
      }

      case "updateDeadline": {
        const did = id(input.id);
        const v = validateDeadline(input);
        if (v.error) return fail(v.error);
        const { title, due_date, note, source_url } = v.value;
        await sql`update deadlines set title = ${title}, due_date = ${due_date}::date, note = ${note}, source_url = ${source_url}
                  where id = ${did}::bigint`;
        return json({ ok: true });
      }

      case "deleteDeadline": {
        const did = id(input.id);
        await sql`delete from deadlines where id = ${did}::bigint`;
        return json({ ok: true });
      }

      default:
        return fail("Thao tác không hợp lệ.");
    }
  } catch (err) {
    console.error(err);
    return fail(err.status ? err.message : "Có lỗi xảy ra. Vui lòng thử lại sau.", err.status || 500);
  }
};

export const config = { path: "/api/admin" };
