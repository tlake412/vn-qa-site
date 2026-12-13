# HANDOFF – vn-qa-site (Simplified v1)

Read this first. The owner is a **non-coder**: explain in plain language and give exact click-by-click steps when the owner has to act.

## 0. Hard rules
1. **Nothing is deployed, published or shared without the owner's explicit OK.**
2. **`noindex` stays ON everywhere** (`netlify.toml`, `public/robots.txt`, HTML meta tags, `SITE_INDEXING` unset). `/admin*` keeps `noindex` + `no-store` **forever**.
3. **`docs/tone-guide-vi.md` applies to all Vietnamese text and answers.**
4. **Secrets only in Netlify environment variables** (`DATABASE_URL`, `ADMIN_PASSWORD`). Never in files, logs, or chat.
5. **Every question stays `pending` until the admin approves it.** `question_contacts` is NEVER joined in public queries.
6. **No answer shows "Đã kiểm chứng" unless the admin ticks it.** Legal line under every answer and footer stays intact.
7. **Never invent laws, fees, dates, or official facts.** Use `[CẦN XÁC MINH]`.
8. Remind users never to post passport / residence-card / rodné číslo numbers. Keep manual 12-month deletion (`deleteOld` with confirm + `expected` count 409 check).
9. Keep `schema.sql` idempotent. Update `CHANGELOG.md` and `SETUP.md` when behavior changes.
10. Keep strict CSP (`script-src 'self'; style-src 'self'`, zero inline scripts/styles, zero third-party scripts/fonts), `textContent` / `esc()`, honeypot `website`, hashed-IP rate limiting, `sameOrigin` on POSTs, HMAC admin token (12h) with brute-force throttling.

## 1. What v1 does
A fast, mobile-first Vietnamese Q&A site for Vietnamese people in Czechia:
- Visitor opens `/` → searches/browses approved questions (accent-free search, 10 topics from 1 single server source of truth) → submits a question via one clean form → saved `pending` in Neon (private contact stored in separate table).
- Owner opens `/admin` → logs in → reviews `pending` questions & private contact → edits/answers/verifies/approves → question goes live and gets a shareable SSR page `/hoi-dap/<id>-<slug>`.
- `/api/health` diagnoses DB connectivity, missing tables/functions, or misconfigured env vars with safe short codes and zero secrets.

## 2. File map (28 files total, incl. 6 self-hosted font files)
```
schema.sql                         4 core tables + vn_fold() (idempotent)
netlify.toml                       NODE_VERSION = "22", CSP + noindex, /admin redirect
package.json / package-lock.json   only runtime dep: @neondatabase/serverless ^1.2.2
SETUP.md / HANDOFF.md / CHANGELOG.md / IDEAS.md / docs/tone-guide-vi.md

netlify/functions/
  lib/shared.js                    single source of truth for CATEGORIES, DB helper, errorCode/logError, validators, SSR shell
  questions.js                     GET /api/questions (returns categories + approved feed) · POST (pending + private contact)
  admin.js                         POST /api/admin (9 actions: login, list, setStatus, update/deleteQuestion, add/update/deleteAnswer, deleteOld)
  health.js                        GET /api/health (SELECT 1 + 4 core tables + vn_fold)
  question-page.js                 GET /hoi-dap/* (SSR shareable page for answered questions)

public/
  index.html / app.js / style.css  home page (1 API call on load, 1 real question form)
  admin.html / admin.js            admin page (1 API call on load)
  privacy.html                     draft privacy page
  share.js                         share buttons for /hoi-dap/*
  robots.txt                       Disallow: /
  fonts/                           Be Vietnam Pro woff2 (400 + 700) + OFL.txt

tests/
  run-all.sh                       runs all 3 suites
  stub/neon-stub.js                PGlite Postgres stub
  server/test-core.mjs             end-to-end Q&A + admin + SSR + 12-month delete
  server/test-health.mjs           /api/health + error codes + secret scrubbing
  browser/test-ui.cjs              Playwright mobile UI test for / and /admin
```

## 3. Placeholders still to fill before public launch
- `[TÊN THƯƠNG HIỆU]` in `public/index.html`, `public/admin.html`, `public/privacy.html`, `netlify/functions/lib/shared.js`
- `[ZALO_LINK]` in `public/index.html`
- `email@example.com` in `public/index.html`, `public/privacy.html`
- `[TÊN THƯƠNG HIỆU / TÊN NGƯỜI VẬN HÀNH, ĐỊA CHỈ]` in `public/privacy.html`
