# Changelog

Rule: whenever `schema.sql` changes, paste the whole file into Neon SQL Editor again (safe to re-run).

## Residence-card renewal date calculator (`/tinh-ngay-gia-han`, 2026-12-13; nothing deployed)

- Added static browser-only page `public/tinh-ngay-gia-han.html` + `public/renewal-calc.js` + `public/tinh-ngay-gia-han.js` (Czech `dd.mm.yyyy` input, UTC Date math for 120-day window across month ends & leap years, green/orange/red status, OAMP/Ateka note, Ateka Zalo button, zero data stored or sent).
- Added `/tinh-ngay-gia-han` redirect in `netlify.toml` and navigation/hero link in `public/index.html`.
- Added unit test suite `tests/server/test-renewal.mjs` wired into `tests/run-all.sh`.

## Brand name set to "Gốc Việt Séc" (2026-12-13; nothing deployed)

- Replaced `[TÊN THƯƠNG HIỆU]` with **Gốc Việt Séc** (tagline: *Hỏi đáp & Dịch vụ tổng hợp tại Séc*) in `public/index.html`, `public/admin.html`, `public/privacy.html`, and `netlify/functions/lib/shared.js`. No database change.

## Ruthless v1 simplification + live submit/admin fixes (2026-12-12; nothing deployed)

- **Simplified to core v1 Q&A + Admin** (full previous 81-file version archived safely in backup before cleanup):
  - Cut 7 unfinished/placeholder side-features from v1 (jobs/housing board, service leads, flight quotes, procedures placeholders, calculator placeholders, deadlines, weekly page, top-10/views, reactions).
  - Reduced from **81 files / 6,188 lines** to **28 files / ~1,750 lines** (5 Netlify functions instead of 12; 4 database tables instead of 8; 9 admin actions instead of 29; 1 homepage API call instead of 4; 1 real question form instead of 2).
- **Single source of truth for topics:** `CATEGORIES` now lives ONLY in `netlify/functions/lib/shared.js` (10 topics covering visa, tax, OSSZ/VZP, finance, loans/debt, flights, visa legal cases, translation, doctors, other). Both `/api/questions` and `/api/admin` return `categories` to the browser; `schema.sql` drops any brittle old category `CHECK` constraint safely.
- **Hardened live v1 submit + admin debugging:**
  - `netlify.toml`: upgraded `NODE_VERSION` from `"20"` (EOL April 2026) to `"22"`, added `/admin` → `/admin.html` redirect.
  - `netlify/functions/admin.js` + `public/admin.js`: added secret-scrubbing `logError()` + short `(mã lỗi: …)` codes; admin now loads in 1 single API call (`list`) so nothing extraneous can ever crash question approval.
  - `netlify/functions/health.js`: checks `SELECT 1`, the 4 core v1 tables, and `vn_fold(text)`.
  - `public/app.js`: shows short `(mã lỗi: …)` codes on both feed load (`GET`) and question submit (`POST`) failures.
- **Consolidated tests:** replaced 30 fragmented test files with 3 comprehensive v1 suites (`test-core.mjs`, `test-health.mjs`, `test-ui.cjs`) in `tests/run-all.sh`.
- **Run `schema.sql`** in Neon SQL Editor once (idempotent; drops old 5-category check constraint cleanly).
