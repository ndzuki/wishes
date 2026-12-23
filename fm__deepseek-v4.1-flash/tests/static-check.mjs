#!/usr/bin/env node
/**
 * 静态自检：无需浏览器，核对数据、模块与离线约束。
 * 用法：node tests/static-check.mjs
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ERAS, HOLD_SECONDS, BRAND } from '../src/data.js';
import { SCENE_COUNT, sceneLayout } from '../src/scenes.js';
import { drawPelican } from '../src/pelican.js';
import { SOUNDSCAPE_SCALES } from '../src/audio.js';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const results = [];

function check(name, condition, detail = '') {
  results.push({ name, ok: Boolean(condition), detail });
  console.log(`${condition ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
}

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (['node_modules', 'dist', '.git', 'screenshots'].includes(name)) continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.(html|css|js|mjs|json)$/.test(name)) out.push(full);
  }
  return out;
}

const requiredFiles = [
  'index.html',
  'styles.css',
  'server.mjs',
  'README.md',
  'README.zh.md',
  'wish.json',
  'src/main.js',
  'src/data.js',
  'src/artkit.js',
  'src/scenes.js',
  'src/pelican.js',
  'src/audio.js',
  'tests/static-check.mjs',
  'tests/browser-smoke.mjs',
];
for (const file of requiredFiles) {
  check(`file exists: ${file}`, existsSync(join(ROOT, file)));
}

check('seven eras defined', ERAS.length === 7, `count=${ERAS.length}`);
check('scene painters match era count', SCENE_COUNT === ERAS.length, `painters=${SCENE_COUNT}`);
check('sound scales match era count', SOUNDSCAPE_SCALES === ERAS.length, `scales=${SOUNDSCAPE_SCALES}`);
check('pelican painter exported', typeof drawPelican === 'function');
check('hold timer is sane', HOLD_SECONDS >= 8 && HOLD_SECONDS <= 20, `seconds=${HOLD_SECONDS}`);
check('brand footer present', typeof BRAND.footer === 'string' && BRAND.footer.length > 4);

const ids = new Set();
const requiredEraFields = ['id', 'numeral', 'count', 'date', 'period', 'en', 'title', 'body', 'tags', 'accent', 'accentRgb', 'scarf', 'canvasLabel'];
let erasOk = true;
for (const era of ERAS) {
  for (const field of requiredEraFields) {
    const value = era[field];
    if (field === 'tags') {
      if (!Array.isArray(value) || value.length < 3 || value.some((v) => typeof v !== 'string' || !v.trim())) erasOk = false;
    } else if (typeof value !== 'string' || value.trim().length === 0) {
      erasOk = false;
    }
  }
  if (ids.has(era.id)) erasOk = false;
  ids.add(era.id);
  if (!/^#[0-9a-f]{6}$/i.test(era.accent) || !/^#[0-9a-f]{6}$/i.test(era.scarf)) erasOk = false;
  if (!/^\d{1,3}, \d{1,3}, \d{1,3}$/.test(era.accentRgb)) erasOk = false;
  if (!/[0-9]/.test(era.date) || era.en.length < 6) erasOk = false;
  if (era.body.length < 40 || era.body.length > 110) erasOk = false;
  if (!era.canvasLabel.includes('鹈鹕')) erasOk = false;
}
check('era fields, unique ids, hex colors and copy lengths', erasOk, `ids=${[...ids].join(',')}`);
check('ids follow chronological arc', ERAS.map((e) => e.id).join('|') === 'dawn|bronze|unified|tang|songyuan|voyage|today');

// 年代先后：各段起止年份递增
const years = ERAS.map((e) => {
  const m = e.date.match(/公元前(\d+)|(\d{3,4})/);
  return m ? (m[1] ? -Number(m[1]) : Number(m[2])) : NaN;
});
check('era dates read as numbers', years.every(Number.isFinite));
check('dates progress chronologically', years.every((y, i) => i === 0 || y > years[i - 1]), years.join(' → '));

// 布局逻辑
const mobile = sceneLayout(390, 844, undefined);
const desktop = sceneLayout(1440, 900, undefined);
check('mobile layout is compact and sane', mobile.mobile && mobile.pelicanX > 0 && mobile.pelicanX < 390 && mobile.baseline < 844 && mobile.scale > 0.4, JSON.stringify(mobile));
check('desktop layout is wide and sane', !desktop.mobile && desktop.horizon < desktop.ground && desktop.ground < desktop.baseline && desktop.scale > 0.6, JSON.stringify(desktop));
const shortLayouts = [[844, 390], [740, 360], [667, 375], [640, 360], [568, 320]].map(([w, h]) => ({ w, h, ...sceneLayout(w, h) }));
check(
  'short landscape uses compact desktop layout without clipping the pelican',
  shortLayouts.every((l) => !l.mobile && l.shortLandscape && l.scale <= 0.82 && l.baseline - 270 * l.scale >= 0),
  shortLayouts.map((l) => `${l.w}x${l.h}:${l.scale.toFixed(2)}`).join(' '),
);
check('tablet portrait is treated as mobile', sceneLayout(768, 1024, undefined).mobile);

// 离线约束：不得加载远程脚本/样式/字体
const files = walk(ROOT);
let remoteRefs = [];
for (const file of files) {
  const rel = relative(ROOT, file);
  if (rel === 'tests/static-check.mjs' || rel === 'wish.json' || rel.startsWith('tests/') || rel === 'server.mjs') continue;
  const text = readFileSync(file, 'utf8');
  const lines = text.split('\n');
  lines.forEach((line, index) => {
    const clean = line
      .replace(/http:\/\/www\.w3\.org\/2000\/svg/g, '')
      .replace(/http:\/\/localhost/g, '')
      .replace(/http:\/\/127\.0\.0\.1/g, '');
    if (/https?:\/\//.test(clean)) remoteRefs.push(`${rel}:${index + 1}`);
    if (/@import\s+url\(\s*['"]?https?:/.test(line)) remoteRefs.push(`${rel}:${index + 1}`);
  });
}
check('no runtime remote URLs or CDN imports', remoteRefs.length === 0, remoteRefs.slice(0, 5).join(', '));

const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
const style = readFileSync(join(ROOT, 'styles.css'), 'utf8');
const mainSource = readFileSync(join(ROOT, 'src/main.js'), 'utf8');
for (const id of ['stage', 'intro', 'eraTitle', 'eraBody', 'eraTags', 'stops', 'playBtn', 'soundBtn', 'exportBtn', 'fullBtn', 'trackFill', 'trackWheel', 'hint', 'toast', 'live']) {
  check(`index.html has #${id}`, html.includes(`id="${id}"`));
}
check('index.html local module entry', html.includes('src="./src/main.js"') && !/https?:\/\/(?!www\.w3\.org)/.test(html));
check('ARIA labels survive icon-only mobile buttons', ['aria-label="声景"', 'aria-label="下载当前画面明信片"', 'aria-label="全屏"'].every((s) => html.includes(s)));
check('styles define mobile breakpoint', style.includes('max-width: 820px') && style.includes('max-aspect-ratio: 9 / 10'));
check('styles respect reduced motion', style.includes('prefers-reduced-motion: reduce'));
check('main handles reduced motion', mainSource.includes('prefers-reduced-motion: reduce') && mainSource.includes('reducedMotion'));
check('main has keyboard shortcuts', ['ArrowRight', 'ArrowLeft', 'Home', 'End', "' '", "'m'", "'e'", "'f'"].every((k) => mainSource.includes(k)));

const packageJson = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
check('no runtime npm dependencies', !packageJson.dependencies || Object.keys(packageJson.dependencies).length === 0);
check('server is dependency-free', !readFileSync(join(ROOT, 'server.mjs'), 'utf8').includes("from 'express'"));

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} static checks passed.`);
if (failed.length) {
  console.error('Failed:', failed.map((f) => f.name).join('; '));
  process.exit(1);
}
