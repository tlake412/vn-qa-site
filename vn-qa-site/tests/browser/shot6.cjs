const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = require('path').join(__dirname, '..', '..', 'public'), S = (process.env.TEST_TMP || '/tmp/vn-qa-tests') + '/';
const posted = [];
const srv = http.createServer((req, res) => {
  const p = req.url.split('?')[0];
  const j = (o, s = 200) => { res.statusCode = s; res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(o)); };
  if (p === '/qp' || p === '/wk') { res.setHeader('content-type', 'text/html; charset=utf-8'); return res.end(fs.readFileSync(S + p.slice(1) + '.html')); }
  if (p === '/api/deadlines') return j({ items: [] });
  if (p === '/api/questions') return j({ hasMore: false, items: [] });
  if (p === '/api/flight-quote') { let b = ''; req.on('data', d => b += d); return req.on('end', () => { posted.push(JSON.parse(b)); j({ ok: true }); }); }
  if (p === '/api/admin') { let b = ''; req.on('data', d => b += d); return req.on('end', () => { const a = JSON.parse(b).action;
    if (a === 'login') return j({ token: 't' }); if (a === 'stats') return j({ overall: { n: 0, avg_h: null, med_h: null }, backlog: { pending: 0, oldest_h: 0 }, imported: 0, categories: [] }); if (a === 'list' || a === 'listDeadlines') return j({ items: [] });
    if (a === 'listQuotes') return j({ items: [{ id: 1, created_at: '2026-12-01T10:00:00Z', origin: 'Praha', destination: 'Hà Nội', depart_date: '2027-03-01', return_date: null, adults: 2, children: 1, zalo: 'Zalo 123', status: 'new', is_old: false }, { id: 2, created_at: '2025-01-01T10:00:00Z', origin: 'Brno', destination: 'Saigon', depart_date: '2025-03-01', return_date: '2025-04-01', adults: 1, children: 0, zalo: 'Zalo old', status: 'done', is_old: true }] });
    j({ ok: true }); }); }
  let f = p === '/' ? '/index.html' : p; f = path.join(root, f); if (!fs.existsSync(f)) { res.statusCode = 404; return res.end(); }
  res.setHeader('content-type', { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' }[path.extname(f)]); res.end(fs.readFileSync(f));
}).listen(8793, async () => {
  const b = await chromium.launch(); const errs = [];
  // 1) Form báo giá vé
  let ctx = await b.newContext({ viewport: { width: 390, height: 900 } }); let pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(e.message));
  await pg.goto('http://localhost:8793/#ve');
  console.log('adults options:', await pg.locator('#f_adults option').count(), '| children options:', await pg.locator('#f_children option').count(), '| quick links:', await pg.locator('.quick-links a').allInnerTexts());
  await pg.click('#f_send'); console.log('empty submit ->', await pg.locator('#f_msg').innerText(), '| posts:', posted.length);
  await pg.fill('#f_origin', 'Praha'); await pg.fill('#f_dest', 'Hà Nội'); await pg.fill('#f_depart', '2099-03-01'); await pg.fill('#f_return', '2099-04-01'); await pg.selectOption('#f_adults', '2'); await pg.fill('#f_zalo', 'Zalo 0000');
  await pg.click('#f_send'); console.log('no consent ->', await pg.locator('#f_msg').innerText(), '| posts:', posted.length);
  await pg.check('#f_consent'); await pg.click('#f_send'); await pg.waitForTimeout(300);
  console.log('sent ->', await pg.locator('#f_msg').innerText(), '| payload:', JSON.stringify(posted[0]));
  await ctx.close();
  // 2) Chia sẻ: desktop (không có navigator.share) → nút Zalo ẩn, sao chép hoạt động
  ctx = await b.newContext({ viewport: { width: 390, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] }); pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(e.message));
  await pg.addInitScript(() => { delete Navigator.prototype.share; });
  await pg.goto('http://localhost:8793/qp');
  console.log('desktop: native hidden =', await pg.locator('[data-share=native]').isHidden(), '| fb href ok =', (await pg.locator('.btn-fb').getAttribute('href')).startsWith('https://www.facebook.com/sharer/sharer.php?u=https%3A%2F%2Fsite.test%2Fhoi-dap%2F'));
  await pg.click('[data-share=copy]'); await pg.waitForTimeout(200);
  console.log('copy ->', await pg.locator('.share-msg').innerText(), '| clipboard =', await pg.evaluate(() => navigator.clipboard.readText()));
  await pg.screenshot({ path: S + 'qp2.png', fullPage: true }); await ctx.close();
  // 3) Điện thoại (có navigator.share)
  ctx = await b.newContext({ viewport: { width: 390, height: 900 } }); pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(e.message));
  await pg.addInitScript(() => { window.__shared = null; navigator.share = (d) => { window.__shared = d; return Promise.resolve(); }; });
  await pg.goto('http://localhost:8793/wk'); console.log('weekly: items =', await pg.locator('.feed .card').count(), '| native visible =', await pg.locator('[data-share=native]').isVisible());
  await pg.click('[data-share=native]'); console.log('share sheet payload:', JSON.stringify(await pg.evaluate(() => window.__shared)));
  await pg.screenshot({ path: S + 'wk2.png', fullPage: true });
  // 4) Admin: bảng yêu cầu báo giá
  await pg.goto('http://localhost:8793/admin.html'); await pg.fill('#pw', 'x'); await pg.click('button[type=submit]'); await pg.waitForSelector('.deadlines-admin');
  console.log('admin quotes summary:', await pg.locator('.dl-summary').first().innerText());
  await pg.screenshot({ path: S + 'adminq.png' });
  console.log('errors', JSON.stringify(errs)); await b.close(); srv.close();
});
