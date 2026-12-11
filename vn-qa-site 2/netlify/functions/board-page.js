// GET /viec-lam và /nha-o → bảng tin tạo ở máy chủ (không cần JavaScript để xem/lọc/tìm; link lọc chia sẻ được).
// Chỉ hiện tin đã duyệt và còn trong 30 ngày kể từ lúc duyệt. Liên hệ chỉ hiện ở tin đã duyệt (người đăng đã đồng ý).
import {
  getSql, htmlResponse, esc, SITE_NAME, pageShell, notFoundPage,
} from "./lib/shared.js";
import { BOARDS, CITIES, LIVE_DAYS, boardByPath, categoryLabel, bandLabel } from "./lib/listings.js";

const PAGE = 10;

const opts = (pairs, selected, first) =>
  `<option value="">${esc(first)}</option>` +
  pairs.map(([v, l]) => `<option value="${esc(v)}"${v === selected ? " selected" : ""}>${esc(l)}</option>`).join("");

export default async (req) => {
  try {
    const url = new URL(req.url);
    const kind = boardByPath(url.pathname.replace(/\/+$/, ""));
    if (req.method !== "GET" || !kind) return notFoundPage();
    const B = BOARDS[kind], O = BOARDS[B.other];

    // Bộ lọc: chỉ nhận giá trị nằm trong danh sách cho phép
    const p = url.searchParams;
    const pick = (name, allowed) => (allowed.includes(p.get(name)) ? p.get(name) : null);
    const city = pick("city", CITIES);
    const category = pick("category", B.categories.map((c) => c[0]));
    const band = pick("band", B.bands.map((b) => b[0]));
    const acc = kind === "job" && p.get("acc") === "1" ? true : null;
    const term = (p.get("q") || "").replace(/\s+/g, " ").trim().slice(0, 80);
    const offset = Math.min(Math.max(parseInt(p.get("offset") || "0", 10) || 0, 0), 5000);

    const sql = getSql();
    const rows = await sql`
      select id, category, city, title, body, band, amount_text, has_housing, contact, approved_at,
             greatest(0, ceil(extract(epoch from (approved_at + make_interval(days => ${LIVE_DAYS}::int) - now())) / 86400.0))::int as days_left
      from listings
      where kind = ${kind} and status = 'approved'
        and approved_at > now() - make_interval(days => ${LIVE_DAYS}::int)
        and (${city}::text is null or city = ${city}::text)
        and (${category}::text is null or category = ${category}::text)
        and (${band}::text is null or band = ${band}::text)
        and (${acc}::boolean is not true or has_housing)
        and not exists (
          select 1 from unnest(string_to_array(vn_fold(${term}::text), ' ')) w
          where w <> '' and position(w in vn_fold(title || ' ' || body || ' ' || tags)) = 0)
      order by approved_at desc, id desc
      limit ${PAGE + 1} offset ${offset}`;

    const hasMore = rows.length > PAGE;
    const cards = rows.slice(0, PAGE).map((r) => `<article class="card">
  <div class="meta"><span class="tag">${esc(categoryLabel(kind, r.category))}</span><span class="tag">${esc(r.city)}</span>${r.has_housing ? '<span class="badge">Có chỗ ở</span>' : ""}</div>
  <h3>${esc(r.title)}</h3>
  <p class="text">${esc(r.body)}</p>
  <p class="pay"><strong>${esc(B.bandLabel)}:</strong> ${esc(bandLabel(kind, r.band))}${r.amount_text ? " · " + esc(r.amount_text) : ""}</p>
  <p class="contact">📞 Liên hệ: <strong>${esc(r.contact)}</strong></p>
  <p class="by">Đăng ${esc(new Date(r.approved_at).toLocaleDateString("vi-VN", { timeZone: "Europe/Prague" }))} · còn ${r.days_left} ngày</p>
</article>`).join("\n");

    const qs = new URLSearchParams();
    for (const [k, v] of [["q", term], ["city", city], ["category", category], ["band", band], ["acc", acc ? "1" : ""]]) if (v) qs.set(k, v);
    qs.set("offset", String(offset + PAGE));
    const more = hasMore ? `<p class="more"><a class="btn btn-red" href="${esc(B.path + "?" + qs.toString())}">Xem thêm</a></p>` : "";

    const filters = `<form class="filters" method="get" action="${esc(B.path)}" role="search">
  <label for="q" class="sr">Tìm kiếm</label>
  <input type="search" id="q" name="q" maxlength="80" value="${esc(term)}" placeholder="Tìm… (gõ không dấu cũng được, ví dụ: ${kind === "job" ? "tim viec cheb" : "thue phong praha"})">
  <div class="filter-row">
    <select name="city" aria-label="Thành phố">${opts(CITIES.map((c) => [c, c]), city, "Mọi thành phố")}</select>
    <select name="category" aria-label="Danh mục">${opts(B.categories, category, "Mọi danh mục")}</select>
    <select name="band" aria-label="${esc(B.bandLabel)}">${opts(B.bands, band, B.bandLabel + ": tất cả")}</select>
  </div>
  ${kind === "job" ? `<label class="check"><input type="checkbox" name="acc" value="1"${acc ? " checked" : ""}> <span>Chỉ tin có chỗ ở</span></label>` : ""}
  <button class="btn btn-red btn-small" type="submit">Tìm / Lọc</button>
</form>`;

    const form = `<section id="dang-tin">
  <h2>Đăng tin ${esc(B.title.toLowerCase())}</h2>
  <form class="form-card" id="postForm" data-kind="${kind}" novalidate>
    <p class="warn" role="note">⚠️ Không ghi số hộ chiếu, số thẻ cư trú, rodné číslo.</p>
    <label for="p_category">Danh mục <span class="req">*</span></label>
    <select id="p_category">${opts(B.categories, null, "– Chọn –")}</select>
    <label for="p_city">Thành phố <span class="req">*</span></label>
    <select id="p_city">${opts(CITIES.map((c) => [c, c]), null, "– Chọn –")}</select>
    <label for="p_title">Tiêu đề <span class="req">*</span></label>
    <input type="text" id="p_title" maxlength="100" autocomplete="off">
    <label for="p_body">Nội dung <span class="req">*</span></label>
    <textarea id="p_body" maxlength="1500"></textarea>
    <label for="p_band">${esc(B.bandLabel)} <span class="req">*</span></label>
    <select id="p_band">${opts(B.bands, null, "– Chọn –")}</select>
    <label for="p_amount">Ghi chú mức giá (không bắt buộc)</label>
    <input type="text" id="p_amount" maxlength="40" autocomplete="off" placeholder="${kind === "job" ? "Ví dụ: 150 Kč/giờ" : "Ví dụ: 9.500 Kč + điện nước"}">
    ${kind === "job" ? '<label class="check"><input type="checkbox" id="p_housing"> <span>Có chỗ ở</span></label>' : ""}
    <label for="p_contact">Zalo hoặc số điện thoại <span class="req">*</span></label>
    <input type="text" id="p_contact" maxlength="100" autocomplete="off">
    <div class="hp" aria-hidden="true"><label>Đừng điền ô này <input type="text" id="p_website" tabindex="-1" autocomplete="off"></label></div>
    <div class="consent">
      <input type="checkbox" id="p_consent">
      <label for="p_consent">Tôi đồng ý <strong>hiển thị công khai</strong> Zalo/số điện thoại trên tin đăng này (sau khi được duyệt, trong ${LIVE_DAYS} ngày) và cho ${esc(SITE_NAME)} lưu dữ liệu 12 tháng, theo GDPR. Xem <a href="/privacy.html" target="_blank" rel="noopener">Chính sách quyền riêng tư</a>. <span class="req">*</span></label>
    </div>
    <p class="hint">Tin được duyệt trước khi đăng và tự ẩn sau ${LIVE_DAYS} ngày.</p>
    <div class="submit-row"><button class="btn btn-red" type="submit" id="p_send">Gửi tin để duyệt</button></div>
    <div class="msg" id="p_msg" role="status" aria-live="polite"></div>
  </form>
</section>`;

    const body = `<main class="wrap">
<a class="back" href="/">← Trang chủ</a>
<section>
  <h2>${esc(B.title)}</h2>
  <p class="status-line">Tin được duyệt trước khi đăng và tự ẩn sau ${LIVE_DAYS} ngày. Không chuyển tiền trước khi gặp trực tiếp và kiểm tra giấy tờ. · <a href="${esc(O.path)}">${esc(O.title)}</a></p>
  ${filters}
  <div class="feed">${cards || `<p class="empty">Chưa có tin phù hợp. Hãy thử bỏ bớt bộ lọc, hoặc đăng tin của bạn bên dưới.</p>`}</div>
  ${more}
</section>
${form}
</main>`;
    const head = `<meta name="description" content="${esc(B.title)} cho người Việt tại Séc: tin đã được duyệt, cập nhật trong ${LIVE_DAYS} ngày.">\n`;
    return htmlResponse(pageShell({ title: `${B.title} – ${SITE_NAME}`, head, body, script: "/board.js" }), 200, { "cache-control": "public, max-age=30" });
  } catch (err) {
    console.error(err);
    return htmlResponse(pageShell({ title: "Lỗi", body: '<main class="wrap"><section><p class="status-line">Có lỗi xảy ra. Vui lòng thử lại sau.</p></section></main>' }), 500, { "cache-control": "no-store" });
  }
};

export const config = { path: ["/viec-lam", "/nha-o"] };
