#!/usr/bin/env bash
# Chạy toàn bộ kiểm thử v1: bash tests/run-all.sh
# Cần: Node 20+, npm (cài @electric-sql/pglite vào thư mục tạm, KHÔNG đụng package.json), và Playwright cho phần trình duyệt.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"; ROOT="$(dirname "$HERE")"
export TEST_TMP="${TEST_TMP:-/tmp/vn-qa-tests}"
W="$TEST_TMP/work"
rm -rf "$W"; mkdir -p "$W"
cp -r "$ROOT/netlify" "$W/"; cp -r "$ROOT/public" "$W/"; cp "$ROOT/schema.sql" "$W/"
echo '{"name":"vn-qa-test-work","type":"module"}' > "$W/package.json"
(cd "$W" && npm install --no-save --no-audit --no-fund @electric-sql/pglite >/dev/null 2>&1) || { echo "Không cài được @electric-sql/pglite"; exit 2; }
mkdir -p "$W/node_modules/@neondatabase/serverless"
cp "$HERE/stub/neon-stub.js" "$W/node_modules/@neondatabase/serverless/index.js"
echo '{"name":"@neondatabase/serverless","type":"module","main":"index.js"}' > "$W/node_modules/@neondatabase/serverless/package.json"
cp "$HERE"/server/*.mjs "$W/"

FAIL=0; PASS=0
for t in test-core test-health test-renewal test-meta test-checklists; do
  out="$(cd "$W" && timeout 180 node "$t.mjs" 2>&1)"; code=$?
  if [ $code -eq 0 ] && echo "$out" | tail -1 | grep -q "PASSED"; then PASS=$((PASS+1)); echo "ok    server  $t: $(echo "$out" | tail -1)"
  else FAIL=$((FAIL+1)); echo "FAIL  server  $t"; echo "$out" | tail -8; fi
done
for s in test-ui test-checklist-ui; do
  out="$(timeout 180 node "$HERE/browser/$s.cjs" 2>&1)"; code=$?
  if [ $code -eq 0 ] && ! echo "$out" | grep -qE "^FAIL|Error:"; then PASS=$((PASS+1)); echo "ok    browser $s"
  else FAIL=$((FAIL+1)); echo "FAIL  browser $s"; echo "$out" | tail -8; fi
done

echo "KẾT QUẢ: $PASS đạt, $FAIL lỗi"
[ $FAIL -eq 0 ]
