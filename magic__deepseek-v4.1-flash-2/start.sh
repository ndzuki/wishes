#!/usr/bin/env bash
# 一键启动：构建 + 本地静态服务。浏览器打开 http://localhost:5173
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"
if [ ! -d node_modules ]; then
  echo "首次运行：安装依赖…"
  npm install --no-audit --no-fund
fi
npm run build
exec node serve.mjs
