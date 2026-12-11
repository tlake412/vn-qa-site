// GET  /api/lead → mô tả các phễu dịch vụ (chỉ cấu trúc form, KHÔNG có dữ liệu người dùng)
// POST /api/lead → lưu yêu cầu dịch vụ. CHỈ admin xem được. Không có endpoint công khai nào đọc bảng service_leads.
import {
  getSql, json, fail, sameOrigin, readJson, clientIp, hashIp, countEvents, recordEvent, clean, pragueToday,
} from "./lib/shared.js";
import { LEADS, validateLead } from "./lib/leads.js";

const MAX_PER_HOUR = 3;
const MAX_PER_DAY = 10;

export default async (req, context) => {
  try {
    if (req.method === "GET") {
      const res = json({ kinds: LEADS });
      res.headers.set("cache-control", "public, max-age=300");
      return res;
    }
    if (req.method !== "POST") return fail("Phương thức không được hỗ trợ.", 405);
    if (!sameOrigin(req)) return fail("Yêu cầu không hợp lệ.", 403);
    const input = await readJson(req);

    if (clean(input.website) !== "") return json({ ok: true });  // bẫy spam
    if (input.consent !== true) return fail("Bạn cần đồng ý về việc xử lý dữ liệu cá nhân để gửi yêu cầu.");

    const v = validateLead(input, pragueToday());
    if (v.error) return fail(v.error);

    const sql = getSql();
    const ipHash = hashIp(clientIp(req, context));
    if ((await countEvents(sql, "lead", ipHash, 60)) >= MAX_PER_HOUR ||
        (await countEvents(sql, "lead", ipHash, 1440)) >= MAX_PER_DAY) {
      return fail("Bạn đã gửi quá nhiều yêu cầu. Vui lòng thử lại sau ít phút.", 429);
    }
    await recordEvent(sql, "lead", ipHash);

    const { kind, details, contact } = v.value;
    await sql`insert into service_leads (kind, details, contact) values (${kind}, ${JSON.stringify(details)}::jsonb, ${contact})`;
    return json({ ok: true });
  } catch (err) {
    console.error(err);
    return fail(err.status ? err.message : "Có lỗi xảy ra. Vui lòng thử lại sau.", err.status || 500);
  }
};

export const config = { path: "/api/lead" };
