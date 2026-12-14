# Changelog

Rule: whenever `schema.sql` changes, paste the whole file into Neon SQL Editor again (safe to re-run).

## Calmer reading redesign, name is now "Góc Việt Séc" (2026-12-14)

- **Name:** visible titles, headers, meta tags, Open Graph text, footer and the preview image now say **Góc Việt Séc** (a corner, a meeting place). The email `gocvietsec@gmail.com`, the domain and the line "Vận hành bởi Ateka" are unchanged. The operator line in the privacy page is still "Tuan Nguyen – Ateka, IČO 08415277, Bezejmenná 2884/1, 350 02 Cheb, gocvietsec@gmail.com", with only the site name updated. Share pages built by Netlify Functions still use the name in `netlify/functions` (that folder was not edited).
- **Look (`public/style.css` and the static pages):** off-white background `#FAF8F4`, near-black text `#1F1F1F`, one deep red `#7F1D2A`. Pastel stickers, the lotus mascot, gold squiggles and the bright Zalo blue button are gone. Body text is at least 18px with line-height 1.6. Buttons and links are at least 48px tall and use words, not an icon alone.
- **Phone homepage:** "Tìm câu trả lời" and "Gửi câu hỏi" sit in the first screen. The document page is linked from the homepage and still says the list is "Sắp có". No document rows were added.
- **Words:** headings and the older calculator and procedure pages address the reader as "anh/chị".
- **Dates:** the residence-card calculator lists "Hôm nay", "Mở đợt" and "Hạn chót" in large type. Warning paragraphs on the estimate and procedure pages read down the page instead of side by side.

## Health-check fixes (2026-12-14)

- **Privacy (`public/privacy.html`):** removed the public draft note ("Bản nháp – cần kiểm tra pháp lý"). The page now addresses the reader as "anh/chị". The operator line stays "Tuan Nguyen – Ateka, IČO 08415277, Bezejmenná 2884/1, 350 02 Cheb, gocvietsec@gmail.com".
- **Document checklist (`public/checklists.js`, `public/giay-to-can-chuan-bi.html`, `public/giay-to-can-chuan-bi.js`):** removed the unpublished sample rows ("Mục mẫu… CHƯA KIỂM TRA"). The page shows a "Sắp có" state and does not list any documents. Checklist tests now expect that empty state.
- **Question form anchor (`public/app.js`):** opening `/#hoi` scrolls to "Gửi câu hỏi mới" after the community list has loaded, so the form is not left down the page on a phone.
- **Sticky header (`public/style.css`):** `section[id]` has `scroll-margin-top: 76px`, so anchor headings sit below the header.
- **Search (`public/index.html`):** placeholder shortened to "Tìm câu hỏi (không dấu)" so it fits at 390px.
- **Tap targets (`public/style.css`):** on screens under 720px, source links, footer links, privacy links, the consent link and FAQ links are at least 44px tall.
- **Kč in static copy (`public/cong-cu.js`, `netlify/functions/lib/listings.js`, `netlify/functions/lib/leads.js`):** grouped amounts use a non-breaking space, as in "2 500 Kč" and "25 000 Kč/tháng". Published questions and answers in the database were not edited.
- **Link previews:** `public/cong-cu.html` and `public/thu-tuc.html` now have the same Open Graph and Twitter tags as the other pages, so the existing meta test covers them. `noindex` is unchanged.

## "Phố Việt Giấy Cắt" reimagination (Phases 1–4, 2026-12-14; nothing deployed)

- **Design system & mascot (`public/style.css`, `public/ui.js`):** rice-paper grain background (`#FBF6EC`), ink-outlined (`1.5px solid #2A2723`) pastel sticker cards with solid offset shadows (`--sh-sticker`), original inline-SVG lotus-bud mascot **Bé Sen** in 3 poses (`wave`, `think`, `happy`), hand-drawn gold squiggle underlines, self-drawing dotted step connectors, squishy 120ms hover/tap physics, sticky auto-hiding mobile bottom action bar, and temporary `/?styleguide` preview panel. All motion strictly wrapped in `@media (prefers-reduced-motion: no-preference)`.
- **Homepage (`public/index.html`, `public/app.js`):**
  - **Moment 1 (Sticker Hero):** Bé Sen waving once on load + `ČSSZ` hero copy + 3 tactile buttons (`Gửi câu hỏi ngay`, `Tính ngày gia hạn thẻ`, `Nhắn Zalo`) + 6 interactive pastel sticker cards (`Thẻ cư trú`, `VZP`, `MOJE daně`, `ČSSZ`, `Hộ chiếu`, `Thư tiếng Séc`) that gently bob, tilt on pointer, and trigger situation filtering on tap.
  - **Moment 2 (`"Bạn đang cần gì?"` Picker):** 6 situation chips right under the hero that smoothly reorder `"Công cụ cho bạn"` cards (adding a `"★ Phù hợp nhất"` pill) and filter existing community Q&A without inventing any data.
  - **Moment 5 (Scroll Story):** `"Cách Ateka giúp bạn"` 3 honest steps linked by self-drawing dotted SVG paths, staggered 60ms scroll reveals, Bé Sen (`think`) privacy guard in `#askForm`, and Bé Sen (`happy`) friendly empty search state.
