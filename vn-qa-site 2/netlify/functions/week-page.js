// Công khai: GET /tuan-nay → "Câu hỏi tuần này": câu hỏi đã duyệt có câu hỏi hoặc câu trả lời mới trong 7 ngày qua.
// Tạo HTML ở máy chủ (để chia sẻ link có bản xem trước). Không bao giờ đọc bảng question_contacts.
import {
  getSql, htmlResponse, esc, questionPath, SITE_NAME, LEGAL_LINE, pageShell, shareBlock, pragueToday, addDays,
} from "./lib/shared.js";

const fmt = (ymd) => ymd.slice(8, 10) + "/" + ymd.slice(5, 7);

export default async (req) => {
  try {
    if (req.method !== "GET") return htmlResponse("", 405);
    const sql = getSql();
    const rows = await sql`
      select q.id, q.category, q.title, q.status,
             max(a.body) filter (where a.verified) as verified_body,
             (array_agg(a.body order by a.created_at))[1] as first_body,
             bool_or(a.verified) as any_verified
      from questions q
      left join answers a on a.question_id = q.id
      where q.status in ('approved', 'answered')
      group by q.id
      having greatest(q.created_at, coalesce(max(a.created_at), q.created_at)) >= now() - interval '7 days'
      order by greatest(q.created_at, coalesce(max(a.created_at), q.created_at)) desc, q.id desc
      limit 30`;

    const today = pragueToday();
    const range = `${fmt(addDays(today, -7))} – ${fmt(today)}`;
    const abs = new URL(req.url).origin + "/tuan-nay";

    const items = rows.map((r) => {
      const snippet = (r.verified_body || r.first_body || "").replace(/\s+/g, " ").slice(0, 200);
      const titleHtml = r.status === "answered"
        ? `<a href="${esc(questionPath(r.id, r.title))}">${esc(r.title)}</a>`
        : esc(r.title);
      return `<article class="card">
  <div class="meta"><span class="tag">${esc(r.category)}</span>${r.any_verified ? '<span class="badge">✔ Đã kiểm chứng</span>' : ""}</div>
  <h3>${titleHtml}</h3>
  ${snippet ? `<p class="text">${esc(snippet)}${(r.verified_body || r.first_body || "").length > 200 ? "…" : ""}</p>
  <p class="legal">${esc(LEGAL_LINE)}</p>` : '<p class="waiting">Đang chờ câu trả lời…</p>'}
</article>`;
    }).join("\n");

    const head = `<meta name="description" content="Các câu hỏi và câu trả lời mới trong tuần (${esc(range)}).">
<link rel="canonical" href="${esc(abs)}">
<meta property="og:type" content="website">
<meta property="og:locale" content="vi_VN">
<meta property="og:site_name" content="${esc(SITE_NAME)}">
<meta property="og:title" content="Câu hỏi tuần này (${esc(range)})">
<meta property="og:description" content="Các câu hỏi và câu trả lời mới trong tuần, bằng tiếng Việt.">
<meta property="og:url" content="${esc(abs)}">
`;
    const body = `<main class="wrap">
<a class="back" href="/">← Tất cả hỏi đáp</a>
<section>
  <h2>Câu hỏi tuần này</h2>
  <p class="status-line">${esc(range)}</p>
  <div class="feed">${items || '<p class="empty">Tuần này chưa có câu hỏi mới. Hãy gửi câu hỏi của bạn!</p>'}</div>
  ${shareBlock(abs)}
  <p class="more"><a class="btn btn-red" href="/#hoi">Gửi câu hỏi của bạn</a></p>
</section>
</main>`;
    return htmlResponse(pageShell({ title: `Câu hỏi tuần này – ${SITE_NAME}`, head, body, share: true }), 200, {
      "cache-control": "public, max-age=60",
    });
  } catch (err) {
    console.error(err);
    return htmlResponse(pageShell({ title: "Lỗi", body: '<main class="wrap"><section><p class="status-line">Có lỗi xảy ra. Vui lòng thử lại sau.</p></section></main>' }), 500, { "cache-control": "no-store" });
  }
};

export const config = { path: "/tuan-nay" };
