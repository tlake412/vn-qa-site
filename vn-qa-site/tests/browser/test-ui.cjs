// Kiểm thử trình duyệt di động (390x844): trang chủ + tìm kiếm + gửi câu hỏi + trang quản trị
const { chromium } = require("playwright");
const http = require("http"), fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..", "..", "public");

const CATS = ["Visa & pobyt", "Thuế & EET", "OSSZ & VZP", "Tài chính", "Vay & nợ", "Vé máy bay", "Hồ sơ visa khó", "Dịch thuật", "Bác sĩ & y tế", "Khác"];
let items = [
  { id: 1, created_at: "2026-12-12T09:00:00Z", category: "Visa & pobyt", title: "Gia hạn thẻ cư trú <b>XSS</b>", body: "Nộp hồ sơ trước bao lâu ạ?", display_name: "Chị Lan", status: "answered", contact: "Zalo 123", url: "/hoi-dap/1-gia-han", answers: [{ id: 1, body: "Nộp trước tối đa 120 ngày.", source_url: "https://www.mvcr.cz", verified: true }] },
  { id: 2, created_at: "2026-12-11T09:00:00Z", category: "OSSZ & VZP", title: "Thư xanh từ VZP", body: "Cần mang gì ra quầy?", display_name: "Ẩn danh", status: "pending", contact: "Zalo 999", url: null, answers: [] }
];
let failNextPost = false;
const apiReqs = [];

const srv = http.createServer((req, res) => {
  const u = new URL(req.url, "http://x");
  const p = u.pathname;
  const j = (o, s = 200) => { res.statusCode = s; res.setHeader("content-type", "application/json"); res.end(JSON.stringify(o)); };
  if (p.startsWith("/api/")) apiReqs.push(req.method + " " + p);
  if (p === "/api/questions" && req.method === "GET") {
    const q = (u.searchParams.get("q") || "").toLowerCase();
    const cat = u.searchParams.get("category") || "";
    const pub = items.filter((x) => x.status !== "pending" && (!cat || x.category === cat) && (!q || (x.title + " " + x.body).toLowerCase().includes(q)));
    return j({ categories: CATS, items: pub, hasMore: false });
  }
  if (p === "/api/questions" && req.method === "POST") {
    let raw = ""; req.on("data", (c) => (raw += c));
    req.on("end", () => {
      if (failNextPost) { failNextPost = false; return j({ error: "Có lỗi xảy ra. Vui lòng thử lại sau.", code: "DB_42P01" }, 500); }
      const d = JSON.parse(raw);
      items.unshift({ id: 3, created_at: new Date().toISOString(), category: d.category, title: d.title, body: d.body, display_name: d.display_name || "Ẩn danh", status: "pending", contact: d.contact || "", url: null, answers: [] });
      return j({ ok: true });
    });
    return;
  }
  if (p === "/api/admin" && req.method === "POST") {
    let raw = ""; req.on("data", (c) => (raw += c));
    req.on("end", () => {
      const d = JSON.parse(raw);
      if (d.action === "login") return d.password === "pw123456" ? j({ token: "tok" }) : j({ error: "Sai mật khẩu." }, 401);
      if (d.action === "list") return j({ categories: CATS, items });
      if (d.action === "setStatus") { const it = items.find((x) => x.id === d.id); if (it) it.status = d.status; return j({ ok: true }); }
      return j({ ok: true });
    });
    return;
  }
  const rel = p === "/" ? "/index.html" : (p === "/admin" ? "/admin.html" : p);
  const f = path.join(root, rel);
  if (!fs.existsSync(f)) { res.statusCode = 404; return res.end(); }
  res.setHeader("content-type", { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2" }[path.extname(f)] || "application/octet-stream");
  res.end(fs.readFileSync(f));
}).listen(8805, async () => {
  const b = await chromium.launch();
  const pg = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; pg.on("pageerror", (e) => errs.push(e.message));
  const ok = (n, c) => { console.log((c ? "ok   " : "FAIL ") + n); if (!c) process.exitCode = 1; };

  let bytes = 0;
  pg.on("response", async (r) => { try { bytes += (await r.body()).length; } catch {} });
  await pg.goto("http://localhost:8805/", { waitUntil: "networkidle" });
  await pg.waitForSelector(".post-card");

  ok("home makes only 1 API call on load", apiReqs.length === 1 && apiReqs[0] === "GET /api/questions");
  ok("lightweight transfer < 160 KB", bytes < 160 * 1024);
  ok("XSS escaped in feed", await pg.locator(".post-card b").count() === 0 && (await pg.locator(".post-card h3").first().innerText()).includes("<b>XSS</b>"));
  ok("verified badge + legal line shown", (await pg.locator(".badge").count()) === 1 && (await pg.locator(".feed .legal").count()) === 1);

  // Gửi câu hỏi khi server lỗi 500 → hiện mã lỗi
  failNextPost = true;
  await pg.selectOption("#category", "OSSZ & VZP");
  await pg.fill("#title", "Hỏi về bảo hiểm VZP");
  await pg.fill("#body", "Tôi muốn hỏi cách đóng bảo hiểm VZP khi làm OSVČ.");
  await pg.check("#consent");
  await pg.click("#sendBtn");
  await pg.waitForSelector("#msg.err");
  ok("500 submit shows error code", (await pg.locator("#msg").innerText()).includes("(mã lỗi: DB_42P01)"));

  // Gửi lại thành công
  await pg.click("#sendBtn");
  await pg.waitForSelector("#msg.ok");
  ok("valid submit succeeds and resets form", (await pg.inputValue("#title")) === "");
  ok("no localStorage/cookie written on home", await pg.evaluate(() => localStorage.length === 0 && document.cookie === ""));

  // Trang quản trị: đăng nhập → thấy câu chờ duyệt → bấm Duyệt
  await pg.goto("http://localhost:8805/admin");
  await pg.fill("#pw", "pw123456");
  await pg.click("button[type=submit]");
  await pg.waitForSelector(".card");
  ok("admin shows pending questions + private contact", (await pg.locator(".private").first().innerText()).includes("Liên lạc"));
  await pg.click("text=✔ Duyệt");
  await pg.waitForTimeout(200);
  ok("no page errors", errs.length === 0);

  await b.close(); srv.close();
});
