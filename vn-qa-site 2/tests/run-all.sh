#!/usr/bin/env bash
# Chạy toàn bộ kiểm thử: bash tests/run-all.sh
# Cần: Node 20+, npm (để cài @electric-sql/pglite vào thư mục tạm, KHÔNG đụng package.json), và Playwright + Chromium cho phần trình duyệt.
# Không cần DATABASE_URL thật, không gọi Neon: kiểm thử dùng PGlite (Postgres chạy trong WASM) thay cho Neon.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"; ROOT="$(dirname "$HERE")"
export SITE_ROOT="$ROOT"
export TEST_TMP="${TEST_TMP:-/tmp/vn-qa-tests}"
W="$TEST_TMP/work"
rm -rf "$W"; mkdir -p "$W" "$TEST_TMP/shots"
cp -r "$ROOT/netlify" "$W/"; cp "$ROOT/schema.sql" "$W/"; cp "$ROOT/starter-questions.example.json" "$W/example.json"
echo '{"name":"vn-qa-test-work","type":"module"}' > "$W/package.json"
(cd "$W" && npm install --no-save --no-audit --no-fund @electric-sql/pglite >/dev/null 2>&1) || { echo "Không cài được @electric-sql/pglite (cần mạng npm)"; exit 2; }
# Bản giả của @neondatabase/serverless (chạy bằng PGlite). Đặt SAU khi npm install, vì npm sẽ xoá gói không khai báo.
mkdir -p "$W/node_modules/@neondatabase/serverless"
cp "$HERE/stub/neon-stub.js" "$W/node_modules/@neondatabase/serverless/index.js"
echo '{"name":"@neondatabase/serverless","type":"module","main":"index.js"}' > "$W/node_modules/@neondatabase/serverless/package.json"
cp "$HERE"/server/*.mjs "$HERE"/tools/mk*.mjs "$HERE"/tools/dumpspec.mjs "$W/"
# tạo trang HTML mẫu cho vài kiểm thử trình duyệt
for m in mkpages mkboard dumpspec; do (cd "$W" && node "$m.mjs" >/dev/null 2>&1) || echo "cảnh báo: $m lỗi"; done
FAIL=0; PASS=0
for t in test test2 test3 test4 test5 test6 test7 test8 test9 test11 test12 test10-calc; do
  out="$(cd "$W" && timeout 180 node "$t.mjs" 2>&1)"; code=$?
  if [ $code -eq 0 ] && echo "$out" | tail -1 | grep -q "PASSED"; then PASS=$((PASS+1)); echo "ok    server  $t: $(echo "$out" | tail -1)"
  else FAIL=$((FAIL+1)); echo "FAIL  server  $t"; echo "$out" | tail -8; fi
done
for s in shot3 shot4 shot5 shot6 shot7 shot8 shot9 shot10 shot11 shot12 shot13; do
  out="$(timeout 180 node "$HERE/browser/$s.cjs" 2>&1)"; code=$?
  if [ $code -eq 0 ] && ! echo "$out" | grep -qE "^FAIL|errors \[[^]]|pageerrors: \[[^]]|Error:"; then PASS=$((PASS+1)); echo "ok    browser $s"
  else FAIL=$((FAIL+1)); echo "FAIL  browser $s"; echo "$out" | tail -8; fi
done
echo "KẾT QUẢ: $PASS đạt, $FAIL lỗi"
[ $FAIL -eq 0 ]
