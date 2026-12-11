const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path'); const root = require('path').join(__dirname, '..', '..', 'public');
const srv = http.createServer((req, res) => { const p = req.url.split('?')[0]; let f = p === '/cong-cu' ? '/cong-cu.html' : p; f = path.join(root, f); if (!fs.existsSync(f)) { res.statusCode = 404; return res.end(); }
  res.setHeader('content-type', { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' }[path.extname(f)]); res.end(fs.readFileSync(f)); }).listen(8798, async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] }); const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
  const ok = (n, c) => { console.log((c ? 'ok   ' : 'FAIL ') + n); if (!c) process.exitCode = 1; };
  await pg.goto('http://localhost:8798/cong-cu');
  const out = () => pg.locator('#out').innerText();
  let t = await out(); ok('hypo default shows payment ~21 473', /21\s?473/.test(t) && t.includes('LTV'));
  await pg.fill('input[name=income]', '30000'); t = await out(); ok('live update warns', t.includes('⚠️') && t.includes('[CẦN XÁC MINH]'));
  await pg.fill('input[name=price]', ''); t = await out(); ok('invalid input message', t.includes('hợp lệ'));
  await pg.fill('input[name=price]', '5000000');
  await pg.click('#copyLink'); const link = await pg.evaluate(() => navigator.clipboard.readText()); ok('link has params', link.includes('c=hypo') && link.includes('income=30000'));
  await pg.goto(link); ok('shared link restores values', (await pg.inputValue('input[name=income]')) === '30000' && (await out()).includes('⚠️'));
  await pg.click('[data-c=osvc]'); t = await out(); ok('osvc cheapest = Paušální daň', t.includes('Rẻ nhất') && t.includes('Paušální daň'));
  await pg.click('summary'); await pg.fill('input[name=flatMonthly]', '12000'); t = await out(); ok('editing config changes result', !t.includes('Rẻ nhất theo số đã nhập: Paušální daň'));
  await pg.goto('http://localhost:8798/cong-cu?c=__proto__&price=<script>'); ok('bad params ignored', (await pg.locator('#calcTabs [aria-pressed=true]').getAttribute('data-c')) === 'hypo' && (await pg.inputValue('input[name=price]')) === '5000000');
  const html = fs.readFileSync(root + '/cong-cu.html', 'utf8'); ok('noindex+disclaimer+no inline', html.includes('noindex') && html.includes('Luật, phí và hạn nộp') && !/<script(?![^>]*src=)/.test(html) && !/ style=/.test(html));
  ok('no errors', errs.length === 0); await pg.screenshot({ path: (process.env.TEST_TMP || '/tmp/vn-qa-tests') + '/congcu.png' }); await b.close(); srv.close(); });
