// Tạm tắt cho bản v1 (có thể xoá file này trên GitHub sau)
export default async () => new Response("Not Found", { status: 404, headers: { "x-robots-tag": "noindex, nofollow" } });
