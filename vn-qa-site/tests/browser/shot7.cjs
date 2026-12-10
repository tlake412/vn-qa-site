const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = require('path').join(__dirname, '..', '..', 'public');
const stats = { overall: { n: 12, avg_h: 5.4, med_h: 3.2 }, backlog: { pending: 3, oldest_h: 52 }, imported: 40,
  categories: [['Visa & pobyt', 20, 2, 15, 12, 4.1], ['Thuế & EET', 8, 1, 5, 4, 30.5], ['Tài chính', 3, 0, 2, 1, 80], ['Vé máy bay', 5, 0, 5, 3, 2.2], ['Khác', 1, 0, 1, 0, null]].map(a => ({ category: a[0], total: a[1], pending: a[2], published: a[3], verified: a[4], checked_n: a[5] ? 3 : 0, avg_h: a[5], med_h: a[5] })) };
const srv = http.createServer((req, res) => {
  let p = req.url.split('?')[0]; const j = (o) => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(o)); };
  if (p === '/api/admin') { let b = ''; req.on('data', d => b += d); return req.on('end', () => { const a = JSON.parse(b).action; if (a === 'login') return j({ token: 't' }); if (a === 'stats') return j(stats); j({ items: [] }); }); }
  if (p === '/') p = '/index.html'; const f = path.join(root, p); if (!fs.existsSync(f)) { res.statusCode = 404; return res.end(); }
  res.setHeader('content-type', { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' }[path.extname(f)]); res.end(fs.readFileSync(f));
}).listen(8794, async () => {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 390, height: 900 } }); const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto('http://localhost:8794/admin.html'); await pg.fill('#pw', 'x'); await pg.click('button[type=submit]'); await pg.waitForTimeout(1500); console.log('pageerrors:', JSON.stringify(errs), '| body:', (await pg.locator('#app').innerText()).slice(0,200));
  console.log('summary:', await pg.locator('.dl-summary').first().innerText());
  await pg.click('.dl-summary >> nth=0'); await pg.screenshot({ path: (process.env.TEST_TMP || '/tmp/vn-qa-tests') + '/stats.png' });
  console.log('rows:', await pg.locator('table.stats tbody tr').count(), '| errors', JSON.stringify(errs)); await b.close(); srv.close();
});
