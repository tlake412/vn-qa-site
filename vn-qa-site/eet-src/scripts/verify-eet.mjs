// End-to-end checks against the production build. Run after `npm run build`.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir, readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const BASE = 'http://localhost:4173/';
const SHOTS = 'qa-screenshots';
const config = JSON.parse(await readFile('src/config/ateka-config.json', 'utf8'));
const plain = (text) => text.replaceAll('\u00a0', ' ');
const VIETNAMESE = /[ăđơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i;
const RAW_KEY = /\b(q|o|c|cmp|sum|book|badge|title|lead|reason|share|warn|list|nav|count|start|deadline)\.[a-zA-Z]+|undefined|\{[a-z]+\}/;

let passed = 0;
const check = (name, fn) => {
  try { fn(); } catch (error) { console.error(`✗ ${name}`); throw error; }
  passed += 1;
  console.log(`✓ ${name}`);
};

const server = spawn('npm', ['run', 'preview'], { stdio: 'ignore', detached: true });
const stopServer = () => { try { process.kill(-server.pid); } catch { /* already gone */ } };

async function waitForServer() {
  for (let i = 0; i < 100; i += 1) {
    if (server.exitCode !== null) throw new Error('preview server exited (is port 4173 busy?)');
    try { if ((await fetch(BASE)).ok) return; } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('preview server did not start');
}

const VIEWPORTS = { mobile: { width: 390, height: 844 }, desktop: { width: 1440, height: 900 } };
const errors = [];

async function open(browser, viewport, now = '2026-12-21T10:00:00+01:00') {
  const context = await browser.newContext({ viewport: VIEWPORTS[viewport], permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await context.newPage();
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.clock.setFixedTime(new Date(now));
  await page.goto(BASE, { waitUntil: 'networkidle' });
  return { page, context };
}

async function assertNoOverflow(page, where) {
  const { scroll, inner } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, inner: innerWidth }));
  check(`no horizontal overflow: ${where} (${scroll} <= ${inner})`, () => assert.ok(scroll <= inner));
}

async function assertNoSensitiveFields(page, where) {
  const fields = await page.$$eval('input, textarea, select, [contenteditable]', (els) => els.map((e) => e.getAttribute('type') ?? e.tagName));
  check(`only checkboxes, no data-entry fields: ${where}`, () => assert.deepEqual(fields.filter((f) => f !== 'checkbox'), []));
}

async function assertLanguage(page, lang, where) {
  // The brand tagline is a proper name and stays Vietnamese in both languages.
  const text = (await page.locator('body').innerText()).replaceAll(config.brandTagline, '');
  check(`no missing ${lang} text: ${where}`, () => {
    assert.doesNotMatch(text, RAW_KEY);
    if (lang === 'cs') assert.doesNotMatch(text, VIETNAMESE);
  });
}

const pick = async (page, question, choice) => page.locator(`[data-testid="q-${question}"] [data-choice="${choice}"]`).click();

async function walk(page, choices, label) {
  await page.getByTestId('start-cta').click();
  for (const [question, choice] of choices) {
    await assertNoOverflow(page, `${label} ${question}`);
    await pick(page, question, choice);
  }
  await page.getByTestId('result').waitFor();
}

const PATHS = [
  {
    name: 'A: OSVČ Pásmo I', viewport: 'mobile', path: 'EET_OFF', badge: 'Được chọn EET OFF', badgeCs: 'Můžete zvolit EET OFF', warning: false,
    choices: [['legalForm', 'osvc'], ['vat', 'nonpayer'], ['regime', 'pausal1'], ['size', 'small'], ['access', 'ready'], ['business', 'other']],
  },
  {
    name: 'B: small non-VAT nail salon', viewport: 'mobile', path: 'MOJE_EET', badge: 'MOJE eet — app miễn phí của nhà nước', badgeCs: 'MOJE eet — bezplatná státní aplikace', warning: true,
    choices: [['legalForm', 'osvc'], ['vat', 'nonpayer'], ['regime', 'other'], ['size', 'small'], ['access', 'notReady'], ['business', 'nail']],
  },
  {
    name: 'C: VAT potraviny s.r.o.', viewport: 'desktop', path: 'POS', badge: 'Cần máy tính tiền (POS) EET 2.0', badgeCs: 'Potřebujete pokladnu pro EET 2.0', warning: true,
    choices: [['legalForm', 'sro'], ['vat', 'payer'], ['size', 'large'], ['access', 'notReady'], ['business', 'grocery']],
  },
];

try {
  await waitForServer();
  await mkdir(SHOTS, { recursive: true });
  const browser = await chromium.launch();

  for (const viewport of Object.keys(VIEWPORTS)) {
    const { page, context } = await open(browser, viewport);
    await assertNoOverflow(page, `${viewport} start`);
    await assertNoSensitiveFields(page, `${viewport} start`);
    const pills = [await page.getByTestId('pill-start').innerText(), await page.getByTestId('pill-off').innerText()];
    check(`countdown pills (${viewport})`, () => {
      assert.match(plain(pills[0]), /1\. 1\. 2027[\s\S]*còn 11 ngày/);
      assert.match(plain(pills[1]), /11\. 1\. 2027[\s\S]*còn 21 ngày/);
    });
    if (viewport === 'mobile') {
      await page.screenshot({ path: `${SHOTS}/mobile-start.png`, fullPage: true, animations: 'disabled' });
      await page.getByTestId('start-cta').click();
      await page.screenshot({ path: `${SHOTS}/mobile-question.png`, animations: 'disabled' });
      await pick(page, 'legalForm', 'osvc');
      await page.getByTestId('back').click();
      await page.getByTestId('q-legalForm').waitFor();
      const pressed = await page.locator('[data-choice="osvc"]').getAttribute('aria-pressed');
      check('Back returns to the previous question and keeps the answer', () => assert.equal(pressed, 'true'));
    }
    await context.close();
  }

  for (const scenario of PATHS) {
    const { page, context } = await open(browser, scenario.viewport);
    await walk(page, scenario.choices, scenario.name);
    const result = page.getByTestId('result');
    const [path, badge, dates, disclaimer, footer] = await Promise.all([
      result.getAttribute('data-path'),
      page.getByTestId('badge').innerText(),
      page.getByTestId('dates').innerText(),
      page.getByTestId('result-disclaimer').innerText(),
      page.getByTestId('footer-disclaimer').innerText(),
    ]);
    check(`${scenario.name} → ${scenario.path} badge`, () => { assert.equal(path, scenario.path); assert.equal(badge, scenario.badge); });
    check(`${scenario.name}: both deadlines shown`, () => { assert.match(plain(dates), /1\. 1\. 2027/); assert.match(plain(dates), /11\. 1\. 2027/); });
    check(`${scenario.name}: disclaimer on result and footer`, () => {
      assert.match(disclaimer, /180\/2026 Sb\.[\s\S]*không thay thế tư vấn thuế/);
      assert.equal(footer, disclaimer);
    });
    const warnings = await page.getByTestId('login-warning').count();
    check(`${scenario.name}: DIS+ warning ${scenario.warning ? 'shown' : 'hidden'}`, () => assert.equal(warnings, scenario.warning ? 1 : 0));
    const comparisons = await page.getByTestId('comparison').count();
    check(`${scenario.name}: comparison only on EET OFF`, () => assert.equal(comparisons, scenario.path === 'EET_OFF' ? 1 : 0));
    if (scenario.path === 'EET_OFF') {
      const table = await page.getByTestId('comparison').innerText();
      const deadline = await page.getByTestId('off-deadline').innerText();
      check('EET OFF vs MOJE eet figures side by side', () => {
        assert.match(plain(table), /\+1 400 Kč[\s\S]*0 Kč phí app[\s\S]*11 061 Kč[\s\S]*9 661 Kč/);
        assert.match(plain(deadline), /Thứ Hai, 11\. 1\. 2027/);
      });
    }

    const notes = await page.getByTestId('regime-note').count();
    const unsure = scenario.choices.some(([q, c]) => q === 'regime' && c === 'other');
    check(`${scenario.name}: unsure-regime note`, () => assert.equal(notes, unsure ? 1 : 0));
    // textContent keeps the exact characters that are sent and copied.
    const summary = await page.getByTestId('summary').textContent();
    const href = await page.getByTestId('whatsapp').getAttribute('href');
    const sent = new URL(href).searchParams.get('text');
    check(`${scenario.name}: WhatsApp link carries the diagnostic summary`, () => {
      assert.match(href, /^https:\/\/wa\.me\/\d*\?text=/);
      assert.equal(sent, summary);
      assert.ok(sent.includes(scenario.badge) && sent.includes('DIS+'));
    });
    const zalo = page.getByTestId('zalo');
    const zaloHref = await zalo.getAttribute('href');
    check(`${scenario.name}: Zalo button matches config`, () => {
      if (config.zaloUrl.includes('PASTE')) assert.equal(zaloHref, null);
      else assert.equal(zaloHref, config.zaloUrl);
    });
    await page.getByTestId('copy').click();
    const clipboard = await page.evaluate(() => navigator.clipboard.readText());
    check(`${scenario.name}: copy puts the summary on the clipboard`, () => assert.equal(clipboard, summary));

    const boxes = page.getByTestId('checklist').locator('input');
    await boxes.first().check();
    const progress = await page.getByTestId('checklist').innerText();
    check(`${scenario.name}: checklist ticks`, () => assert.match(progress, /Xong 1\//));
    await boxes.first().uncheck();

    await assertNoSensitiveFields(page, scenario.name);
    await assertLanguage(page, 'vi', scenario.name);
    for (const viewport of Object.keys(VIEWPORTS)) {
      await page.setViewportSize(VIEWPORTS[viewport]);
      await assertNoOverflow(page, `${scenario.name} result ${viewport}`);
    }
    await page.setViewportSize(VIEWPORTS[scenario.viewport]);
    await page.evaluate(() => scrollTo(0, 0));
    if (scenario.path === 'EET_OFF') await page.screenshot({ path: `${SHOTS}/mobile-result-eet-off.png`, fullPage: true, animations: 'disabled' });
    if (scenario.path === 'POS') await page.screenshot({ path: `${SHOTS}/desktop-result-pos.png`, fullPage: true, animations: 'disabled' });

    await page.getByTestId('lang').click();
    await assertLanguage(page, 'cs', scenario.name);
    const badgeCs = await page.getByTestId('badge').innerText();
    check(`${scenario.name}: CZ badge`, () => assert.equal(badgeCs, scenario.badgeCs));
    await page.setViewportSize(VIEWPORTS.mobile);
    await assertNoOverflow(page, `${scenario.name} CZ mobile`);
    await context.close();
  }

  // Every screen in Czech, including all six questions.
  {
    const { page, context } = await open(browser, 'mobile');
    await page.getByTestId('lang').click();
    await assertLanguage(page, 'cs', 'start');
    await page.getByTestId('start-cta').click();
    for (const [question, choice] of PATHS[0].choices) {
      await assertLanguage(page, 'cs', question);
      await assertNoOverflow(page, `CZ ${question}`);
      await pick(page, question, choice);
    }
    await page.reload({ waitUntil: 'networkidle' });
    const htmlLang = await page.locator('html').getAttribute('lang');
    check('language choice survives reload', () => assert.equal(htmlLang, 'cs'));
    await context.close();
  }

  // After the opt-out deadline the app must not tell anyone to file.
  {
    const { page, context } = await open(browser, 'mobile', '2027-01-12T09:00:00+01:00');
    const pill = await page.getByTestId('pill-off').innerText();
    await walk(page, PATHS[0].choices, 'after deadline');
    const notice = await page.getByTestId('off-deadline').innerText();
    check('after 11. 1. 2027 the deadline shows as passed', () => {
      assert.match(pill, /đã hết hạn/);
      assert.match(notice, /đã qua/);
    });
    await context.close();
  }

  await browser.close();
  check('zero console.error and zero pageerror', () => assert.deepEqual(errors, []));
  console.log(`\n${passed} assertions passed`);
} finally {
  stopServer();
}
