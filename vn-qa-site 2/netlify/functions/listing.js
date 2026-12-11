// POST /api/listing → gửi tin Việc làm / Nhà ở. LUÔN lưu "pending"; chỉ hiện sau khi admin duyệt.
import {
  getSql, json, fail, sameOrigin, readJson, clientIp, hashIp, countEvents, recordEvent, clean,
} from "./lib/shared.js";
import { validateListing } from "./lib/listings.js";

const MAX_PER_HOUR = 3, MAX_PER_DAY = 6;

export default async (req, context) => {
  try {
    if (req.method !== "POST") return fail("Phương thức không được hỗ trợ.", 405);
    if (!sameOrigin(req)) return fail("Yêu cầu không hợp lệ.", 403);
    const input = await readJson(req);
    if (clean(input.website) !== "") return json({ ok: true }); // bẫy spam
    if (input.consent !== true) return fail("Bạn cần đồng ý hiển thị liên hệ và xử lý dữ liệu để đăng tin.");
    const v = validateListing(input);
    if (v.error) return fail(v.error);

    const sql = getSql();
    const ipHash = hashIp(clientIp(req, context));
    if ((await countEvents(sql, "listing", ipHash, 60)) >= MAX_PER_HOUR ||
        (await countEvents(sql, "listing", ipHash, 1440)) >= MAX_PER_DAY) {
      return fail("Bạn đã đăng quá nhiều tin. Vui lòng thử lại sau.", 429);
    }
    await recordEvent(sql, "listing", ipHash);

    const x = v.value;
    await sql`insert into listings (kind, category, city, title, body, band, amount_text, has_housing, contact, tags, status)
              values (${x.kind}, ${x.category}, ${x.city}, ${x.title}, ${x.body}, ${x.band}, ${x.amount_text},
                      ${x.has_housing}, ${x.contact}, ${x.tags}, 'pending')`;
    return json({ ok: true });
  } catch (err) {
    console.error(err);
    return fail(err.status ? err.message : "Có lỗi xảy ra. Vui lòng thử lại sau.", err.status || 500);
  }
};

export const config = { path: "/api/listing" };
