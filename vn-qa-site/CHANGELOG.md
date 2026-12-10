# Changelog

Rule: if an entry says "run schema.sql", paste the whole file into Neon SQL Editor again (safe to re-run).

## Home page redesign + design pass (done; nothing deployed)

- New home layout, top to bottom: ô hỏi lớn ("Hỏi bất cứ điều gì – visa, thuế, EET, vé máy bay") → việc thường gặp (6 chips) → Được xem nhiều nhất (top 10) → Theo chủ đề (5 mới nhất mỗi mục + "Xem tất cả") → Công cụ miễn phí ("Tính ngày nộp gia hạn thẻ") → dải tin cậy → hỏi đáp về trang web. The full feed + search, the question form, services and flight quote follow below. Empty sections hide themselves. No ads or sponsor slots.
- The big ask box does NOT send anything: it fills the normal form (title, body, guessed topic, default "Khác"). You still tick consent, and every question is still PENDING. You can change the topic in admin.
- View counter: `questions.views` (one integer). Counted when an answered question's own page is opened; one person (hashed IP, auto-deleted after 2 days) counts once per 24 h; robots skipped. **Run schema.sql.** New public endpoint `/api/home` (answered questions only, titles only).
- Renewal tool: `Calc.renewalWindow` in `public/calc-core.js`. The 120-day rule is `[CẦN XÁC MINH]` (comment in code + text on the page). Runs in the browser, stores nothing.
- Design: font **Be Vietnam Pro** (OFL license, self-hosted in `public/fonts/`, Vietnamese + Latin + Czech letters, 400 and 700 only), calm cream background, red + gold only as accents, flat buttons ≥ 48 px, base text 18 px, contrast ≥ 7:1 for body text, visible focus ring, no heavy animation. Home page weighs about 125 KB uncompressed on a phone.
- Privacy page: added the view counter line. Tests: `test11`, browser `shot12`; older browser mocks now know `.woff2`.

## Roadmap override (Month 6 on hold): 4 slices

### Slice 4 – `/cong-cu` calculators (done)
- Vay mua nhà (hypotéka): monthly payment, total interest, total paid, LTV, repayment-to-income and loan-to-annual-income checks.
- OSVČ: paušální daň vs chi phí khoán (80/60/40/30%) vs chi phí thực tế, shows the cheapest for the numbers entered.
- Runs only in the browser (no data sent). Result link keeps the numbers (`?c=hypo&price=…`) so it can be shared on Zalo/Facebook.
- Every norm (rates, limits, minimums) is an editable field marked `[CẦN XÁC MINH]`; defaults are ILLUSTRATIVE numbers, replace with official ones before launch (also in `public/calc-core.js` → `CONFIG`).
- No database change. Tests: `test10` (math), browser `shot11`.

### Slice 3 – `/thu-tuc` procedures hub (done)
- Three step-by-step checklists: mời bố mẹ/người thân (Séc vs Việt Nam), OSVČ thuế + VZP/ČSSZ, mua nhà ở Séc. Progress saved in the phone's localStorage only.
- Shows the upcoming "Hạn quan trọng" from the admin (same table as the home page).
- Each guide links to its Slice 1 form. Every fact is `[CẦN XÁC MINH]` (edit `GUIDES` in `public/thu-tuc.js`).
- No database change. Browser test: `shot10`.

### Slice 2 – Moderated Jobs & Housing board (done)
- Public pages `/viec-lam` (Nails, Nhà hàng, Kho, Văn phòng) and `/nha-o` (Phòng, Căn hộ, Sang nhượng). Server-rendered, work without JavaScript.
- Filters: city (Praha, Brno, Plzeň, Cheb, Ostrava, Karlovy Vary, Khác), category, pay/rent range, "Có chỗ ở" (jobs). Accent-free search: "tim viec cheb", "thue phong praha".
- Posting form (`/api/listing`): always PENDING; honeypot, rate limit 3/hour + 6/day per IP, separate consent that the contact is shown publicly. [CẦN XÁC MINH PHÁP LÝ]
- Admin "💼🏠 Tin việc làm & nhà ở": Duyệt, "Đã có người / Ẩn" (1 click), edit, delete, delete older than 12 months.
- Listings older than 30 days vanish from public queries automatically.
- **Run schema.sql** (new table `listings`). Tests: `test9`, browser `shot9`.

