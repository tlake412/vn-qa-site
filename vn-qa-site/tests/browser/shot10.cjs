const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = require('path').join(__dirname, '..', '..', 'public');
const srv = http.createServer((req, res) => {
  const p = req.url.split('?')[0];
  if (p === '/api/deadlines') { res.setHeader('content-type', 'application/json'); return res.end(JSON.stringify({ items: [{ id: 1, title: 'Hạn thử', due_date: '2027-04-01', note: 'ghi chú', source_url: 'https://example.com' }, { id: 2, title: 'X<b>x</b>', due_date: '2027-05-02', note: null, source_url: 'javascript:alert(1)' }] })); }
  let f = p === '/thu-tuc' ? '/thu-tuc.html' : p; f = path.join(root, f); if (!fs.existsSync(f)) { res.statusCode = 404; return res.end(); }
  res.setHeader('content-type', { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' }[path.extname(f)]); res.end(fs.readFileSync(f));
}).listen(8797, async () => {
  const b = await chromium.launch(); const errs = []; const pg = await b.newPage({ viewport: { width: 390, height: 900 } }); pg.on('pageerror', e => errs.push(e.message));
  const ok = (n, c) => { console.log((c ? 'ok   ' : 'FAIL ') + n); if (!c) process.exitCode = 1; };
  await pg.goto('http://localhost:8797/thu-tuc');
  ok('3 tabs', await pg.locator('#guideTabs .chip').count() === 3);
  ok('deadline box shown, 2 items', !(await pg.locator('#han').isHidden()) && await pg.locator('#hanList li').count() === 2);
  ok('deadline title escaped (no <b> element)', await pg.locator('#hanList b').count() === 0);
  ok('unsafe source link dropped', await pg.locator('#hanList a').count() === 1);
  ok('date formatted dd/mm/yyyy', (await pg.locator('#hanList li').first().innerText()).startsWith('01/04/2027'));
  const notes = await pg.locator('.ck p').allInnerTexts();
  ok('every step note has [CẦN XÁC MINH]', notes.length >= 8 && notes.every(n => n.includes('[CẦN XÁC MINH]')));
  ok('progress starts 0', (await pg.locator('#progress').innerText()).startsWith('Đã xong 0 /'));
  await pg.check('#st-cz1'); await pg.check('#st-vn2');
  ok('progress 2', (await pg.locator('#progress').innerText()).startsWith('Đã xong 2 /'));
  await pg.reload();
  ok('persisted after reload', await pg.isChecked('#st-cz1') && await pg.isChecked('#st-vn2') && (await pg.locator('#progress').innerText()).startsWith('Đã xong 2 /'));
  await pg.click('#guideTabs .chip:nth-child(2)');
  ok('tab 2 isolated progress', (await pg.locator('#progress').innerText()).startsWith('Đã xong 0 /') && (await pg.locator('#guide h2').innerText()).includes('OSVČ'));
  ok('form link tax', (await pg.locator('a.btn-red').getAttribute('href')) === '/#dich-vu-tax');
  await pg.click('#guideTabs .chip:nth-child(3)'); ok('form link property', (await pg.locator('a.btn-red').getAttribute('href')) === '/#dich-vu-property');
  await pg.goto('http://localhost:8797/thu-tuc#nha'); ok('hash opens guide', (await pg.locator('#guide h2').innerText()).includes('Mua nhà'));
  await pg.goto('http://localhost:8797/thu-tuc#__proto__'); await pg.reload(); ok('bad hash falls back', (await pg.locator('#guide h2').innerText()).includes('Mời'));
  await pg.goto('http://localhost:8797/thu-tuc#moi'); await pg.click('button:has-text("Xoá tiến độ")');
  ok('reset clears', (await pg.locator('#progress').innerText()).startsWith('Đã xong 0 /'));
  const html = fs.readFileSync(root + '/thu-tuc.html', 'utf8');
  ok('noindex + disclaimer + no inline script', html.includes('noindex') && html.includes('Luật, phí và hạn nộp vui lòng kiểm tra lại với văn phòng.') && !/<script(?![^>]*src=)/.test(html) && !/ style=/.test(html));
  const hasTarget = ['visa', 'property', 'tax'].every(k => fs.readFileSync(root + '/leads.js', 'utf8').length > 0);
  ok('no errors', errs.length === 0); await pg.screenshot({ path: (process.env.TEST_TMP || '/tmp/vn-qa-tests') + '/thutuc.png' });
  await b.close(); srv.close();
});
