import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { build } from 'esbuild';

const root = resolve(import.meta.dirname, '..');
const htmlPath = resolve(root, 'index.html');
const cssPath = resolve(root, 'src/style.css');
const outputPath = resolve(root, 'pelican-ride.html');

const [html, css] = await Promise.all([readFile(htmlPath, 'utf8'), readFile(cssPath, 'utf8')]);

const result = await build({
  entryPoints: [resolve(root, 'src/main.js')],
  bundle: true,
  format: 'iife',
  target: ['es2020'],
  minify: true,
  write: false,
  legalComments: 'none',
  loader: { '.glsl': 'text' },
});

const js = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');

const inlined = html
  .replace(
    /<link rel="stylesheet" href="\/src\/style\.css" \/>/,
    () => `<style>\n${css}\n</style>`,
  )
  .replace(
    /<script type="module" src="\/src\/main\.js"><\/script>/,
    () => `<script>\n${js}\n</script>`,
  );

if (inlined === html) {
  throw new Error('构建失败：未能找到 index.html 中的样式或脚本占位符');
}

await mkdir(resolve(root, 'dist'), { recursive: true });
await writeFile(outputPath, inlined, 'utf8');
await writeFile(resolve(root, 'dist/index.html'), inlined, 'utf8');

const kb = (Buffer.byteLength(inlined, 'utf8') / 1024).toFixed(1);
console.log(`✓ 单文件构建完成：pelican-ride.html（${kb} KB）`);
console.log('  可直接用浏览器打开，无需本地服务器。');
