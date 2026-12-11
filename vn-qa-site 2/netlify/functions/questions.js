// Công khai: GET  /api/questions  → danh sách câu hỏi đã duyệt (kèm câu trả lời)
//            POST /api/questions  → gửi câu hỏi mới (luôn lưu ở trạng thái "pending")
import {
  CATEGORIES, getSql, json, fail, sameOrigin, readJson,
  clientIp, hashIp, countEvents, recordEvent, validateQuestion, clean, questionPath, logError, errorCode,
} from "./lib/shared.js";

const PAGE_SIZE = 10;
const MAX_PER_HOUR = 3;
const MAX_PER_DAY = 10;

export default async (req, context) => {
  try {
    if (req.method === "GET") return await listPublic(req);
    if (req.method === "POST") return await createQuestion(req, context);
    return fail("Phương thức không được hỗ trợ.", 405);
  } catch (err) {
    if (err.status) return fail(err.message, err.status);        // lỗi dữ liệu người dùng (quá dài, sai định dạng)
    logError("questions " + req.method, err);                    // log: mã + thông báo đã lọc, không có bí mật
    return json({ error: "Có lỗi xảy ra. Vui lòng thử lại sau.", code: errorCode(err) }, 500);
  }
};

async function listPublic(req) {
  const url = new URL(req.url);
  const cat = url.searchParams.get("category");
  const category = CATEGORIES.includes(cat) ? cat : null;
  const offset = Math.min(Math.max(parseInt(url.searchParams.get("offset") || "0", 10) || 0, 0), 10000);
  const term = (url.searchParams.get("q") || "").replace(/\s+/g, " ").trim().slice(0, 80);

  const sql = getSql();
  // Chỉ lấy câu hỏi đã duyệt. KHÔNG bao giờ join bảng question_contacts ở đây.
  // Tìm kiếm: mọi từ gõ vào phải xuất hiện (không phân biệt dấu/hoa thường) trong tiêu đề, nội dung hoặc câu trả lời.
  const rows = await sql`
    with base as (
      select q.id, q.created_at, q.category, q.title, q.body, q.display_name, q.status,
        coalesce(
          json_agg(json_build_object(
            'id', a.id, 'body', a.body, 'source_url', a.source_url,
            'verified', a.verified, 'created_at', a.created_at
          ) order by a.verified desc, a.created_at) filter (where a.id is not null),
          '[]'::json
        ) as answers,
        vn_fold(q.title || ' ' || q.body || ' ' || coalesce(string_agg(a.body, ' '), '')) as hay
      from questions q
      left join answers a on a.question_id = q.id
      where q.status in ('approved', 'answered')
        and (${category}::text is null or q.category = ${category}::text)
      group by q.id
    )
    select id, created_at, category, title, body, display_name, status, answers
    from base
    where not exists (
      select 1 from unnest(string_to_array(vn_fold(${term}::text), ' ')) w
      where w <> '' and position(w in hay) = 0)
    order by created_at desc, id desc
    limit ${PAGE_SIZE + 1} offset ${offset}`;

  const hasMore = rows.length > PAGE_SIZE;
  const items = rows.slice(0, PAGE_SIZE).map(({ status, ...r }) => ({
    ...r,
    answers: typeof r.answers === "string" ? JSON.parse(r.answers) : r.answers,
    // Chỉ câu hỏi đã trả lời mới có trang riêng
    url: status === "answered" ? questionPath(r.id, r.title) : null,
  }));
  return json({ items, hasMore });
}

async function createQuestion(req, context) {
  if (!sameOrigin(req)) return fail("Yêu cầu không hợp lệ.", 403);
  const input = await readJson(req);

  // Bẫy spam: ô "website" bị ẩn, người thật không điền. Bot điền → giả vờ thành công.
  if (clean(input.website) !== "") return json({ ok: true });

  if (input.consent !== true) return fail("Bạn cần đồng ý về việc xử lý dữ liệu cá nhân để gửi câu hỏi.");

  const v = validateQuestion(input);
  if (v.error) return fail(v.error);

  const contact = clean(input.contact).slice(0, 200);
  if (clean(input.contact).length > 200) return fail("Thông tin liên lạc tối đa 200 ký tự.");

  // Chống link rác
  const links = (v.value.title + " " + v.value.body).match(/https?:\/\/|www\./gi) || [];
  if (links.length > 2) return fail("Vui lòng không dán nhiều đường link vào câu hỏi.");

  const sql = getSql();
  const ipHash = hashIp(clientIp(req, context));
  if ((await countEvents(sql, "ask", ipHash, 60)) >= MAX_PER_HOUR ||
      (await countEvents(sql, "ask", ipHash, 1440)) >= MAX_PER_DAY) {
    return fail("Bạn đã gửi quá nhiều câu hỏi. Vui lòng thử lại sau ít phút.", 429);
  }
  await recordEvent(sql, "ask", ipHash);

  const { category, title, body, display_name } = v.value;
  // Một lệnh duy nhất: lưu câu hỏi (pending) + lưu liên lạc ở bảng riêng (nếu có)
  await sql`
    with q as (
      insert into questions (category, title, body, display_name, status)
      values (${category}, ${title}, ${body}, ${display_name}, 'pending')
      returning id
    )
    insert into question_contacts (question_id, contact)
    select id, ${contact}::text from q where ${contact}::text <> ''`;

  return json({ ok: true });
}

export const config = { path: "/api/questions" };
