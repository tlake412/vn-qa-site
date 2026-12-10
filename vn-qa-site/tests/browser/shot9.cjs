const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = require('path').join(__dirname, '..', '..', 'public'), S = (process.env.TEST_TMP || '/tmp/vn-qa-tests') + '/';
const posted = [];
const srv = http.createServer((req, res) => {
  const p = req.url.split('?')[0]; const j = (o) => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(o)); };
  if (p === '/viec-lam') { res.setHeader('content-type', 'text/html; charset=utf-8'); return res.end(fs.readFileSync(S + 'board.html')); }
  if (p === '/api/listing') { let b = ''; req.on('data', d => b += d); return req.on('end', () => { posted.push(JSON.parse(b)); j({ ok: true }); }); }
  if (p === '/api/admin') { let b = ''; req.on('data', d => b += d); return req.on('end', () => { const a = JSON.parse(b).action;
    if (a === 'login') return j({ token: 't' });
    if (a === 'stats') return j({ overall: { n: 0, avg_h: null, med_h: null }, backlog: { pending: 0, oldest_h: 0 }, imported: 0, categories: [] });
    if (a === 'listListings') return j({ items: [
      { id: 1, kind: 'job', category: 'nails', category_label: 'Nails', city: 'Cheb', title: 'Tuyển thợ nail', body: 'Nội dung tin', band: 'negotiable', band_label: 'Thỏa thuận', amount_text: null, has_housing: true, contact: 'Zalo 1', status: 'pending', is_live: false, days_left: null, is_old: false, created_at: '2026-12-01T10:00:00Z' },
      { id: 2, kind: 'housing', category: 'room', category_label: 'Phòng (Rooms)', city: 'Praha', title: 'Cho thuê phòng', body: 'Nội dung', band: '8_15k', band_label: '8.000 – 15.000 Kč/tháng', amount_text: '9.500', has_housing: false, contact: 'Zalo 2', status: 'approved', is_live: true, days_left: 12, is_old: false, created_at: '2026-12-01T10:00:00Z' },
      { id: 3, kind: 'job', category: 'gastro', category_label: 'Nhà hàng', city: 'Brno', title: 'Tin hết hạn', body: 'Nội dung', band: 'negotiable', band_label: 'Thỏa thuận', amount_text: null, has_housing: false, contact: 'Zalo 3', status: 'approved', is_live: false, days_left: 0, is_old: true, created_at: '2025-01-01T10:00:00Z' }] });
    if (['list', 'listDeadlines', 'listQuotes', 'listLeads'].includes(a)) return j({ items: [] }); j({ ok: true }); }); }
  let f = p === '/' ? '/index.html' : p; f = path.join(root, f); if (!fs.existsSync(f)) { res.statusCode = 404; return res.end(); }
  res.setHeader('content-type', { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' }[path.extname(f)]); res.end(fs.readFileSync(f));
}).listen(8796, async () => {
  const b = await chromium.launch(); const errs = []; const pg = await b.newPage({ viewport: { width: 390, height: 900 } }); pg.on('pageerror', e => errs.push(e.message));
  await pg.goto('http://localhost:8796/viec-lam');
  console.log('cards:', await pg.locator('.feed .card').count(), '| filters:', await pg.locator('.filters select').count(), '| contact shown:', (await pg.locator('.contact').first().innerText()));
  await pg.screenshot({ path: S + 'board.png', fullPage: false });
  await pg.click('#p_send'); console.log('empty post ->', await pg.locator('#p_msg').innerText());
  await pg.selectOption('#p_category', 'nails'); await pg.selectOption('#p_city', 'Cheb'); await pg.selectOption('#p_band', 'negotiable');
  await pg.fill('#p_title', 'Tuyển thợ nail mới'); await pg.fill('#p_body', 'Nội dung tin tuyển dụng đủ dài.'); await pg.fill('#p_contact', 'Zalo 123'); await pg.check('#p_housing');
  await pg.click('#p_send'); console.log('no consent ->', await pg.locator('#p_msg').innerText(), '| posts:', posted.length);
  await pg.check('#p_consent'); await pg.click('#p_send'); await pg.waitForTimeout(300);
  console.log('sent ->', await pg.locator('#p_msg').innerText(), '| payload:', JSON.stringify(posted[0]));
  await pg.goto('http://localhost:8796/admin.html'); await pg.fill('#pw', 'x'); await pg.click('button[type=submit]'); await pg.waitForTimeout(800);
  const t = await pg.locator('#app').innerText();
  console.log('admin panel:', t.includes('💼🏠 Tin việc làm & nhà ở (1 chờ duyệt / 3)'), '| states:', ['Chờ duyệt', 'Đang hiện – còn 12 ngày', 'Hết hạn'].map(x => t.includes(x)), '| old btn:', t.includes('Xoá tin cũ hơn 12 tháng (1)'));
  console.log('errors', JSON.stringify(errs)); await b.close(); srv.close();
});
