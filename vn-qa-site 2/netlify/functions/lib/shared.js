// Mã dùng chung cho các Netlify Function.
// DATABASE_URL chỉ được đọc ở đây (phía máy chủ), không bao giờ gửi cho trình duyệt.
import { neon } from "@neondatabase/serverless";
import crypto from "node:crypto";

export const CATEGORIES = ["Visa & pobyt", "Thuế & EET", "Tài chính", "Vé máy bay", "Khác"];
export const ANON = "Ẩn danh";

// Lỗi có mã ngắn để hiện cho người quản trị (không chứa bí mật).
function coded(appCode, message) {
  return Object.assign(new Error(message), { appCode });
}

// Lấy chuỗi kết nối sạch từ biến môi trường: bỏ khoảng trắng, dấu nháy, tiền tố "psql" nếu lỡ dán cả lệnh.
export function normalizeDbUrl(raw) {
  if (!raw || !String(raw).trim()) throw coded("ENV_DB_URL_MISSING", "DATABASE_URL chưa được cài đặt trong Netlify.");
  const m = /postgres(?:ql)?:\/\/[^\s'"]+/i.exec(String(raw));
  if (!m) throw coded("ENV_DB_URL_FORMAT", "DATABASE_URL không phải chuỗi kết nối Postgres (phải bắt đầu bằng postgresql://).");
  return m[0];
}

export function getSql() {
  return neon(normalizeDbUrl(process.env.DATABASE_URL));
}

// Mã lỗi ngắn, an toàn để trả về trình duyệt: không chứa chuỗi kết nối, mật khẩu hay nội dung lỗi gốc.
export function errorCode(err) {
  if (err?.appCode) return err.appCode;
  const c = String(err?.code ?? err?.sourceError?.code ?? "");
  if (/^[0-9A-Z]{5}$/.test(c) && /\d/.test(c)) return "DB_" + c;                 // SQLSTATE: 28P01 sai mật khẩu, 42P01 thiếu bảng, 3D000 sai tên database...
  if (/^(ENOTFOUND|ECONNREFUSED|ECONNRESET|ETIMEDOUT|EAI_AGAIN|UND_ERR_[A-Z_]+)$/.test(c)) return "NET_" + c;
  const m = String(err?.message ?? "");
  if (/password authentication failed/i.test(m)) return "DB_28P01";
  if (/fetch failed|Error connecting to database/i.test(m)) return "NET_CONNECT";
  return "ERR_UNKNOWN";
}

// Xoá mọi thứ nhạy cảm khỏi một đoạn chữ trước khi ghi log.
function scrub(text) {
  let s = String(text ?? "").slice(0, 300).replace(/postgres(?:ql)?:\/\/\S+/gi, "[url]");
  const secrets = [process.env.ADMIN_PASSWORD, process.env.DATABASE_URL];
  try {
    const u = new URL(normalizeDbUrl(process.env.DATABASE_URL));
    secrets.push(decodeURIComponent(u.password), u.password, u.username, u.hostname);
  } catch { /* chuỗi kết nối chưa hợp lệ: bỏ qua */ }
  for (const x of secrets) if (x && String(x).length >= 4) s = s.split(String(x)).join("[hidden]");
  return s;
}

// Ghi log lỗi thật: chỉ vị trí, mã, tên và thông báo đã lọc. Không bao giờ ghi chuỗi kết nối hay bí mật.
export function logError(where, err) {
  console.error(JSON.stringify({ where, code: errorCode(err), name: String(err?.name ?? "").slice(0, 60), message: scrub(err?.message) }));
}

export function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extraHeaders },
  });
}

export function fail(message, status = 400) {
  return json({ error: message }, status);
}

// Chỉ chấp nhận yêu cầu từ chính trang web này (chống gửi tự động từ nơi khác)
export function sameOrigin(req) {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === new URL(req.url).host;
  } catch {
    return false;
  }
}

export async function readJson(req, maxBytes = 20000) {
  const text = await req.text();
  if (text.length > maxBytes) throw Object.assign(new Error("Nội dung quá dài."), { status: 413 });
  try {
    const data = JSON.parse(text);
    if (!data || typeof data !== "object") throw 0;
    return data;
  } catch {
    throw Object.assign(new Error("Dữ liệu không hợp lệ."), { status: 400 });
  }
}

