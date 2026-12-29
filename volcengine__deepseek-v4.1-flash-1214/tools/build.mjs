// 构建脚本：把模板、样式、three.js 与各 app 模块拼成单文件 HTML（无外部依赖）。
// 用法：node tools/build.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'src');
const read = (p) => fs.readFileSync(p, 'utf8');

const tpl = read(path.join(SRC, 'index.template.html'));
const css = read(path.join(SRC, 'styles.css'));
const vendor = read(path.join(SRC, 'vendor/three.min.js')) + '\n' + read(path.join(SRC, 'vendor/three-addons.js'));

const appDir = path.join(SRC, 'app');
const files = fs.readdirSync(appDir).filter((f) => f.endsWith('.js')).sort();
let app = '';
for (const f of files) app += `\n/* ===== ${f} ===== */\n` + read(path.join(appDir, f)) + '\n';
// 所有模块包进一个 IIFE，避免污染全局
app = `(function () {\n'use strict';\n${app}\n})();\n`;

// 防止内联脚本里出现 </script> 提前闭合
const safeScript = (s) => s.replace(/<\/script/gi, '<\\/script');
const safeStyle = (s) => s.replace(/<\/style/gi, '<\\/style');

let out = tpl;
const put = (tag, val) => { if (!out.includes(tag)) throw new Error('模板缺少占位符 ' + tag); out = out.replace(tag, () => val); };
put('/*__INLINE_CSS__*/', safeStyle(css));
put('/*__INLINE_VENDOR__*/', safeScript(vendor));
put('/*__INLINE_APP__*/', safeScript(app));

const outFile = path.join(ROOT, 'dist', 'manifest.html');
fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, out);
console.log(`built ${path.relative(ROOT, outFile)}  ${(out.length / 1024).toFixed(1)} KB  (app ${(app.length / 1024).toFixed(1)} KB, ${files.length} modules)`);
