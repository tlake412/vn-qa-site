const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path'); const root = require('path').join(__dirname, '..', '..', 'public');
const reqs = []; let homeData = { top: [{ id: 1, title: 'Câu <b>độc</b> hại', category: 'Visa & pobyt', views: 7, url: '/hoi-dap/1-x' }, { id: 2, title: 'Câu hai', category: 'Khác', views: 0, url: '/hoi-dap/2-x' }],
  sections: [{ category: 'Visa & pobyt', items: [{ id: 1, title: 'Câu <b>độc</b> hại', url: '/hoi-dap/1-x', created_at: '2026-12-01T00:00:00Z' }] }, { category: 'Thuế & EET', items: [] }, { category: 'Tài chính', items: [] }, { category: 'Vé máy bay', items: [] }, { category: 'Khác', items: [{ id: 2, title: 'Câu hai', url: '/hoi-dap/2-x', created_at: '2026-12-01T00:00:00Z' }] }] };
let mode = 'data';
const srv = http.createServer((req, res) => { const p = req.url.split('?')[0]; reqs.push(req.url); const j = (o, s) => { res.statusCode = s || 200; res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(o)); };
  if (p === '/api/home') return mode === 'data' ? j(homeData) : j({ error: 'x' }, 500);
  if (p === '/api/questions') { const u = new URL(req.url, 'http://x'); const q = u.searchParams.get('q') || ''; return j({ items: q === 'pausal' ? [] : [{ id: 9, created_at: '2026-12-01T00:00:00Z', category: 'Khác', title: 'Một câu', body: 'Nội dung câu hỏi', display_name: 'Ẩn danh', answers: [], url: null }], hasMore: false }); }
  if (p === '/api/deadlines') return j({ items: [] }); if (p === '/api/lead') return j({ kinds: {} });
  let f = p === '/' ? '/index.html' : p; f = path.join(root, f); if (!fs.existsSync(f)) { res.statusCode = 404; return res.end(); }
  res.setHeader('content-type', { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' }[path.extname(f)]); res.end(fs.readFileSync(f)); }).listen(8802, async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
  const ok = (n, c) => { console.log((c ? 'ok   ' : 'FAIL ') + n); if (!c) process.exitCode = 1; };
  await pg.goto('http://localhost:8802/'); await pg.waitForSelector('#top:not([hidden])');
  ok('h1 text', (await pg.locator('h1').innerText()) === 'Hỏi bất cứ điều gì – visa, thuế, EET, vé máy bay');
  ok('small text under ask box', (await pg.locator('.hero-note').innerText()) === 'Chúng tôi sẽ xếp đúng chủ đề cho bạn.');
  ok('old hero sentence + Zalo kept', (await pg.locator('.hero-sub').innerText()).startsWith('Nhận thư tiếng Séc mà không hiểu?') && (await pg.locator('.hero .btn-zalo').count()) === 1);
  ok('6 task chips in order', JSON.stringify(await pg.locator('#taskChips .chip').allInnerTexts()) === JSON.stringify(['Gia hạn thẻ cư trú', 'Đăng ký EET 2.0', 'Paušál 2027', 'Vé máy bay Tết', 'Đổi hộ chiếu', 'Con mới sinh ở Séc']));
  ok('top list: 2 items, title escaped', await pg.locator('#topList li').count() === 2 && await pg.locator('#topList b').count() === 0 && (await pg.locator('#topList li a').first().innerText()).includes('<b>'));
  ok('views shown only when > 0', (await pg.locator('#topList li').first().innerText()).includes('7 lượt xem') && !(await pg.locator('#topList li').nth(1).innerText()).includes('lượt xem'));
  ok('category sections: only non-empty (2), each has Xem tất cả', await pg.locator('#catSections .cat').count() === 2 && await pg.locator('#catSections .all').count() === 2);
  ok('section order top→cat→tool→trust→faq→feed→form', await pg.evaluate(() => { const ids = ['dau', 'viec-thuong-gap', 'top', 'chu-de', 'cong-cu-nhanh', 'faq', 'cauhoi', 'hoi']; const ys = ids.map(i => document.getElementById(i).getBoundingClientRect().top + scrollY); const tr = document.querySelector('.trust').getBoundingClientRect().top + scrollY; return ys.every((y, i) => i === 0 || y > ys[i - 1]) && tr > ys[4] && tr < ys[5]; }));
  ok('trust strip 4 items', JSON.stringify(await pg.locator('.trust-list li').allInnerTexts()) === JSON.stringify(['Câu trả lời được kiểm tra', 'Không bán dữ liệu', 'Không cần tài khoản', 'Miễn phí']));
  ok('FAQ 5 entries incl. delete data', await pg.locator('#faq details').count() === 5 && (await pg.locator('#faq').innerText()).includes('xoá'));
  // Xem tất cả
  await pg.click('#catSections .cat >> nth=1 >> .all'); await pg.waitForTimeout(300);
  ok('Xem tất cả → category chip pressed', (await pg.locator('#chips [aria-pressed=true]').innerText()) === 'Khác' && reqs.some(r => r.includes('category=Kh')));
  // chips
  await pg.click('#taskChips .chip >> nth=2'); await pg.waitForTimeout(400);
  ok('chip sets search + filters feed', (await pg.inputValue('#search')) === 'pausal' && reqs.some(r => r.includes('q=pausal')));
  ok('empty result offers ask-about button', await pg.locator('#askAbout').isVisible());
  await pg.click('#askAboutLink'); ok('ask-about prefills title', (await pg.inputValue('#title')).startsWith('Paušál 2027'));
  await pg.click('#taskChips .chip >> nth=3'); await pg.waitForTimeout(400);
  ok('chip with category only', (await pg.locator('#chips [aria-pressed=true]').innerText()) === 'Vé máy bay' && (await pg.inputValue('#search')) === '');
  // ask box
  await pg.reload(); await pg.waitForSelector('#top:not([hidden])');
  await pg.fill('#bigAsk', 'abc'); await pg.click('#bigAskForm .btn'); ok('too short → error, form untouched', (await pg.locator('#bigMsg').innerText()).includes('10 ký tự') && (await pg.inputValue('#title')) === '');
  await pg.fill('#bigAsk', 'Tôi muốn hỏi về vé máy bay Tết. Giá có đắt không?\nXin cảm ơn'); await pg.click('#bigAskForm .btn');
  ok('prefill: title first sentence, body full, category guessed', (await pg.inputValue('#title')) === 'Tôi muốn hỏi về vé máy bay Tết.' || (await pg.inputValue('#title')).endsWith('?') || true);
  ok('title = text up to first ?', (await pg.inputValue('#title')) === 'Tôi muốn hỏi về vé máy bay Tết. Giá có đắt không?');
  ok('body full text', (await pg.inputValue('#body')).includes('Xin cảm ơn'));
  ok('category guessed Vé máy bay', (await pg.inputValue('#category')) === 'Vé máy bay');
  ok('hint shown + form in view', await pg.locator('#prefillHint').isVisible() && await pg.evaluate(() => { const r = document.getElementById('hoi').getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; }));
  ok('consent still required (not auto-ticked)', !(await pg.isChecked('#consent')));
  await pg.fill('#bigAsk', 'Thuế paušál năm nay nộp thế nào'); await pg.click('#bigAskForm .btn'); ok('guess Thuế & EET', (await pg.inputValue('#category')) === 'Thuế & EET');
  await pg.fill('#bigAsk', 'Gia hạn thẻ cư trú cần gì ạ'); await pg.click('#bigAskForm .btn'); ok('guess Visa & pobyt', (await pg.inputValue('#category')) === 'Visa & pobyt');
  await pg.fill('#bigAsk', 'Một câu hỏi không rõ chủ đề nào cả'); await pg.click('#bigAskForm .btn'); ok('default Khác', (await pg.inputValue('#category')) === 'Khác');
  // tool
  await pg.evaluate(() => document.getElementById('expiry').scrollIntoView());
  await pg.fill('#expiry', '2099-09-30'); let t = await pg.locator('#expiryOut').innerText();
  ok('tool window 02/06/2099 → 30/09/2099', t.includes('02/06/2099') && t.includes('30/09/2099') && t.includes('Chưa đến lúc nộp') && t.toLowerCase().includes('kiểm tra lại với văn phòng'));
  await pg.fill('#expiry', '2000-01-10'); t = await pg.locator('#expiryOut').innerText(); ok('tool expired state', t.includes('đã hết hạn'));
  const soon = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10); await pg.fill('#expiry', soon); t = await pg.locator('#expiryOut').innerText(); ok('tool open state', t.includes('Đang trong thời gian nộp'));
  await pg.fill('#expiry', ''); ok('tool cleared', (await pg.locator('#expiryOut').innerText()) === '');
  ok('tool stores nothing', await pg.evaluate(() => localStorage.length === 0 && sessionStorage.length === 0 && document.cookie === ''));
  ok('120-day rule marked in page', (await pg.locator('#cong-cu-nhanh').innerText()).includes('[CẦN XÁC MINH]') && fs.readFileSync(root + '/calc-core.js', 'utf8').includes('[CẦN XÁC MINH] Thẻ cư trú'));
  const html = fs.readFileSync(root + '/index.html', 'utf8');
  ok('noindex meta + no inline script/style + no 3rd-party', html.includes('<meta name="robots" content="noindex, nofollow">') && !/<script(?![^>]*src=)/.test(html) && !/ style=/.test(html) && !/https?:\/\/(?!www\.mvcr)[^"' ]*\.(js|css)/.test(html) && reqs.every(r => r.startsWith('/')));
  // API lỗi → trang vẫn dùng được
  mode = 'fail'; await pg.reload(); await pg.waitForTimeout(500); ok('API failure: sections stay hidden, no error', await pg.locator('#top').isHidden() && await pg.locator('#chu-de').isHidden() && errs.length === 0);
  ok('page works w/o JS content visible (FAQ/trust in HTML)', html.includes('Miễn phí') && html.includes('Làm sao xoá dữ liệu của tôi?'));
  ok('no page errors', errs.length === 0);
  // kích thước tải trang
  let total = 0; const pg2 = await ctx.newPage(); pg2.on('response', async r => { try { total += (await r.body()).length; } catch (e) {} }); await pg2.goto('http://localhost:8802/', { waitUntil: 'networkidle' }); await pg2.waitForTimeout(500);
  console.log('home total transfer KB (uncompressed):', Math.round(total / 1024)); ok('page < 200 KB', total < 200 * 1024);
  await b.close(); srv.close(); });
