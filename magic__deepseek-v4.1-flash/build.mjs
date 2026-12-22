// 构建脚本：esbuild 打包 src/main.js → dist/main.js（含 three.js），并生成资源清单。
import { build } from 'esbuild';
import { existsSync, mkdirSync, copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const outdir = join(root, 'dist');
if (!existsSync(outdir)) mkdirSync(outdir, { recursive: true });

const t0 = Date.now();
const result = await build({
  entryPoints: [join(root, 'src/main.js')],
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: ['chrome100', 'firefox100', 'safari15'],
  outfile: join(outdir, 'main.js'),
  minify: true,
  sourcemap: false,
  legalComments: 'none',
  logLevel: 'info',
  define: { 'process.env.NODE_ENV': '"production"' },
});

// 静态资源复制到 dist（便于直接部署整个 dist 目录）
for (const f of ['index.html', 'styles.css']) {
  copyFileSync(join(root, f), join(outdir, f));
}

const size = readFileSync(join(outdir, 'main.js')).length;
const manifest = {
  builtAt: new Date().toISOString(),
  bytes: size,
  kb: Math.round(size / 1024),
  buildMs: Date.now() - t0,
};
writeFileSync(join(outdir, 'build.json'), JSON.stringify(manifest, null, 2));
console.log(`✅ 构建完成：dist/main.js ${manifest.kb} KB（${manifest.buildMs}ms）`);
