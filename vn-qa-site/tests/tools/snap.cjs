// Chụp ảnh điện thoại: node snap.js before|after
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const tag = process.argv[2], root = require('path').join(__dirname, '..', '..', 'public'), S = (process.env.TEST_TMP || '/tmp/vn-qa-tests') + '/';
fs.mkdirSync(S + 'shots', { recursive: true });
const L = (n, c, t) => ({ id: n, created_at: '2026-12-0' + (1 + n % 8) + 'T10:00:00Z', category: c, title: t, body: 'Mô tả ngắn của câu hỏi để thử bố cục hiển thị trên điện thoại.', display_name: 'Ẩn danh', url: '/hoi-dap/' + n + '-x',
  answers: [{ id: n, body: 'Bạn nên nộp hồ sơ trước khi thẻ hết hạn. Chi tiết: [CẦN XÁC MINH].', source_url: 'https://www.mvcr.cz/', verified: n % 2 === 0, created_at: '2026-12-02T10:00:00Z' }] });
const CATS = ['Visa & pobyt', 'Thuế & EET', 'Tài chính', 'Vé máy bay', 'Khác'];
const items = [L(1, CATS[0], 'Thẻ cư trú sắp hết hạn, nộp gia hạn khi nào?'), L(2, CATS[1], 'EET 2.0 có áp dụng cho quán nhỏ không?'), L(3, CATS[2], 'Mở tài khoản ngân hàng cần giấy tờ gì?'), L(4, CATS[3], 'Vé máy bay Tết nên đặt khi nào?'), L(6, CATS[0], 'Đổi hộ chiếu mới có phải đổi thẻ cư trú?'), L(8, CATS[4], 'Con mới sinh ở Séc cần làm giấy gì?')];
const home = { top: items.map((q, i) => ({ id: q.id, title: q.title, category: q.category, url: q.url, views: 120 - i * 17 })), sections: CATS.map(c => ({ category: c, items: items.filter(q => q.category === c).map(q => ({ id: q.id, title: q.title, url: q.url, created_at: q.created_at })) })) };
const ADM = { items: [{ id: 1, category: 'Visa & pobyt', title: 'Thẻ cư trú sắp hết hạn?', body: 'Nội dung câu hỏi.', display_name: 'Ẩn danh', status: 'pending', created_at: '2026-12-01T10:00:00Z', contact: 'Zalo 123', answers: [] }, { id: 2, category: 'Thuế & EET', title: 'EET 2.0 là gì?', body: 'Nội dung.', display_name: 'Ẩn danh', status: 'answered', created_at: '2026-11-20T10:00:00Z', contact: null, answers: [{ id: 5, body: 'Trả lời.', source_url: '', verified: true, created_at: '2026-11-21T10:00:00Z' }] }] };
const srv = http.createServer((req, res) => {
  const p = req.url.split('?')[0]; const j = o => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(o)); };
  if (p === '/api/questions') return j({ items, hasMore: false }); if (p === '/api/home') return j(home); if (p === '/api/deadlines') return j({ items: [{ id: 1, title: 'Hạn thử nghiệm (mẫu)', due_date: '2027-03-31', note: 'Ghi chú ngắn', source_url: '' }] });
  if (p === '/api/lead') return j({ kinds: {} });
  if (p.startsWith('/hoi-dap/')) { res.setHeader('content-type', 'text/html; charset=utf-8'); return res.end(fs.readFileSync(S + 'qp_snap.html')); }
  if (p === '/api/admin') { let b = ''; req.on('data', d => b += d); return req.on('end', () => { const a = JSON.parse(b).action; if (a === 'login') return j({ token: 't' }); if (a === 'list') return j(ADM);
    if (a === 'stats') return j({ overall: { n: 3, avg_h: 5.4, med_h: 4, imported: 0 }, backlog: { pending: 1, oldest_h: 30 }, imported: 0, categories: CATS.map(c => ({ category: c, total: 4, pending: 1, published: 3, verified: 2 })) });
    return j({ items: [] }); }); }
  let f = p === '/' ? '/index.html' : p; f = path.join(root, f); if (!fs.existsSync(f)) { res.statusCode = 404; return res.end(); }
  res.setHeader('content-type', { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' }[path.extname(f)]); res.end(fs.readFileSync(f));
}).listen(8801, async () => {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  let bytes = 0; pg.on('response', async r => { try { bytes += (await r.body()).length; } catch (e) {} });
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto('http://localhost:8801/', { waitUntil: 'networkidle' }); await pg.waitForTimeout(400);
  console.log('home transfer KB:', Math.round(bytes / 1024), 'height:', await pg.evaluate(() => document.documentElement.scrollHeight));
  await pg.screenshot({ path: S + `shots/${tag}-home-top.png` });
  await pg.screenshot({ path: S + `shots/${tag}-home-full.png`, fullPage: true });
  await pg.locator('#hoi').scrollIntoViewIfNeeded(); await pg.locator('#hoi').screenshot({ path: S + `shots/${tag}-ask-form.png` });
  await pg.goto('http://localhost:8801/hoi-dap/1-x', { waitUntil: 'networkidle' }); await pg.screenshot({ path: S + `shots/${tag}-question.png`, fullPage: true });
  await pg.goto('http://localhost:8801/admin.html'); await pg.fill('#pw', 'x'); await pg.click('button[type=submit]'); await pg.waitForTimeout(700); await pg.screenshot({ path: S + `shots/${tag}-admin.png`, fullPage: true });
  console.log('errors', JSON.stringify(errs)); await b.close(); srv.close();
});
