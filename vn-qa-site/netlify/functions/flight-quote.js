// Công khai (chỉ ghi): POST /api/flight-quote → lưu yêu cầu báo giá vé máy bay. CHỈ admin xem được.
// Không có endpoint công khai nào đọc bảng flight_quotes.
import {
  getSql, json, fail, sameOrigin, readJson, clientIp, hashIp, countEvents, recordEvent,
  validateQuote, clean, pragueToday,
} from "./lib/shared.js";

const MAX_PER_HOUR = 3;
const MAX_PER_DAY = 10;

export default async (req, context) => {
  try {
    if (req.method !== "POST") return fail("Phương thức không được hỗ trợ.", 405);
    if (!sameOrigin(req)) return fail("Yêu cầu không hợp lệ.", 403);
    const input = await readJson(req);

    // Bẫy spam: bot điền ô ẩn → giả vờ thành công
    if (clean(input.website) !== "") return json({ ok: true });
    if (input.consent !== true) return fail("Bạn cần đồng ý về việc xử lý dữ liệu cá nhân để gửi yêu cầu.");

    const v = validateQuote(input, pragueToday());
    if (v.error) return fail(v.error);

    const sql = getSql();
    const ipHash = hashIp(clientIp(req, context));
    if ((await countEvents(sql, "quote", ipHash, 60)) >= MAX_PER_HOUR ||
        (await countEvents(sql, "quote", ipHash, 1440)) >= MAX_PER_DAY) {
      return fail("Bạn đã gửi quá nhiều yêu cầu. Vui lòng thử lại sau ít phút.", 429);
    }
    await recordEvent(sql, "quote", ipHash);

    const { origin, destination, depart_date, return_date, adults, children, zalo } = v.value;
    await sql`insert into flight_quotes (origin, destination, depart_date, return_date, adults, children, zalo)
              values (${origin}, ${destination}, ${depart_date}::date, ${return_date}::date, ${adults}, ${children}, ${zalo})`;
    return json({ ok: true });
  } catch (err) {
    console.error(err);
    return fail(err.status ? err.message : "Có lỗi xảy ra. Vui lòng thử lại sau.", err.status || 500);
  }
};

export const config = { path: "/api/flight-quote" };
