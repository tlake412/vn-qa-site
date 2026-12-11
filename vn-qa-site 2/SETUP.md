# Setup guide (no coding needed)

Goal of the project: a Vietnamese person in Czechia gets a correct, checked answer faster than in a Facebook group.

## A. Neon (database, EU Frankfurt)
1. Sign in at console.neon.tech. Click **New project**.
2. Region: **AWS Europe (Frankfurt) – eu-central-1**. (Matches the privacy page; can't be changed later.)
3. Open **SQL Editor**. Open `schema.sql` from this folder, copy ALL of it, paste, click **Run**. Expect "success".
   - **Whenever `schema.sql` changes (see CHANGELOG.md), run the whole file again.** It is safe to re-run.
4. **Tables** should list: `questions`, `question_contacts`, `answers`, `deadlines`, `rate_events`.
5. Dashboard → **Connect** → tick **Connection pooling** → copy the `postgresql://…` string into a password manager. Never put it in a file in this folder.

## B. Private GitHub repo
6. github.com → **New repository** → name `vn-qa-site` → **Private** → Create.
7. **uploading an existing file** → drag in everything in this folder (`public`, `netlify`, `schema.sql`, `netlify.toml`, `package.json`, `package-lock.json`, `.gitignore`, the `.md` files, `starter-questions.example.json`). No `node_modules`. **Commit changes**.
   - To update later: open the file on GitHub → pencil → paste → Commit (or upload the changed files again). Netlify redeploys by itself.

## C. Netlify
8. app.netlify.com → **Add new site → Import an existing project → GitHub** → pick the repo. Build command empty, publish directory `public`.
9. Before deploying, add environment variables (tick **Contains secret values**, scope must include **Functions**):
   - `DATABASE_URL` = the Neon string from step 5
   - `ADMIN_PASSWORD` = a long password you invent (16+ characters)
10. **Deploy**. Wait for "Published".
11. **Site configuration → General → Change site name** → something unguessable, e.g. `vqa-test-7k2m9x4q`.
12. The address is reachable by anyone who has it. The test site is protected by the unguessable name, noindex (meta tags + header + robots.txt) and an empty feed. Share the address with no one yet.
13. After changing a variable: **Deploys → Trigger deploy**.

## 5-minute test on your phone (private)
1. (30 s) Home page loads in Vietnamese: hero text, yellow **Gửi câu hỏi**, blue **Nhắn Zalo**, a search box. No "Hạn quan trọng" box yet.
2. (1 min) Send a test question (contact `test-contact-123`, tick consent). Without the tick it must refuse. You see "Cảm ơn bạn!…". It does NOT appear in the feed.
3. (1 min) `/admin`: wrong password fails; right one shows the question under **Chờ duyệt** with the contact marked private.
4. (1 min) **✔ Duyệt**, **+ Thêm câu trả lời**, tick **Đã kiểm chứng**, add a source link, **Lưu**.
5. (1 min) Home page: the question and answer show, green **✔ Đã kiểm chứng** badge, the line "Luật, phí và hạn nộp vui lòng kiểm tra lại với văn phòng." under the answer.
6. (30 s) Search: type `the cu tru` (no accents) → finds a question containing "thẻ cư trú". Type `xyz123` → "Không tìm thấy…".
7. (30 s) Tap **Mở trang riêng để chia sẻ →**: a clean address like `/hoi-dap/12-ten-cau-hoi` opens with the same content. Nothing about `test-contact-123` anywhere.
8. (30 s) Admin: add a deadline in **📅 Hạn quan trọng** (future date) → it shows at the top of the home page.
9. Clean up in admin: **Xóa** the test question and deadline.
10. (10 s) `/robots.txt` shows `Disallow: /`.

## More phone tests (Month 2–3 features)
11. Home page: tap **✈️ Báo giá vé máy bay**, send a test request (future date, Zalo `test-zalo-123`, tick consent). `/admin` → **✈️ Yêu cầu báo giá vé** shows it; **Xóa** it. The Zalo text appears nowhere public.
12. Tap **Câu hỏi tuần này** (`/tuan-nay`): your approved test question is listed. Tap **Sao chép link**, paste it into a Zalo chat to yourself. On a phone, **Zalo / ứng dụng khác** opens the share sheet.
13. `/admin` → **📊 Thống kê** opens and shows numbers (all zero/— at first).
14. Home page → **🧾 Dịch vụ**: send a test visa request. `/admin` → **🧾 Yêu cầu dịch vụ** shows it; delete it.
15. Open `/viec-lam`, post a test job (tick both consents). It does NOT appear publicly. `/admin` → **💼🏠 Tin việc làm & nhà ở** → **Duyệt** → reload `/viec-lam`: it shows with your contact. Try searching `tim viec cheb`. Tap **Đã có người / Ẩn**: it disappears. Same for `/nha-o`.
16. Open `/thu-tuc`: tick two steps, reload, they stay ticked. Tap the button at the bottom: you land on the matching request form.
17. Open `/cong-cu`: change the numbers, the result updates. Tap **Sao chép link**, paste into Zalo: the link reopens with your numbers.
18. Home page: type a question in the big box and tap **Hỏi ngay**: the form below is filled in (check the topic, tick consent, send). Tap a chip such as **Paušál 2027**: the list is filtered. Open `/` after you have an answered question: it appears under **Theo chủ đề**; open its page a few times (from another phone) and it moves up in **Được xem nhiều nhất**.
19. On the home page, enter a card expiry date in **Tính ngày nộp gia hạn thẻ**: you see the window. Remember the 120-day rule is `[CẦN XÁC MINH]`.

## Before launch: fill in the facts (Slices 3–4)
- `public/thu-tuc.js` (list `GUIDES`): replace each `[CẦN XÁC MINH]` with the official fact + source, or delete the step.
- `public/calc-core.js` (`CONFIG`, including `renewal.daysBefore` = 120 for the home tool) and the labels in `public/cong-cu.js`: the defaults are ILLUSTRATIVE only. Replace with current official values.

## If sending a question shows "Có lỗi xảy ra" (troubleshooting)
1. Open `https://YOUR-SITE/api/health` in the phone browser.
   - `{"db":"ok"}` → database and tables are fine; send a question again and read the code in brackets.
   - `{"db":"ok","schema":"missing",...}` → `schema.sql` was run in a different Neon database/branch than the one in `DATABASE_URL`. Run it again in the SAME project/branch/database that the connection string copies from.
   - `{"db":"error","code":"ENV_DB_URL_MISSING",...}` → Netlify functions cannot see `DATABASE_URL`: in Netlify → Site configuration → Environment variables, make sure it is set for **Functions** and **Runtime** (scope "All"), then **Deploys → Trigger deploy → Clear cache and deploy site**. Variables only reach functions after a new deploy.
   - `ENV_DB_URL_FORMAT` → the value is not a `postgresql://…` string. Copy it again from Neon (Connect → pick the role/database → copy the URL, not the `psql` command with extra text).
   - `DB_28P01` → password or role is wrong (did you reset the password in Neon after copying?). Copy a fresh string.
   - `DB_3D000` → the database name in the URL does not exist.
   - `NET_CONNECT`, `NET_ENOTFOUND`, `NET_ETIMEDOUT` → Netlify cannot reach Neon: wrong host in the URL, project paused/deleted, or Neon outage.
2. Netlify → Logs → Functions → `questions` shows one line per error: `{"where":…,"code":…,"message":…}` (no secrets in it).
3. If `/api/health` itself shows a Netlify error page (404/502), the functions were not built: check Deploys → latest deploy → Functions tab lists 11 functions, and that the build base directory is `vn-qa-site`.
4. After a root-level `netlify.toml` change, check the headers still apply: in a terminal `curl -sI https://YOUR-SITE/ | grep -i -E "x-robots-tag|content-security-policy"` must show `noindex, nofollow` and the CSP. If they are missing, the settings in `vn-qa-site/netlify.toml` are not being read: copy its `[[headers]]` and `[[redirects]]` blocks into the root `netlify.toml` (the one with `base = "vn-qa-site"`).

## Admin tools
- **🧾 Yêu cầu dịch vụ**: private visa / property / tax requests. Mark done / delete; delete older than 12 months (monthly, manual).
- **💼🏠 Tin việc làm & nhà ở**: nothing is public until **Duyệt**. Contact of an approved listing IS public (with the poster's consent). Listings hide themselves after 30 days. Delete old ones monthly.
- **Nhập câu hỏi mẫu**: upload a JSON file (format in the box at the top of admin, example in `starter-questions.example.json`). Everything imports as PENDING with answers NOT verified; duplicate titles are skipped; you get a summary.
- **Cũ hơn 12 tháng**: questions whose last answer is over 12 months old, with **Xoá tất cả** (confirm dialog). Unanswered questions are not listed. The 12-month rule is NOT automatic: use this tab regularly (e.g. first of each month).
- **📊 Thống kê**: counts per category and the average time from question to the first checked answer (your key number). Imported starter questions are not counted.
- **✈️ Yêu cầu báo giá vé**: private flight quote requests (Zalo contact). Mark done / delete. Delete ones older than 12 months with the button inside the panel (also monthly).
- **Duyệt** publishes a question (with its answer, without the badge until you tick **Đã kiểm chứng** on the answer).

---

# LAUNCH CHECKLIST (v1 target: 15 January 2027)
Do not start this until the private test above passed and you say "go". Work top to bottom.

### 1. Content (you)
- [ ] Import starter questions (JSON), then for each one: check every fact against the official source, fix wording, put the real source link, tick **Đã kiểm chứng** only if you are sure, then **Duyệt**.
- [ ] Every `[CẦN XÁC MINH]` and `[MẪU]` is gone from approved content (search the admin list for `[`).
- [ ] EET: confirm whether EET is still in force before publishing any EET answer. [CẦN XÁC MINH]

### 2. Replace placeholders (GitHub: open file → pencil → edit → Commit)
| Placeholder | Where | Replace with |
|---|---|---|
| `[TÊN THƯƠNG HIỆU]` | `public/index.html`, `public/privacy.html`, `public/admin.html` (every occurrence), `netlify/functions/lib/shared.js` (`SITE_NAME`) | your brand name |
| `email@example.com` | `public/index.html`, `public/privacy.html` (every occurrence) | your email |
| `[ZALO_LINK]` | `public/index.html` (2 places) | your Zalo link (e.g. `https://zalo.me/…`) |
| `[TÊN THƯƠNG HIỆU / TÊN NGƯỜI VẬN HÀNH, ĐỊA CHỈ]` | `public/privacy.html` | operator name and address |

Tip: on GitHub press `.` on the repo page for a web editor with search across all files (search for `[` and `example.com`).

### 3. Legal and privacy (you + a qualified person)
- [ ] Privacy page reviewed by someone with legal knowledge; remove "Bản nháp – cần kiểm tra pháp lý" only after that.
- [ ] Consent wording, retention (12 months after last answer), Neon region (Frankfurt) and deletion-by-email process confirmed.
- [ ] You can actually answer deletion emails within 30 days (admin → **Xóa** removes question, answers and contact).
- [ ] Monthly reminder set for the **Cũ hơn 12 tháng** tab AND the "Xoá yêu cầu cũ hơn 12 tháng" button in the flight-quote panel.
- [ ] Legal check of the flight-quote retention (12 months after submission). [CẦN XÁC MINH PHÁP LÝ]
- [ ] Decide who answers flight quotes and how fast (the form promises a Zalo reply). Do not promise prices on the site.

### 4. Security
- [ ] `ADMIN_PASSWORD` is long and unique; `DATABASE_URL` only in Netlify variables (never in files or chat).
- [ ] Test once more: a question stays hidden until approved; contact never shows publicly.
- [ ] Admin keeps `noindex` forever. Do not remove it from `public/admin.html` or the `/admin*` block in `netlify.toml`.

### 5. Allow Google (ONLY after 1–4 are done and you say go)
- [ ] Netlify → Environment variables → add `SITE_INDEXING` = `on` (makes the shareable question pages indexable). Trigger deploy.
- [ ] `netlify.toml`: delete the line `X-Robots-Tag = "noindex, nofollow"   # TEST: …` in the first `[[headers]]` block (the one for `/*`). Keep the `/admin*` block.
- [ ] `public/index.html` and `public/privacy.html`: delete the line `<meta name="robots" content="noindex, nofollow">`. Keep it in `admin.html`.
- [ ] `public/robots.txt`: replace its contents with
  ```
  User-agent: *
  Disallow: /admin
  ```
- [ ] Optional: custom domain (Netlify → Domain management).

### 6. Go-live check (5 minutes, phone, after deploy)
- [ ] Home page, search, question page, admin login all work on the real address.
- [ ] `view-source:` of the home page no longer contains `noindex`; of `/admin` it still does.
- [ ] Share one question page link in a private Facebook/Zalo chat: the preview shows the title.
