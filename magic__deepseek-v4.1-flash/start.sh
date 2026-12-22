#!/usr/bin/env bash
# 一键构建并启动：./start.sh 然后打开 http://localhost:5173
set -euo pipefail
cd "$(dirname "$0")"
if [ ! -d node_modules ]; then
  echo "首次运行，安装依赖…"
  npm install --no-audit --no-fund
fi
echo "构建中…"
node build.mjs
echo "启动服务器…"
exec node serve.mjs
