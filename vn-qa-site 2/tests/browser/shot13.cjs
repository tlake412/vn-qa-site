// Biểu mẫu gửi câu hỏi hiện mã lỗi khi máy chủ lỗi (mã DB hoặc HTTP 5xx không có JSON)
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const root = require('path').join(__dirname, '..', '..', 'public'); let mode = 'code';
const srv = http.createServer((req, res) => { const p = req.url.split('?')[0]; const j = (o, s) => { res.statusCode = s || 200; res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(o)); };
  if (p === '/api/questions' && req.method === 'POST') { req.resume(); return req.on('end', () => {
    if (mode === 'code') return j({ error: 'Có lỗi xảy ra. Vui lòng thử lại sau.', code: 'DB_42P01' }, 500);
    if (mode === 'html502') { res.statusCode = 502; res.setHeader('content-type', 'text/html'); return res.end('<h1>Bad gateway</h1>'); }
    if (mode === 'bad') return j({ error: 'Tiêu đề cần ít nhất 5 ký tự.' }, 400);
    return j({ ok: true }); }); }
  if (p === '/api/questions' || p === '/api/home') return j(p === '/api/home' ? { top: [], sections: [] } : { items: [], hasMore: false }); if (p === '/api/deadlines') return j({ items: [] }); if (p === '/api/lead') return j({ kinds: {} });
  let f = p === '/' ? '/index.html' : p; f = path.join(root, f); if (!fs.existsSync(f)) { res.statusCode = 404; return res.end(); }
  res.setHeader('content-type', { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' }[path.extname(f)]); res.end(fs.readFileSync(f)); }).listen(8803, async () => {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 390, height: 844 } }); const errs = []; pg.on('pageerror', e => errs.push(e.message));
  const ok = (n, c) => { console.log((c ? 'ok   ' : 'FAIL ') + n); if (!c) process.exitCode = 1; };
  await pg.goto('http://localhost:8803/'); await pg.waitForTimeout(300);
  const fill = async () => { await pg.selectOption('#category', 'Khác'); await pg.fill('#title', 'Tiêu đề thử nghiệm'); await pg.fill('#body', 'Nội dung thử nghiệm đủ dài.'); await pg.check('#consent'); await pg.click('#sendBtn'); await pg.waitForTimeout(400); };
  await fill(); let t = await pg.locator('#msg').innerText(); ok('server code shown', t.includes('Có lỗi xảy ra') && t.includes('(mã lỗi: DB_42P01)'));
  mode = 'html502'; await fill(); t = await pg.locator('#msg').innerText(); ok('non-JSON 502 shows HTTP code', t.includes('(mã lỗi: HTTP 502)'));
  mode = 'bad'; await fill(); t = await pg.locator('#msg').innerText(); ok('validation error has no code', t.includes('Tiêu đề cần') && !t.includes('mã lỗi'));
  mode = 'ok'; await fill(); t = await pg.locator('#msg').innerText(); ok('success unchanged', t.includes('Cảm ơn bạn'));
  ok('no page errors', errs.length === 0); await b.close(); srv.close(); });
