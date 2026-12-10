// Công khai (chỉ đọc): GET /api/deadlines → các "Hạn quan trọng" sắp tới. Admin chỉnh sửa ở /admin.
import { getSql, json, fail } from "./lib/shared.js";

export default async (req) => {
  try {
    if (req.method !== "GET") return fail("Phương thức không được hỗ trợ.", 405);
    const sql = getSql();
    const items = await sql`
      select id, title, due_date::text as due_date, note, source_url
      from deadlines
      where due_date >= (now() at time zone 'Europe/Prague')::date
      order by due_date, id
      limit 20`;
    return json({ items });
  } catch (err) {
    console.error(err);
    return fail("Có lỗi xảy ra. Vui lòng thử lại sau.", 500);
  }
};

export const config = { path: "/api/deadlines" };