export function clientIp(req, context) {
  return (
    context?.ip ||
    req.headers.get("x-nf-client-connection-ip") ||
    (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() ||
    "unknown"
  );
}

// Lưu mã băm (không lưu IP thật) để giới hạn tốc độ
export function hashIp(ip) {
  return crypto.createHash("sha256").update(ip + "|" + process.env.DATABASE_URL).digest("hex");
}

export async function countEvents(sql, kind, ipHash, minutes) {
  const rows = await sql`
    select count(*)::int as n from rate_events
    where kind = ${kind} and ip_hash = ${ipHash}
      and created_at > now() - make_interval(mins => ${minutes}::int)`;
  return rows[0].n;
}

export async function recordEvent(sql, kind, ipHash) {
  await sql`insert into rate_events (kind, ip_hash) values (${kind}, ${ipHash})`;
  await sql`delete from rate_events where created_at < now() - interval '2 days'`;
}

function clean(s) {
  return String(s ?? "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim();
}

// Kiểm tra các trường của câu hỏi (dùng cho cả người dùng lẫn admin)
export function validateQuestion(input) {
  const category = clean(input.category);
  const title = clean(input.title).replace(/\s+/g, " ");
  const body = clean(input.body);
  const display_name = clean(input.display_name).replace(/\s+/g, " ") || ANON;

  if (!CATEGORIES.includes(category)) return { error: "Vui lòng chọn chủ đề." };
  if (title.length < 5 || title.length > 150) return { error: "Tiêu đề cần từ 5 đến 150 ký tự." };
  if (body.length < 10 || body.length > 3000) return { error: "Nội dung cần từ 10 đến 3000 ký tự." };
  if (display_name.length > 60) return { error: "Tên hiển thị tối đa 60 ký tự." };
  return { value: { category, title, body, display_name } };
}

// Link nguồn: chỉ cho phép http/https (chặn javascript: ...). Trả về null nếu để trống.
function cleanUrl(raw) {
  const rawUrl = clean(raw);
  if (!rawUrl) return { url: null };
  try {
    const u = new URL(rawUrl);
    if ((u.protocol !== "http:" && u.protocol !== "https:") || rawUrl.length > 500) throw 0;
    return { url: u.toString() };
  } catch {
    return { error: "Link nguồn phải bắt đầu bằng http:// hoặc https://" };
  }
}

export function validateAnswer(input) {
  const body = clean(input.body);
  const verified = input.verified === true;
  if (body.length < 1 || body.length > 5000) return { error: "Câu trả lời cần từ 1 đến 5000 ký tự." };
  const u = cleanUrl(input.source_url);
  if (u.error) return { error: u.error };
  return { value: { body, source_url: u.url, verified } };
}

// "Hạn quan trọng": tiêu đề, ngày (YYYY-MM-DD), ghi chú ngắn, link nguồn
export function validateDeadline(input) {
  const title = clean(input.title).replace(/\s+/g, " ");
  const note = clean(input.note);
  const date = clean(input.due_date);
  if (title.length < 3 || title.length > 120) return { error: "Tiêu đề cần từ 3 đến 120 ký tự." };
  if (note.length > 300) return { error: "Ghi chú tối đa 300 ký tự." };
  const d = /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(date + "T00:00:00Z") : null;
  if (!d || Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== date) return { error: "Ngày không hợp lệ." };
  const u = cleanUrl(input.source_url);
  if (u.error) return { error: u.error };
  return { value: { title, due_date: date, note: note || null, source_url: u.url } };
}

// Đường dẫn đẹp cho từng câu hỏi: /hoi-dap/123-gia-han-the-cu-tru
export function slugify(title) {
  return String(title)
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d").replace(/Đ/g, "d")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/, "");
}
export function questionPath(id, title) {
  const slug = slugify(title);
  return "/hoi-dap/" + id + (slug ? "-" + slug : "");
}

// ---- Trang HTML do máy chủ tạo (header của netlify.toml không áp dụng cho Function, nên đặt ở đây) ----
export const SITE_NAME = "[TÊN THƯƠNG HIỆU]";
export const LEGAL_LINE = "Luật, phí và hạn nộp vui lòng kiểm tra lại với văn phòng.";
export const FOOTER_LINE = "Thông tin mang tính tham khảo, không phải tư vấn pháp lý hay thuế cá nhân. Luật, phí và hạn nộp vui lòng kiểm tra lại với văn phòng.";
// Site thử nghiệm: noindex. Khi ra mắt: đặt biến môi trường SITE_INDEXING=on trong Netlify (xem SETUP.md).
export const indexingOn = () => process.env.SITE_INDEXING === "on";

export function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

export function htmlResponse(html, status = 200, extra = {}) {
  const headers = {
    "content-type": "text/html; charset=utf-8",
    "x-content-type-options": "nosniff",
    "x-frame-options": "DENY",
    "referrer-policy": "strict-origin-when-cross-origin",
    "content-security-policy":
      "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
    ...extra,
  };
  if (!indexingOn()) headers["x-robots-tag"] = "noindex, nofollow";
  return new Response(html, { status, headers });
}

// Khung trang HTML dùng chung cho các trang tạo ở máy chủ
export function pageShell({ title, head = "", body, share = false, script = "" }) {
  const robots = indexingOn() ? "" : '<meta name="robots" content="noindex, nofollow">\n';
  return `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
${robots}${head}<link rel="stylesheet" href="/style.css">
</head>
<body>
<div class="topbar"><div class="wrap"><span class="star">★</span> <a class="brand" href="/">${esc(SITE_NAME)}</a></div></div>
${body}
<footer>
  <div class="wrap">
    <p class="disclaimer">${esc(FOOTER_LINE)}</p>
    <p><a href="/privacy.html">Chính sách quyền riêng tư</a></p>
  </div>
</footer>
${share ? '<script src="/share.js" defer></script>\n' : ""}${script ? `<script src="${esc(script)}" defer></script>\n` : ""}</body>
</html>`;
}

export function notFoundPage() {
  const html = pageShell({
    title: "Không tìm thấy trang – " + SITE_NAME,
    body: `<main class="wrap"><section><h2>Không tìm thấy trang này</h2>
<p class="status-line">Trang có thể chưa được duyệt hoặc đã bị xoá.</p>
<p class="more"><a class="btn btn-red" href="/">Về trang hỏi đáp</a></p></section></main>`,
  });
  return htmlResponse(html, 404, { "cache-control": "no-store" });
}

// Nút chia sẻ: Facebook (link), Zalo/ứng dụng khác (bảng chia sẻ của điện thoại), sao chép link.
// Không dùng script của bên thứ ba (nhanh hơn, không theo dõi người dùng).
export function shareBlock(absUrl) {
  return `<div class="share">
  <p class="share-title">Chia sẻ trang này:</p>
  <div class="share-actions">
    <a class="btn btn-small btn-fb" href="https://www.facebook.com/sharer/sharer.php?u=${esc(encodeURIComponent(absUrl))}" target="_blank" rel="noopener noreferrer">Facebook</a>
    <button class="btn btn-small btn-zalo" type="button" data-share="native" data-url="${esc(absUrl)}">Zalo / ứng dụng khác</button>
    <button class="btn btn-small btn-ghost" type="button" data-share="copy" data-url="${esc(absUrl)}">Sao chép link</button>
  </div>
  <p class="share-msg" role="status" aria-live="polite"></p>
</div>`;
}

function validYmd(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s + "T00:00:00Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

// Yêu cầu báo giá vé: tuyến, ngày, số hành khách, Zalo. KHÔNG thu tên/hộ chiếu (tối thiểu dữ liệu).
export function validateQuote(input, today) {
  const origin = clean(input.origin).replace(/\s+/g, " ");
  const destination = clean(input.destination).replace(/\s+/g, " ");
  const zalo = clean(input.zalo).replace(/\s+/g, " ");
  const depart = clean(input.depart_date);
  const ret = clean(input.return_date);
  const adults = Number(input.adults);
  const children = input.children === "" || input.children == null ? 0 : Number(input.children);

  if (origin.length < 2 || origin.length > 60) return { error: "Vui lòng nhập nơi đi (2–60 ký tự)." };
  if (destination.length < 2 || destination.length > 60) return { error: "Vui lòng nhập nơi đến (2–60 ký tự)." };
  if (!validYmd(depart)) return { error: "Ngày đi không hợp lệ." };
  if (depart < today) return { error: "Ngày đi không được ở quá khứ." };
  if (depart > addDays(today, 540)) return { error: "Ngày đi quá xa (tối đa khoảng 18 tháng)." };
  if (ret && !validYmd(ret)) return { error: "Ngày về không hợp lệ." };
  if (ret && ret < depart) return { error: "Ngày về phải sau ngày đi." };
  if (ret && ret > addDays(depart, 540)) return { error: "Ngày về quá xa." };
  if (!Number.isInteger(adults) || adults < 1 || adults > 9) return { error: "Số người lớn từ 1 đến 9." };
  if (!Number.isInteger(children) || children < 0 || children > 8) return { error: "Số trẻ em từ 0 đến 8." };
  if (zalo.length < 3 || zalo.length > 100) return { error: "Vui lòng nhập Zalo (số điện thoại hoặc tên Zalo)." };
  return { value: { origin, destination, depart_date: depart, return_date: ret || null, adults, children, zalo } };
}

// Ngày hôm nay theo giờ Séc (YYYY-MM-DD)
export const pragueToday = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Prague" });
export function addDays(ymd, n) {
  const d = new Date(ymd + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export { clean };
