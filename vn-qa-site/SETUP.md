# Setup guide (no coding needed)

Goal for v1: a Vietnamese visitor asks a question in Vietnamese, it saves safely to Neon, and you approve & answer it in `/admin`.

## 1. Neon (database, EU Frankfurt)
1. Open [console.neon.tech](https://console.neon.tech) → your project (region: **AWS Europe Frankfurt – eu-central-1**).
2. Open **SQL Editor**, paste ALL of `schema.sql`, click **Run**. Expect "Success". Safe to re-run anytime.
3. Dashboard → **Connect** → tick **Connection pooling** → copy the `postgresql://…` string (keep it only in Netlify Environment Variables, never in files or chat).

## 2. GitHub (`vn-qa-site/` subfolder)
Upload everything in this folder into your private GitHub repo under `vn-qa-site/`. Netlify redeploys automatically.

> **Important if your repo has a root `netlify.toml`:** Make sure the root `netlify.toml` sets `[build] base = "vn-qa-site"`, does NOT pin `NODE_VERSION = "20"` (use `"22"`), and includes the `[[headers]]` + `[[redirects]]` blocks from `vn-qa-site/netlify.toml` if `/admin` gives 404.

## 3. Netlify Environment Variables
In Netlify → **Site configuration → Environment variables** (scope must include **Functions** & **Runtime**):
- `DATABASE_URL` = your Neon `postgresql://…` string
- `ADMIN_PASSWORD` = a long password (16+ characters)
- Leave `SITE_INDEXING` unset until public launch.

After adding or changing any variable: **Deploys → Trigger deploy → Clear cache and deploy site**.

## 4. 2-minute live test on your phone
1. Open `https://YOUR-SITE/api/health` → must show `{"db":"ok"}`.
   - `{"db":"ok","schema":"missing",...}` → run `schema.sql` in the exact Neon database/branch that `DATABASE_URL` points to.
   - `ENV_DB_URL_MISSING` → `DATABASE_URL` isn't scoped to **Functions**, or needs a fresh **Clear cache and deploy**.
   - `ENV_DB_URL_FORMAT` / `DB_28P01` → copy a fresh `postgresql://…` URL from Neon Connect and redeploy.
   - `NET_CONNECT` / `NET_ENOTFOUND` → check Neon project isn't paused/deleted and host matches.
2. Open `https://YOUR-SITE/` → send a test question (with fake contact `test-123`, tick consent). Expect green "Cảm ơn bạn!…". Reload: it must NOT appear publicly yet.
3. Open `https://YOUR-SITE/admin` → log in with `ADMIN_PASSWORD` → see the question under **Chờ duyệt** with `🔒 Liên lạc: test-123`.
4. Click **+ Trả lời**, tick **Đã kiểm chứng**, save, then click **✔ Duyệt**.
5. Reload `https://YOUR-SITE/` → question & answer appear publicly with green **✔ Đã kiểm chứng**, and `test-123` appears NOWHERE public.
6. Clean up: delete the test question in `/admin`.

## 5. Launch checklist (only when you decide to go public)
1. Replace placeholders: `[TÊN THƯƠNG HIỆU]`, `[ZALO_LINK]`, `email@example.com`, `[TÊN THƯƠNG HIỆU / TÊN NGƯỜI VẬN HÀNH, ĐỊA CHỈ]`.
2. Have `public/privacy.html` reviewed legally, then remove the draft banner.
3. Remove `noindex` only at launch:
   - Delete `X-Robots-Tag = "noindex, nofollow"` in `netlify.toml` (keep the `/admin*` block forever).
   - Remove `<meta name="robots" content="noindex, nofollow">` from `public/index.html` and `public/privacy.html` (keep it in `public/admin.html` forever).
   - Change `public/robots.txt` to `Allow: /` + `Disallow: /admin`.
   - Set `SITE_INDEXING=on` in Netlify and redeploy.
