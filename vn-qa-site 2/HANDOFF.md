# HANDOFF – Vietnamese community Q&A hub (vn-qa-site)

Read this first. Written for another AI coding tool taking over from Claude Code. The owner is a **non-coder**, so explain things in plain language and give exact click-by-click steps when the owner has to do something.

## 0. Hard rules (do not break these)

1. **Nothing is deployed, published or shared without the owner's explicit OK.** No public link, no pushing to a live site, no emails/messages sent, nothing bought. Prepare it and stop for approval.
2. **`noindex` stays ON everywhere**: `X-Robots-Tag` in `netlify.toml` (global block, marked `# TEST: xoá dòng này khi ra mắt công khai`), `public/robots.txt` (`Disallow: /`), `<meta name="robots" content="noindex, nofollow">` in every HTML page, and the `SITE_INDEXING` env var (only `on` removes noindex from Function-generated pages). `/admin*` keeps `noindex` + `no-store` **forever**. Only the owner decides to go public (SETUP.md "LAUNCH CHECKLIST" §5).
3. **`docs/tone-guide-vi.md` applies to all Vietnamese answers and site text.**
   The file exists: `docs/tone-guide-vi.md` (10 rules: pronouns, answer first, plain words, steps, date/Kč format, never promise an office decision, short and warm, never ask for passwords/2FA/datová schránka logins, expert check for visa/residence, accountant for accounting/year-end tax). Read it before writing or editing any Vietnamese answer.
4. **Secrets only in Netlify environment variables.** Never in files, code the browser loads, logs, chat, commits or the zip. The Neon connection string is used only inside Netlify Functions.
5. **Every question stays `pending` until the admin approves it.** Contact details (`question_contacts`, `flight_quotes.zalo`, `service_leads.contact`) are never shown publicly. The only public contact is a *listing's* contact on `/viec-lam` and `/nha-o`, shown only with a separate explicit consent tick (flagged for legal review).
6. **No answer shows "Đã kiểm chứng" unless the admin ticks it.** Every law/tax/visa answer ends with: "Luật, phí và hạn nộp vui lòng kiểm tra lại với văn phòng." Every page footer carries: "Thông tin mang tính tham khảo, không phải tư vấn pháp lý hay thuế cá nhân. Luật, phí và hạn nộp vui lòng kiểm tra lại với văn phòng."
7. **Never invent laws, fees, dates or official facts.** Use `[CẦN XÁC MINH]`.
8. Users are told never to post passport / residence-card / rodné číslo numbers ("Không ghi số hộ chiếu, số thẻ cư trú, rodné číslo."). Collect the minimum (no names). 12-month deletion must keep working (admin "Cũ hơn 12 tháng" + per-panel "delete older than 12 months", all manual).
9. Keep `schema.sql` **idempotent** (`if not exists`, `add column if not exists`, `create or replace`). Update `CHANGELOG.md` and `SETUP.md` (and `IDEAS.md` for parked ideas) with every change.
10. Security patterns to keep: strict CSP `script-src 'self'; style-src 'self'` (no inline scripts, no `style=` attributes, no third-party scripts/fonts), user text only via `textContent` (client) or `esc()` (server), honeypot field `website`, per-IP rate limit on hashed IP, `sameOrigin` check on POSTs, size-capped JSON bodies, admin HMAC token (12 h) with login throttling, destructive bulk deletes need a confirm dialog **and** an `expected` count (409 on mismatch).
11. Stop and ask the owner when: a secret/account/payment is needed; something would go public; a legal/GDPR decision is needed; or the same problem fails 3 times in a row.

## 1. What the site does

A private **test site** (not public yet) for Vietnamese people living in Czechia. All visible text is Vietnamese, mobile-first, large text (18 px base), red/gold accents on a calm cream background, built to load fast on cheap Android phones.

