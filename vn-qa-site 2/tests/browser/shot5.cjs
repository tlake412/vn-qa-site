const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = require('path').join(__dirname, '..', '..', 'public');
const seen = [];
const mkq = (id, title, url) => ({ id, created_at: '2026-12-01T10:00:00Z', category: 'Khác', title, body: 'Nội dung', display_name: 'Ẩn danh', url, answers: url ? [{ id, body: 'Trả lời', source_url: null, verified: false }] : [] });
const srv = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x'); let p = u.pathname;
  const j = (o) => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(o)); };
  if (p === '/api/deadlines') return j({ items: [] });
  if (p === '/api/questions') {
    const q = u.searchParams.get('q') || ''; seen.push(q);
    const items = q === 'cham' ? [mkq(9, 'KẾT QUẢ CŨ CHẬM')] : q === 'nhanh' ? [mkq(1, 'Kết quả nhanh', '/hoi-dap/1-ket-qua-nhanh')] : q === 'none' ? [] : [mkq(1, 'Kết quả nhanh', '/hoi-dap/1-ket-qua-nhanh'), mkq(2, 'Chưa trả lời')];
    const delay = q === 'cham' ? 700 : 0;
    return setTimeout(() => j({ hasMore: false, items }), delay);
  }
  if (p === '/') p = '/index.html';
  const f = path.join(root, p); if (!fs.existsSync(f)) { res.statusCode = 404; return res.end(); }
  res.setHeader('content-type', { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' }[path.extname(f)]); res.end(fs.readFileSync(f));
}).listen(8792, async () => {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 390, height: 900 } });
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto('http://localhost:8792/'); await pg.waitForSelector('.card');
  console.log('initial cards:', await pg.locator('.feed .card').count(), '| legal lines:', await pg.locator('.feed .legal').count(), '| share links:', await pg.locator('.share-link').count(), '| href:', await pg.locator('.share-link').getAttribute('href'));
  // gõ nhanh: debounce → chỉ 1 yêu cầu cho từ cuối
  const before = seen.length; await pg.type('#search', 'nhanh', { delay: 30 }); await pg.waitForTimeout(700);
  console.log('requests while typing "nhanh":', seen.slice(before).join(','), '| shown:', await pg.locator('.feed h3').allInnerTexts());
  // kết quả chậm của từ khoá cũ không được ghi đè kết quả mới
  await pg.fill('#search', 'cham'); await pg.waitForTimeout(450); await pg.fill('#search', 'nhanh'); await pg.waitForTimeout(1500);
  console.log('stale guard -> shown:', await pg.locator('.feed h3').allInnerTexts());
  await pg.fill('#search', 'none'); await pg.waitForTimeout(700);
  console.log('no match message:', await pg.locator('#feedStatus').innerText());
  await pg.fill('#search', ''); await pg.waitForTimeout(700); console.log('cleared -> cards:', await pg.locator('.feed .card').count());
  await pg.screenshot({ path: (process.env.TEST_TMP || '/tmp/vn-qa-tests') + '/search.png' });
  console.log('errors', JSON.stringify(errs)); await b.close(); srv.close();
});
