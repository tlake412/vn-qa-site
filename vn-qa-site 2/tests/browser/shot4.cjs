const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = require('path').join(__dirname, '..', '..', 'public');
const calls = [];
const srv = http.createServer((req, res) => {
  let p = req.url.split('?')[0];
  const j = (o, s = 200) => { res.statusCode = s; res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(o)); };
  if (p === '/api/admin') { let b = ''; req.on('data', d => b += d); req.on('end', () => { const q = JSON.parse(b); calls.push(q);
    if (q.action === 'login') return j({ token: 't' }); if (q.action === 'stats') return j({ overall: { n: 0, avg_h: null, med_h: null }, backlog: { pending: 0, oldest_h: 0 }, imported: 0, categories: [] }); if (q.action === 'listQuotes') return j({ items: [] });
    if (q.action === 'list') return j({ items: [] }); if (q.action === 'listDeadlines') return j({ items: [] });
    if (q.action === 'importQuestions') return j({ ok: true, imported: 2, skipped: [{ n: 3, title: 'Trùng', reason: 'Trùng tiêu đề.' }], errors: [{ n: 4, title: '<b>x</b>', reason: 'Sai chủ đề.' }] });
    j({ ok: true }); }); return; }
  if (p === '/') p = '/index.html';
  const f = path.join(root, p); if (!fs.existsSync(f)) { res.statusCode = 404; return res.end(); }
  res.setHeader('content-type', { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' }[path.extname(f)]); res.end(fs.readFileSync(f));
}).listen(8791, async () => {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 390, height: 900 } });
  const errs = [], dialogs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => { dialogs.push(d.message().split('\n')[0]); d.accept(); });
  await pg.goto('http://localhost:8791/admin.html'); await pg.fill('#pw', 'x'); await pg.click('button[type=submit]'); await pg.waitForSelector('.chip');
  // 1. file hỏng
  fs.writeFileSync((process.env.TEST_TMP || '/tmp/vn-qa-tests') + '/bad.json', '[{"category": "Khác",');
  await pg.setInputFiles('input[type=file]', (process.env.TEST_TMP || '/tmp/vn-qa-tests') + '/bad.json'); await pg.waitForTimeout(300);
  console.log('bad json -> import calls:', calls.filter(c => c.action === 'importQuestions').length, '| dialog:', dialogs[dialogs.length - 1]);
  // 2. file đúng (file ví dụ giao cho người dùng)
  await pg.setInputFiles('input[type=file]', require('path').join(__dirname, '..', '..', 'starter-questions.example.json')); await pg.waitForTimeout(500);
  const c = calls.filter(x => x.action === 'importQuestions'); console.log('good file -> import calls:', c.length, '| items sent:', c[0].items.length, '| keys:', Object.keys(c[0].items[0]).join(','));
  console.log('summary:', await pg.locator('.private').first().innerText());
  console.log('injected <b> rendered as element?', await pg.locator('.private b').count());
  await pg.click('summary:has-text("Định dạng file")'); await pg.screenshot({ path: (process.env.TEST_TMP || '/tmp/vn-qa-tests') + '/import.png' });
  console.log('errors', JSON.stringify(errs)); await b.close(); srv.close();
});
