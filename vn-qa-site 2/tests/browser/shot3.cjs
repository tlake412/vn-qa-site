const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = require('path').join(__dirname, '..', '..', 'public');
const calls = [];
const old = { id: 7, created_at: '2024-01-01T10:00:00Z', category: 'Khác', title: 'Câu hỏi cũ', body: 'Nội dung cũ', display_name: 'Ẩn danh', status: 'answered', contact: 'Zalo 1', last_answer_at: '2024-02-01T10:00:00Z', is_old: true, answers: [{ id: 1, body: 'tl', source_url: null, verified: false }] };
const fresh = { ...old, id: 8, title: 'Câu hỏi mới', is_old: false, last_answer_at: '2026-11-01T10:00:00Z' };
const srv = http.createServer((req, res) => {
  let p = req.url.split('?')[0];
  const j = (o, s = 200) => { res.statusCode = s; res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(o)); };
  if (p === '/api/admin') { let b = ''; req.on('data', d => b += d); req.on('end', () => { const q = JSON.parse(b); calls.push(q); if (q.action === 'login') return j({ token: 't' }); if (q.action === 'stats') return j({ overall: { n: 0, avg_h: null, med_h: null }, backlog: { pending: 0, oldest_h: 0 }, imported: 0, categories: [] }); if (q.action === 'listQuotes') return j({ items: [] }); if (q.action === 'list') return j({ items: [old, fresh] }); if (q.action === 'listDeadlines') return j({ items: [] }); if (q.action === 'deleteOld') return j({ ok: true, deleted: 1 }); j({ ok: true }); }); return; }
  if (p === '/') p = '/index.html';
  const f = path.join(root, p); if (!fs.existsSync(f)) { res.statusCode = 404; return res.end(); }
  res.setHeader('content-type', { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' }[path.extname(f)]); res.end(fs.readFileSync(f));
}).listen(8790, async () => {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 390, height: 900 } });
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  const dialogs = []; let accept = false;
  pg.on('dialog', d => { dialogs.push(d.message()); accept ? d.accept() : d.dismiss(); });
  await pg.goto('http://localhost:8790/admin.html'); await pg.fill('#pw', 'x'); await pg.click('button[type=submit]'); await pg.waitForSelector('.chip');
  console.log('tab label:', await pg.locator('.chip', { hasText: 'Cũ hơn 12 tháng' }).innerText());
  await pg.click('.chip:has-text("Cũ hơn 12 tháng")');
  console.log('cards in old tab:', await pg.locator('.feed .card').count(), '| title:', await pg.locator('.feed h3').innerText());
  await pg.screenshot({ path: (process.env.TEST_TMP || '/tmp/vn-qa-tests') + '/old.png' });
  await pg.click('text=Xoá tất cả (1)');           // huỷ confirm
  console.log('after cancel, deleteOld calls =', calls.filter(c => c.action === 'deleteOld').length);
  accept = true; await pg.click('text=Xoá tất cả (1)'); await pg.waitForTimeout(300);
  const d = calls.filter(c => c.action === 'deleteOld'); console.log('after OK, deleteOld calls =', d.length, JSON.stringify(d[0]));
  console.log('dialogs:', JSON.stringify(dialogs)); console.log('errors', JSON.stringify(errs));
  await b.close(); srv.close();
});