Public features:
- **Home (`/`)**: big ask box (fills the real question form, never sends by itself) → 6 quick-task chips → "Được xem nhiều nhất" (top 10 answered questions by anonymous view count) → per-category sections (5 newest answered each) → free tool "Tính ngày nộp gia hạn thẻ" (browser only) → trust strip → site FAQ → full feed with accent-free search → question form → service leads → flight-quote form.
- **Q&A**: questions are saved `pending`; admin approves/edits/answers; approved list is public; answered questions get a shareable server-rendered page `/hoi-dap/<id>-<slug>` (OG tags for Facebook/Zalo previews, works without JS). `/tuan-nay` is a weekly roundup page.
- **Service leads** (`#dich-vu`): visa & family invitation, real estate & mortgage, tax & VZP. Fixed choices + Zalo/phone + consent. Admin-only queue.
- **Flight quote requests** (`#ve`): admin-only queue.
- **Jobs & Housing board** (`/viec-lam`, `/nha-o`): posts wait for admin approval; filters (city, category, pay/rent band, "Có chỗ ở"), accent-free search; auto-hidden 30 days after approval; admin can mark filled/hide.
- **`/thu-tuc`**: step-by-step checklists (invite relatives, OSVČ tax/VZP/ČSSZ, buying property), progress kept in the user's own `localStorage`, shows upcoming "Hạn quan trọng"; every fact is a `[CẦN XÁC MINH]` placeholder.
- **`/cong-cu`**: browser-only calculators (Czech mortgage estimate; OSVČ paušální daň vs 60/40 vs actual expenses). Result link keeps the numbers. All norms are editable and `[CẦN XÁC MINH]`.
- **Admin (`/admin.html`)**: password login; panels for questions (approve/edit/answer/verify/delete), "Cũ hơn 12 tháng", starter-content JSON import, stats, listings, leads, flight quotes, deadlines ("Hạn quan trọng").
- **Privacy page** `/privacy.html`: draft, banner "Bản nháp – cần kiểm tra pháp lý". Server region "EU (Frankfurt, Neon)"; retention "12 tháng sau câu trả lời cuối cùng, hoặc sớm hơn nếu bạn yêu cầu xoá".

## 2. Stack

| Part | Choice |
|---|---|
| Database | **Neon Postgres**, EU (Frankfurt), accessed only through `@neondatabase/serverless` (HTTP driver) inside Functions |
| Server | **Netlify Functions v2** (ESM, `export default async (req, context)`, `export const config = { path }`), Node 20, esbuild bundler |
| Front end | Static HTML/CSS/vanilla JS in `public/`. No frameworks, no build step, no third-party scripts |
| Hosting | **Netlify**, deployed from a **private GitHub repo** (the owner uploads files by hand; the local folder is not a git repo) |
| Indexing | `noindex` everywhere (see rule 2) |
| Font | **Be Vietnam Pro** (OFL-1.1), self-hosted woff2 in `public/fonts/` (400 + 700; latin, latin-ext, vietnamese). Licence file `public/fonts/OFL.txt`. Home page ≈ 125 KB uncompressed |
| Tests | PGlite (Postgres in WASM) + a stub of the Neon driver for server tests; Playwright + mock HTTP servers for browser tests |

Only runtime dependency: `@neondatabase/serverless ^1.2.2` (`package.json`, `"type": "module"`). **Do not add dependencies without telling the owner what they do.**

## 3. File map