### Slice 1 – Service lead engine (done)
- Forms for Visa & mời người thân, Nhà đất & vay, Thuế & VZP (`/#dich-vu`); fields from one definition in `lib/leads.js`. No names/passport numbers; Zalo/phone + GDPR consent; honeypot + rate limit 3/hour + 10/day.
- Admin "🧾 Yêu cầu dịch vụ": mark done, delete, delete older than 12 months.
- **Run schema.sql** (new table `service_leads`). Tests: `test8`, browser `shot8`.

## Month 3 (partly done)

### Admin stats (done)
- Admin panel "📊 Thống kê": per category total / pending / published / verified, plus average and median time from question to the FIRST verified answer, and the pending backlog (oldest waiting).
- Counts only questions users sent; starter-content imports are excluded (`questions.is_imported`).
- The time uses the new `answers.verified_at` (set when you tick "Đã kiểm chứng"; kept when you edit; cleared if you untick). Answers verified before this change have no time and are not in the average.
- **Run schema.sql** (adds the two columns). Tests: `test7`.
- Fix found in browser testing: admin helper now accepts arrays of child elements (the stats table would have broken the admin page).

### Email to askers when answered (BLOCKED – waiting for you)
- Needs: your choice of email provider and an API key (Netlify variable), plus a legal decision on collecting an opt-in email. Not started. See IDEAS.md.

## Month 2 (done)

### Flight quote form
- Home page section "Báo giá vé máy bay": from, to, depart date, optional return date, adults, children, Zalo, GDPR consent (not pre-ticked), honeypot, rate limit (3/hour, 10/day per IP). No names or passport data collected.
- Saved to table `flight_quotes`, visible ONLY in admin ("✈️ Yêu cầu báo giá vé": mark done, delete, delete older than 12 months with confirm + count check). No public endpoint reads it.
- Privacy page updated (new data, 12-month retention). **Run schema.sql.** Tests: `test6`.

### "Câu hỏi tuần này" page (`/tuan-nay`)
- Server-rendered roundup of published questions with a new question or answer in the last 7 days (max 30), prefers the verified answer for the excerpt, legal line under every excerpt, share buttons, Open Graph tags. Linked from the home page.

### Share buttons
- On question pages and the weekly page: Facebook (sharer link), "Zalo / ứng dụng khác" (phone share sheet, where Zalo appears if installed; hidden on desktop) and "Sao chép link". No third-party scripts. A direct Zalo share URL could not be verified, so none is used (see IDEAS.md).

## Month 1 – launch v1 (target 15 Jan 2027)

### Item 5 – Launch checklist
- SETUP.md: full launch checklist (content, placeholders table, legal, security, allow-Google steps, go-live check).

### Item 4 – One page per answered question
- New `/hoi-dap/<id>-<slug>` pages (server-rendered so Facebook/Zalo previews work). Only questions with status "answered". Wrong slug → 301 to the right one.
- Feed cards link to the page ("Mở trang riêng để chia sẻ →").
- Every answer now shows the line "Luật, phí và hạn nộp vui lòng kiểm tra lại với văn phòng." (feed and question page).
- noindex on these pages until `SITE_INDEXING=on` is set in Netlify.
- Tests: `test5`.

### Item 3 – Search without accents
- Search box on the feed; "the cu tru" finds "thẻ cư trú"; all words must match; searches title, body and answers; never touches contacts or pending questions.
- **Run schema.sql** (adds the `vn_fold` function).
- Fix: slow old search results can no longer overwrite newer ones.
- Tests: `test5`.

### Item 2 – "Cũ hơn 12 tháng" admin view
- Tab listing questions whose last answer is older than 12 months, with "Xoá tất cả" (confirm + count check). Unanswered questions are not included.
- Tests: `test3`.

### Item 1 – Starter-content import
- Admin "Nhập câu hỏi mẫu": JSON `[{category,title,body,answer,source_url}]`. Always pending + unverified, duplicates (same title) skipped, summary shown. Max 100 per file.
- Example file: `starter-questions.example.json`. Tests: `test4`.
- Fix: the file input is attached to the page so the picker opens on every phone browser.

## Earlier (pre-roadmap)
- Q&A feed on Neon + Netlify Functions, pending-until-approved moderation, private contacts table.
- Admin page (password from `ADMIN_PASSWORD`): approve/hide/edit/delete, answers with "Đã kiểm chứng", "Hạn quan trọng" box.
- Privacy page (draft), GDPR consent, honeypot + rate limit per IP, noindex + robots.txt, Zalo button placeholder.
- Tests: `test`, `test2`.
