// Công khai: GET /hoi-dap/123-tieu-de → trang riêng cho một câu hỏi ĐÃ TRẢ LỜI (xem trước đẹp khi gửi qua Facebook/Zalo).
// Không bao giờ đọc bảng question_contacts.
import {
  getSql, htmlResponse, esc, questionPath, SITE_NAME, LEGAL_LINE,
  pageShell, notFoundPage, shareBlock, logError,
} from "./lib/shared.js";

function safeUrl(u) {
  try {
    const x = new URL(u);
    return x.protocol === "http:" || x.protocol === "https:" ? x : null;
  } catch {
    return null;
  }
}

export default async (req) => {
  try {
    const url = new URL(req.url);
    const m = /^\/hoi-dap\/(\d{1,12})(?:-[^/]*)?\/?$/.exec(url.pathname);
    if (req.method !== "GET" || !m) return notFoundPage();
    const id = Number(m[1]);

    const sql = getSql();
    const rows = await sql`
      select q.id, q.created_at, q.category, q.title, q.body, q.display_name,
        coalesce(
          json_agg(json_build_object('body', a.body, 'source_url', a.source_url, 'verified', a.verified)
                   order by a.verified desc, a.created_at) filter (where a.id is not null),
          '[]'::json) as answers
      from questions q
      left join answers a on a.question_id = q.id
      where q.id = ${id}::bigint and q.status = 'answered'
      group by q.id`;
    if (!rows.length) return notFoundPage();
    const q = rows[0];
    const answers = typeof q.answers === "string" ? JSON.parse(q.answers) : q.answers;
    if (!answers.length) return notFoundPage();

    const canonical = questionPath(q.id, q.title);
    if (url.pathname !== canonical) {
      return new Response(null, { status: 301, headers: { location: canonical, "cache-control": "public, max-age=300" } });
    }

    const abs = url.origin + canonical;
    const ogImg = url.origin + "/og-preview.png";
    const date = new Date(q.created_at).toLocaleDateString("vi-VN", { timeZone: "Europe/Prague" });
    const desc = answers[0].body.replace(/\s+/g, " ").slice(0, 160);

    const head = `<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(abs)}">
<meta property="og:type" content="article">
<meta property="og:locale" content="vi_VN">
<meta property="og:site_name" content="${esc(SITE_NAME)}">
<meta property="og:title" content="${esc(q.title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(abs)}">
<meta property="og:image" content="${esc(ogImg)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(SITE_NAME)} – Hỏi đáp &amp; Dịch vụ tổng hợp">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(q.title)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${esc(ogImg)}">
`;

    const answerHtml = answers.map((a) => {
      const src = a.source_url && safeUrl(a.source_url);
      return `<div class="answer">
  <div class="answer-head"><span>Câu trả lời</span>${a.verified ? '<span class="badge">✔ Đã kiểm chứng</span>' : ""}</div>
  <p class="text">${esc(a.body)}</p>
  ${src ? `<p class="source">Nguồn: <a href="${esc(src.href)}" target="_blank" rel="noopener noreferrer nofollow">${esc(src.hostname)}</a></p>` : ""}
  <p class="legal">${esc(LEGAL_LINE)}</p>
</div>`;
    }).join("\n");

    const body = `<main class="wrap">
<a class="back" href="/">← Tất cả hỏi đáp</a>
<article class="card page-card">
  <div class="meta"><span class="tag">${esc(q.category)}</span><span>${esc(date)}</span></div>
  <h1>${esc(q.title)}</h1>
  <p class="text">${esc(q.body)}</p>
  <p class="by">— ${esc(q.display_name)}</p>
  <div class="post-thread">${answerHtml}</div>
</article>
${shareBlock(abs)}
<p class="more"><a class="btn btn-red" href="/#hoi">Gửi câu hỏi của anh/chị</a></p>
</main>`;

    return htmlResponse(pageShell({ title: `${q.title} – ${SITE_NAME}`, head, body, share: true }), 200, {
      "cache-control": "public, max-age=60",
    });
  } catch (err) {
    logError("question-page", err);
    return htmlResponse(pageShell({ title: "Lỗi", body: '<main class="wrap"><section><p class="status-line">Có lỗi xảy ra. Vui lòng thử lại sau.</p></section></main>' }), 500, { "cache-control": "no-store" });
  }
};

export const config = { path: "/hoi-dap/*" };