```
HANDOFF.md              this file
SETUP.md                owner's non-coder guide: Neon, GitHub, Netlify, phone tests 1–19, admin tools, LAUNCH CHECKLIST
CHANGELOG.md            what changed, newest first ("run schema.sql" notes)
IDEAS.md                parked ideas
schema.sql              all tables + vn_fold(); idempotent; owner pastes it into Neon SQL Editor
netlify.toml            publish=public, functions dir, Node 20, security headers + CSP + noindex, /admin* no-store, clean URLs /thu-tuc /cong-cu
package.json / package-lock.json / .gitignore
starter-questions.example.json   example for the admin JSON import ([MẪU])

netlify/functions/
  questions.js          GET /api/questions (approved feed, search q, category, offset) · POST (new question, always pending, honeypot, rate limit, consent)
  question-page.js      GET /hoi-dap/* — SSR page for one ANSWERED question; counts anonymous views (hashed IP, 1/24h, bots skipped)
  week-page.js          GET /tuan-nay — SSR weekly roundup
  health.js             GET /api/health — SELECT 1 (+ checks the 8 tables exist); returns {"db":"ok"} or a short error code; no secrets
  home.js               GET /api/home — top 10 by views + 5 newest answered per category (titles only, cached 60 s)
  deadlines.js          GET /api/deadlines — public "Hạn quan trọng"
  flight-quote.js       POST /api/flight-quote
  lead.js               GET /api/lead (form spec) · POST (service lead)
  listing.js            POST /api/listing (job/housing post, pending)
  board-page.js         GET /viec-lam and /nha-o — SSR board with filters/search/pagination (10 per page, 30-day live window)
  admin.js              POST /api/admin — one endpoint, many actions (login, list, setStatus, updateQuestion, deleteQuestion, add/update/deleteAnswer, importQuestions, deleteOld, stats, listLeads/setLeadStatus/deleteLead/deleteOldLeads, listListings/approveListing/fillListing/updateListing/deleteListing/deleteOldListings, listQuotes/setQuoteStatus/deleteQuote/deleteOldQuotes, listDeadlines/add/update/deleteDeadline)
  lib/shared.js         getSql (cleans DATABASE_URL via normalizeDbUrl), errorCode()/logError() (short codes, scrubbed logs), CATEGORIES, json/fail, sameOrigin, readJson, hashIp/rate limiting (countEvents/recordEvent), validators, slug/URL helpers, esc(), htmlResponse() (adds CSP to Function HTML), pageShell(), footer/legal lines, SITE_NAME placeholder, indexingOn()
  lib/leads.js          single source of truth for the 3 service-lead forms (fields, validation, labels)
  lib/listings.js       cities, boards, categories, bands, validation, search tags

public/
  index.html            home page (see §1)            app.js     feed, search, filters, ask form, flight form, deadlines box, window.VNFeed hooks
  home.js               ask-box prefill, task chips, /api/home sections, card-renewal tool
  leads.js              builds service-lead forms from /api/lead           board.js   job/housing post form
  share.js              share buttons (Facebook link, navigator.share, copy)
  thu-tuc.html/.js      procedures hub (GUIDES data lives in thu-tuc.js)
  cong-cu.html/.js      calculators UI           calc-core.js  pure math + CONFIG (also renewalWindow); also loaded by home
  admin.html/admin.js   admin app (vanilla JS, h() helper builds DOM safely)
  privacy.html          draft privacy page
  style.css             the ONLY stylesheet (tokens at :root, font-faces on top)
  robots.txt            Disallow: /
  fonts/                Be Vietnam Pro woff2 + OFL.txt

docs/tone-guide-vi.md  tone rules for all Vietnamese answers (rule 3)

tests/                  see §5 (run-all.sh, server/, browser/, stub/, tools/)
```

## 4. Environment variables (names only; set in Netlify → Site settings → Environment variables)

| Name | Purpose | Notes |
|---|---|---|
| `DATABASE_URL` | Neon connection string | **Secret.** Only read inside Functions (`getSql`). Also used as the salt when hashing IPs |
| `ADMIN_PASSWORD` | Admin login password; the admin HMAC token is derived from it | **Secret.** Missing → admin disabled |
| `SITE_INDEXING` | Set to `on` ONLY at public launch, to drop noindex from Function-generated pages | Leave unset now. (Static pages/headers/robots.txt must also be edited at launch — see SETUP.md §5) |

No other variables. Tests set fake values themselves. There is no `.env` file in the project and none must be added to the zip.

## 5. Run locally and run the tests

There is no local dev server in the repo (no Netlify CLI dependency). To try it for real the owner deploys a **private** Netlify test site (SETUP.md). Do not deploy yourself.

Tests (no real database, no network except `npm install` of one test-only package into a temp folder):

```
bash tests/run-all.sh
```

Needs Node 20+, npm, and Playwright with Chromium for the browser part. The script builds a scratch workspace in `$TEST_TMP` (default `/tmp/vn-qa-tests`), installs `@electric-sql/pglite` there with `--no-save` (does **not** touch `package.json`), places `tests/stub/neon-stub.js` in as `@neondatabase/serverless`, copies `netlify/` and `schema.sql`, then runs everything and prints `KẾT QUẢ: N đạt, M lỗi` (exit code 0 only if all pass).

| File | Covers |
|---|---|
| `tests/server/test.mjs` | core Q&A (the original 15 checks): pending flow, contacts never public, approve/answer/verify, honeypot, rate limit, admin auth, schema re-run |
| `test2` / `test3` / `test4` | deadlines box · "Cũ hơn 12 tháng" delete · starter-content import |
| `test5` | accent-free search + question pages (SEO tags, XSS, bad URLs) |
| `test6` | flight quotes, `/tuan-nay`, share block |
| `test7` | admin stats |
| `test8` | Slice 1 service leads |
| `test9` | Slice 2 jobs/housing board |
| `test11` | home: anonymous view counter + `/api/home` |
| `test12` | `/api/health`, error codes, DATABASE_URL cleaning, logs never contain secrets |
| `test10-calc.mjs` | calculator math + renewal window |
| `tests/browser/shot3…shot12.cjs` | Playwright against mock servers: admin panels and delete dialogs (3,4,7,9), search race (5), question/weekly pages and share (6), service forms (8), `/thu-tuc` (10), `/cong-cu` (11), new home page (12), question-form error codes (13) |
| `tests/tools/snap.cjs` + `mk*.mjs` | optional: before/after phone screenshots (`node tests/tools/snap.cjs after`); not part of run-all |

