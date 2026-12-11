// Công khai (chỉ đọc): GET /api/home → "Được xem nhiều nhất" (10 câu) + 5 câu mới nhất của mỗi chủ đề.
// Chỉ câu hỏi ĐÃ TRẢ LỜI (status = 'answered'). Không đọc bảng question_contacts, không trả nội dung câu hỏi.
import { CATEGORIES, getSql, json, fail, questionPath } from "./lib/shared.js";

export default async (req) => {
  try {
    if (req.method !== "GET") return fail("Phương thức không được hỗ trợ.", 405);
    const sql = getSql();
    const top = await sql`
      select id, title, category, views from questions
      where status = 'answered'
      order by views desc, created_at desc, id desc
      limit 10`;
    const sections = [];
    for (const category of CATEGORIES) {
      const items = await sql`
        select id, title, created_at from questions
        where status = 'answered' and category = ${category}
        order by created_at desc, id desc
        limit 5`;
      sections.push({ category, items: items.map((q) => ({ id: q.id, title: q.title, created_at: q.created_at, url: questionPath(q.id, q.title) })) });
    }
    return json({
      top: top.map((q) => ({ id: q.id, title: q.title, category: q.category, views: q.views, url: questionPath(q.id, q.title) })),
      sections,
    }, 200, { "cache-control": "public, max-age=60" });
  } catch (err) {
    console.error(err);
    return fail("Có lỗi xảy ra. Vui lòng thử lại sau.", 500);
  }
};

export const config = { path: "/api/home" };