- **Calculator Journey (`public/tinh-ngay-gia-han.html`, `public/tinh-ngay-gia-han.js`):** kept `public/renewal-calc.js` and its tests untouched; added **Moment 4** self-drawing SVG journey timeline (showing `Mở đợt`, `Hôm nay`, `Hạn chót` strictly from computed dates), Bé Sen (`happy`/`think`), ~600ms countdown count-up, and mobile bottom bar.
- **Delight & polish (`public/404.html`, `public/giay-to-can-chuan-bi.html`):** added cute Bé Sen `404.html` page (with `noindex, nofollow` and OG/Twitter meta tags) and consistent warm `"anh/chị"` micro-copy throughout.
- **Placeholders left untouched for owner:** `[ZALO_LINK]`, `email@example.com`, `[TÊN NGƯỜI VẬN HÀNH, ĐỊA CHỈ]`.

## Warm pastel UI redesign (Phases 1–4, 2026-12-14; nothing deployed)

- **Design tokens & global styles (`public/style.css`, `public/ui.js`):** warm paper `#FBF6EC`, elevated `#FFFDF8` cards, AA/AAA verified ink/muted/Zalo/brand colours, 6 category pastels (butter, coral, mint, sky, lilac, pink), compact ~62px sticky header, squishy 120ms hover/tap buttons & cards, and `IntersectionObserver` staggered scroll reveal (`@media (prefers-reduced-motion: no-preference)` with instant no-JS/reduced-motion fallback).
- **Homepage redesign (`public/index.html`, `public/app.js`):** warm Ateka (Cheb) hero with `ČSSZ` fix and 3 big tactile buttons (`Gửi câu hỏi ngay`, `Tính ngày gia hạn thẻ`, `Nhắn Zalo`), **"Công cụ cho bạn"** pastel card grid (`Tính ngày gia hạn thẻ cư trú` live + `Danh sách giấy tờ` & `Giải thích thư tiếng Séc` coming-soon cards with `Báo cho tôi khi có` Zalo links), pastel-badged community Q&A cards, friendly empty state, clearly visible privacy warning, smooth `<details>` FAQ accordions, and tidy espresso footer.
- **Calculator polish (`public/tinh-ngay-gia-han.html`, `public/tinh-ngay-gia-han.js`):** kept `public/renewal-calc.js` logic untouched; added big `dd.mm.yyyy` input, result card pop-in + status badge with colour + icon + words, and ~600ms count-up animation for the computed countdown (instant in reduced-motion).
- **Placeholders left untouched for owner:** `[ZALO_LINK]`, `email@example.com`.

## Text quality pass, Zalo/Facebook link previews & document checklist page (2026-12-13; nothing deployed)

- **Job 1 (Text quality):** replaced `OSSZ` with `ČSSZ` in `public/index.html`, `public/app.js`, and `netlify/functions/lib/shared.js`; normalized `xóa` → `xoá` in `public/privacy.html`.
- **Job 2 (Link previews):** generated 1200×630 `public/og-preview.png` (73.2 KB) in site colours; added Vietnamese Open Graph & Twitter meta tags to every static HTML page and SSR `/hoi-dap/*` pages (keeping `noindex, nofollow`). Added `tests/server/test-meta.mjs`.
- **Job 3 (Document checklists):** added `/giay-to-can-chuan-bi` (`public/giay-to-can-chuan-bi.html`, `public/checklists.js`, `public/giay-to-can-chuan-bi.js`) with 3 services (`Gia hạn pobyt`, `Trvalý pobyt`, `Đăng ký EET`), placeholder items marked `(CHƯA KIỂM TRA)`, print button, OAMP/Ateka note, Ateka Zalo button, and zero storage. Added `tests/server/test-checklists.mjs` and `tests/browser/test-checklist-ui.cjs`.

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
