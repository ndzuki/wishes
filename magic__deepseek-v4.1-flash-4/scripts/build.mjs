import { build } from 'esbuild';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const result = await build({
  entryPoints: [path.join(root, 'src/main.js')],
  bundle: true,
  format: 'iife',
  minify: true,
  target: ['es2020'],
  write: false,
  legalComments: 'none',
  logLevel: 'info',
});

const js = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const css = await readFile(path.join(root, 'src/style.css'), 'utf8');
const template = await readFile(path.join(root, 'src/index.template.html'), 'utf8');

if (!template.includes('/*__STYLE__*/') || !template.includes('/*__SCRIPT__*/')) {
  throw new Error('模板缺少占位符');
}

const html = template
  .replace('/*__STYLE__*/', () => css)
  .replace('/*__SCRIPT__*/', () => js);

const outPath = path.join(root, 'index.html');
await writeFile(outPath, html, 'utf8');
console.log(`✓ 已生成 ${path.relative(root, outPath)} (${(Buffer.byteLength(html) / 1024).toFixed(1)} KB)`);
