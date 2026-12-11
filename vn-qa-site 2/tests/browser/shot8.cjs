const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = require('path').join(__dirname, '..', '..', 'public'), S = (process.env.TEST_TMP || '/tmp/vn-qa-tests') + '/';
const posted = [];
const stats = { overall: { n: 0, avg_h: null, med_h: null }, backlog: { pending: 0, oldest_h: 0 }, imported: 0, categories: [] };
const srv = http.createServer((req, res) => {
  const p = req.url.split('?')[0]; const j = (o, s = 200) => { res.statusCode = s; res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(o)); };
  if (p === '/api/lead') { if (req.method === 'GET') return j(JSON.parse(fs.readFileSync(S + 'spec.json'))); let b = ''; req.on('data', d => b += d); return req.on('end', () => { posted.push(JSON.parse(b)); j({ ok: true }); }); }
  if (p === '/api/deadlines') return j({ items: [] }); if (p === '/api/questions') return j({ hasMore: false, items: [] });
  if (p === '/api/admin') { let b = ''; req.on('data', d => b += d); return req.on('end', () => { const a = JSON.parse(b).action;
    if (a === 'login') return j({ token: 't' }); if (a === 'stats') return j(stats);
    if (a === 'listLeads') return j({ items: [{ id: 1, created_at: '2026-12-01T10:00:00Z', kind: 'visa', contact: 'Zalo 777', status: 'new', is_old: false, summary: [['Loại visa', 'Thăm thân (Visitor)'], ['Tháng dự kiến đến Séc', '03/2027']] }, { id: 2, created_at: '2025-01-01T10:00:00Z', kind: 'tax', contact: 'old', status: 'done', is_old: true, summary: [['Bạn là', 'OSVČ']] }] });
    if (a === 'list' || a === 'listDeadlines' || a === 'listQuotes') return j({ items: [] }); j({ ok: true }); }); }
  let f = p === '/' ? '/index.html' : p; f = path.join(root, f); if (!fs.existsSync(f)) { res.statusCode = 404; return res.end(); }
  res.setHeader('content-type', { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' }[path.extname(f)]); res.end(fs.readFileSync(f));
}).listen(8795, async () => {
  const b = await chromium.launch(); const errs = [];
  let pg = await b.newPage({ viewport: { width: 390, height: 900 } }); pg.on('pageerror', e => errs.push(e.message));
  await pg.goto('http://localhost:8795/'); await pg.waitForSelector('.service-btn');
  console.log('buttons:', await pg.locator('.service-btn').allInnerTexts(), '| form before pick:', await pg.locator('#dichvu-form form').count());
  await pg.click('.service-btn[data-kind=property]');
  console.log('property fields:', await pg.locator('#dichvu-form label').allInnerTexts());
  await pg.click('#dichvu-form button[type=submit]'); console.log('empty ->', await pg.locator('#dichvu-form .msg').innerText());
  await pg.selectOption('#lf_goal', 'mortgage'); await pg.fill('#lf_city', 'Praha'); await pg.selectOption('#lf_budget', '4_6m'); await pg.fill('#lf_contact', 'Zalo 0000');
  await pg.click('#dichvu-form button[type=submit]'); console.log('no consent ->', await pg.locator('#dichvu-form .msg').innerText(), '| posts:', posted.length);
  await pg.check('#lf_consent'); await pg.click('#dichvu-form button[type=submit]'); await pg.waitForTimeout(300);
  console.log('sent ->', await pg.locator('#dichvu-form .msg').innerText(), '| payload:', JSON.stringify(posted[0]));
  await pg.click('.service-btn[data-kind=visa]'); console.log('visa month options:', await pg.locator('#lf_arrival_month option').count(), '| legal line:', await pg.locator('#dichvu-form .legal').innerText());
  await pg.screenshot({ path: S + 'lead.png', fullPage: false });
  await pg.close();
  pg = await b.newPage({ viewport: { width: 390, height: 900 } }); pg.on('pageerror', e => errs.push(e.message));
  await pg.goto('http://localhost:8795/#dich-vu-tax'); await pg.waitForSelector('#dichvu-form form');
  console.log('deep link #dich-vu-tax -> pressed:', await pg.locator('.service-btn[aria-pressed=true]').innerText());
  await pg.goto('http://localhost:8795/#dich-vu-__proto__'); await pg.waitForTimeout(400); console.log('bad hash ignored, forms:', await pg.locator('#dichvu-form form').count());
  await pg.goto('http://localhost:8795/admin.html'); await pg.fill('#pw', 'x'); await pg.click('button[type=submit]'); await pg.waitForTimeout(800);
  const t = await pg.locator('#app').innerText(); console.log('admin has leads panel:', t.includes('🧾 Yêu cầu dịch vụ (1 mới / 2)'), '| shows contact:', t.includes('Zalo 777'), '| old btn:', t.includes('Xoá yêu cầu cũ hơn 12 tháng (1)'));
  console.log('errors', JSON.stringify(errs)); await b.close(); srv.close();
});
