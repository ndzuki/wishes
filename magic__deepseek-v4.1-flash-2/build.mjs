// 构建脚本：把 src/ 里的 ES 模块打包成单文件 dist/bundle.js，并把 index.html + styles.css 一并写入 dist/
import { build } from 'esbuild';
import { cp, mkdir, readFile, writeFile, stat } from 'node:fs/promises';
import { join } from 'node:path';

const root = new URL('.', import.meta.url).pathname;
const dist = join(root, 'dist');

await mkdir(dist, { recursive: true });

const t0 = Date.now();
const result = await build({
  entryPoints: [join(root, 'src/main.js')],
  bundle: true,
  format: 'esm',
  target: ['chrome110'],
  outfile: join(dist, 'bundle.js'),
  minify: true,
  sourcemap: false,
  legalComments: 'eof',
  logLevel: 'warning',
  metafile: true,
});

// 静态资源：HTML 与样式（不带指纹，便于本地直接打开）
await cp(join(root, 'index.html'), join(dist, 'index.html'));
await cp(join(root, 'styles.css'), join(dist, 'styles.css'));

const bytes = (await stat(join(dist, 'bundle.js'))).size;
const inputs = Object.keys(result.metafile.inputs);
const srcInputs = inputs.filter((p) => p.startsWith('src/'));
readFile(join(dist, 'bundle.js'), 'utf8').then(() => {});

await writeFile(
  join(dist, 'build-info.json'),
  JSON.stringify(
    {
      builtAt: new Date().toISOString(),
      buildMs: Date.now() - t0,
      bundleBytes: bytes,
      sourceModules: srcInputs.length,
      threeRevision: (await readFile(join(root, 'node_modules/three/package.json'), 'utf8')).match(/"version":\s*"([^"]+)"/)?.[1] ?? 'unknown',
    },
    null,
    2,
  ) + '\n',
);

console.log(`✓ 构建完成：dist/bundle.js ${(bytes / 1024).toFixed(1)} KB（${srcInputs.length} 个源模块，${Date.now() - t0} ms）`);
