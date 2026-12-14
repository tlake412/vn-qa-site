// Kiểm thử trình duyệt trang /giay-to-can-chuan-bi (desktop + 390px mobile, tick không lưu dữ liệu)
const { chromium } = require("playwright");
const http = require("http"), fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..", "..", "public");

const srv = http.createServer((req, res) => {
  const p = new URL(req.url, "http://x").pathname;
  const rel = p === "/giay-to-can-chuan-bi" ? "/giay-to-can-chuan-bi.html" : (p === "/" ? "/index.html" : p);
  const f = path.join(root, rel);
  if (!fs.existsSync(f)) { res.statusCode = 404; return res.end(); }
  res.setHeader("content-type", { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".png": "image/png" }[path.extname(f)] || "application/octet-stream");
  res.end(fs.readFileSync(f));
}).listen(8806, async () => {
  const b = await chromium.launch();
  const pg = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; pg.on("pageerror", (e) => errs.push(e.message));
  const ok = (n, c) => { console.log((c ? "ok   " : "FAIL ") + n); if (!c) process.exitCode = 1; };

  await pg.goto("http://localhost:8806/giay-to-can-chuan-bi", { waitUntil: "networkidle" });
  ok("3 service buttons rendered", (await pg.locator("#serviceTabs .chip").count()) === 3);
  ok("first service is Gia hạn pobyt", (await pg.locator("#ckTitle").innerText()) === "Gia hạn pobyt");
  ok("all items marked (CHƯA KIỂM TRA)", (await pg.locator(".ck-item").allInnerTexts()).every((t) => t.includes("(CHƯA KIỂM TRA)")));

  // Tick 2 items
  await pg.locator('.ck-item input[type="checkbox"]').nth(0).check();
  await pg.locator('.ck-item input[type="checkbox"]').nth(1).check();
  ok("progress updates to 2 / 4", (await pg.locator("#ckProgress").innerText()).includes("2 / 4"));
  ok("ticks are NOT saved to storage/cookies", await pg.evaluate(() => localStorage.length === 0 && sessionStorage.length === 0 && document.cookie === ""));

  // Switch to Đăng ký EET
  await pg.click('#serviceTabs button:has-text("Đăng ký EET")');
  ok("switches to Đăng ký EET with reset ticks", (await pg.locator("#ckTitle").innerText()) === "Đăng ký EET" && (await pg.locator("#ckProgress").innerText()).includes("0 / 4"));
  ok("no horizontal overflow at 390px", await pg.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
  ok("no page errors", errs.length === 0);

  await b.close(); srv.close();
});
