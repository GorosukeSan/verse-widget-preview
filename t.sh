# 型の確認 → 試験用の CLI を作る → 実行
npx tsc --noEmit 2>&1 | grep -v "^parser\|^  " | head
node esbuild.js --test 2>&1 | grep -i error -A5
[ $# -gt 0 ] && node out/test/cli.js "$@" 2>&1