Notes: browser scripts are `.cjs` because the project is ESM. Mock servers must map `.woff2` to `font/woff2` (an undefined header crashes Node's HTTP server). When you add an admin action, update the mocks in the browser scripts that open the admin page.

## 6. Database tables (see `schema.sql`; paste whole file into Neon SQL Editor, safe to re-run)

| Table | Purpose / privacy |
|---|---|
| `questions` | id, created_at, category (5 fixed values), title, body, display_name, status `pending/approved/answered`, consent_at, `is_imported` (starter content, excluded from stats), `views` (anonymous counter) |
| `question_contacts` | contact in a **separate** table, never joined in public queries |
| `answers` | body, source_url, `verified` (+ `verified_at` for stats) |
| `deadlines` | "Hạn quan trọng" (title, due_date, note, source_url); starts empty |
| `rate_events` | anti-spam + view de-dup: kind, **hashed** IP, auto-deleted after 2 days |
| `flight_quotes` | admin-only flight quote requests (Zalo contact) |
| `service_leads` | admin-only visa/property/tax leads (`details` jsonb of fixed choices, contact) |
| `listings` | job/housing posts: status `pending/approved/filled`, `approved_at` (30-day live window), contact shown publicly only with consent |
| function `vn_fold(text)` | accent-free search: lowercases, strips diacritics, `đ→d` |

## 7. Status

**Finished and tested**
- Month 1 (all 5 items): starter-content import, "Cũ hơn 12 tháng" admin view, accent-free search, one shareable page per answered question, launch checklist.
- Month 2: flight quote form, `/tuan-nay`, share buttons.
- Month 3: admin stats (time to first verified answer, backlog).
- Roadmap override slices 1–4: service leads, jobs & housing board, `/thu-tuc`, `/cong-cu`.
- Home page redesign (layout of top-10/categories/tool/trust/FAQ), anonymous view counter, design pass (Be Vietnam Pro, ≥18 px, ≥48 px tap targets, flat buttons, contrast ≥ 7:1 for body text).
- Docs: `SETUP.md`, `CHANGELOG.md`, `IDEAS.md`; draft privacy page.

**Unfinished / blocked / paused**
- **Month 3 email to askers: BLOCKED** — needs the owner's email provider + API key + legal OK for collecting an opt-in email. Design in `IDEAS.md`.
- **Month 4 AI answer drafts: not started** — needs an API key (owner decision; secrets via env var only; AI drafts must never auto-publish or auto-verify).
- **Month 5 expert directory / paid booking: not started** — paid booking only after the owner picks a payment provider.
- **Month 6 (PWA, Czech language toggle, public deadlines calendar): PAUSED** by the owner.
- **Deploying / going public:** owner's step, not done. Retention purges (12 months) are manual admin buttons, not scheduled.
- View counter is all-time (no "this month" ranking). No email/Zalo notification to admin on new leads. No self-service delete link for askers (deletion is by email request).
- No real content yet: deadlines table and Q&A start empty; all procedure/calculator facts are placeholders.

**Needs a human/legal decision before launch**
- Public display of listing contacts (separate consent) — GDPR/legal review.
- 12-month retention for leads and listings (`[CẦN XÁC MINH PHÁP LÝ]`), the whole privacy page, the "Không bán dữ liệu / Miễn phí" trust claims, FAQ wording.

## 8. Placeholders still to fill

| Placeholder | Where | Replace with |
|---|---|---|
| `[TÊN THƯƠNG HIỆU]` | `public/index.html`, `admin.html`, `privacy.html`, `thu-tuc.html`, `cong-cu.html`, `leads.js`, `netlify/functions/lib/shared.js` (`SITE_NAME`) | the brand name |
| `email@example.com` | `public/index.html` (footer + FAQ), `public/privacy.html` (deletion-request email) | the real contact email |
| `[ZALO_LINK]` | `public/index.html` (hero button + footer link) | the real Zalo link |
| `[CẦN XÁC MINH]` | `public/thu-tuc.js` (every step note), `public/calc-core.js` + `cong-cu.js` (all rates/limits, `renewal.daysBefore`=120), `public/index.html` (renewal tool text), `public/privacy.html` | verified official facts with source, or remove the step. Calculator defaults are illustrative numbers, **not real** |
| `[CẦN XÁC MINH PHÁP LÝ]` | `public/privacy.html` (retention, public listing contacts) | lawyer-confirmed wording |
| `[MẪU]` | `starter-questions.example.json` | real starter content (import is always pending + unverified) |

Launch-time edits (not now): remove the noindex lines in `netlify.toml`, `robots.txt`, meta tags, set `SITE_INDEXING=on` (full list in SETUP.md §5).

## 9. How to work with the owner

- Reply in short plain language; Vietnamese for site text.
- Work in complete vertical slices: schema → server → mobile UI → admin controls → tests; then update CHANGELOG/SETUP.
- Before finishing any change: run `bash tests/run-all.sh`, check a phone-size screenshot, and report what passed and what the owner must do by hand (e.g. "run schema.sql again", "upload these files to GitHub").

## 10. Deployment layout and Node version (as reported by the owner, 2026-12-11)

- The GitHub repo has everything inside a **`vn-qa-site/` subfolder**. A root `netlify.toml` (added by Netlify's agent, merged) sets `[build] base = "vn-qa-site"`, `publish = "public"`, `functions = "netlify/functions"`. `vn-qa-site/netlify.toml` is unchanged (headers, CSP, noindex, `/admin*` no-store, clean-URL redirects, `NODE_VERSION = "20"`, `node_bundler = "esbuild"`). The root file is not part of this zip.
- **To verify after each deploy** (Netlify documents a search order package dir → base dir → repo root, and forum reports differ): `curl -sI https://SITE/ | grep -i -E "x-robots-tag|content-security-policy"` must show `noindex, nofollow` and the strict CSP, and `/thu-tuc`, `/cong-cu` must load. If not, copy the `[[headers]]` and `[[redirects]]` blocks into the root `netlify.toml`.
- Site is deployed (private test), homepage loads, Neon (Frankfurt) schema ran OK, `DATABASE_URL` and `ADMIN_PASSWORD` are set in Netlify. Open bug at hand-off time: sending a question shows "Có lỗi xảy ra. Vui lòng thử lại sau." → diagnostics added (§11); root cause not yet known because it needs the live `/api/health` output.
- **Node:** Node 20 passed end-of-life in April 2026. Netlify's default for new sites is Node 24 (changelog 2026-07-07). All tests here run on Node 22.23; Node 24 was not tested. Recommendation: set `NODE_VERSION = "22"` in `vn-qa-site/netlify.toml` (one line), redeploy, check `/api/health` and a question submit; consider 24 later after running `tests/run-all.sh` on it. Not changed yet (owner decides).

## 11. Change log of the `/api/health` + error-code fix (2026-12-11)

Changed: `netlify/functions/lib/shared.js`, `netlify/functions/questions.js`, `public/app.js`, `tests/run-all.sh`, `CHANGELOG.md`, `SETUP.md`, `HANDOFF.md`. New: `netlify/functions/health.js`, `tests/server/test12.mjs`, `tests/browser/shot13.cjs`. Other functions still return the generic message without a code (extend `questions.js`'s catch pattern if needed). Not changed: `schema.sql`, `netlify.toml`.

## 12. Test result (final run, 2026-12-11)

Command: `bash tests/run-all.sh`: exit code 0.

```
PASS  server  test: ALL TESTS PASSED
PASS  server  test2: DEADLINE TESTS PASSED
PASS  server  test3: OLD-DELETE TESTS PASSED
PASS  server  test4: IMPORT TESTS PASSED
PASS  server  test5: SEARCH + PAGE TESTS PASSED
PASS  server  test6: MONTH 2 TESTS PASSED
PASS  server  test7: STATS TESTS PASSED
PASS  server  test8: SLICE 1 (LEADS) TESTS PASSED
PASS  server  test9: SLICE 2 (BOARD) TESTS PASSED
PASS  server  test11: HOME (VIEWS + API) TESTS PASSED
PASS  server  test12: HEALTH + ERROR CODE TESTS PASSED
PASS  server  test10-calc: CALC TESTS PASSED
PASS  browser shot3
PASS  browser shot4
PASS  browser shot5
PASS  browser shot6
PASS  browser shot7
PASS  browser shot8
PASS  browser shot9
PASS  browser shot10
PASS  browser shot11
PASS  browser shot12
PASS  browser shot13
KẾT QUẢ: 23 đạt, 0 lỗi
```

23 of 23 suites pass (12 server + 11 browser). The tests contain only fake values; no real credential exists anywhere in the project. Nothing was deployed or published by Claude.
