#!/usr/bin/env node
/**
 * wishes 归档门禁：校验每个许愿作品目录是否满足「可验证的要求」。
 *
 * 它不是抄袭检测器 —— 它能做的是把「可以客观核对」的那部分抓住：
 *   1. 目录命名必须是 <渠道>__<模型ID>
 *   2. wish.json 必须存在且含必需字段（含 provenance 自述）
 *   3. 新作品的源码不得与已有作品的源码「整文件相同」或「特征串命中」
 *   4. 必须在空目录隔离生成：wish.json 的 provenance.cwd 不得指向本仓库
 *
 * 「是否抄了同行的设计思路」这类主观判断不在本脚本能力范围内，不在这里假装能判。
 *
 * 用法：
 *   node tools/check-archive.mjs            # 校验全部作品
 *   node tools/check-archive.mjs <目录名>    # 只校验某个作品（被校验的作品不参与自身基线）
 *   node tools/check-archive.mjs --baseline  # 只输出当前基线（调试用）
 *
 * 退出码：0 = 全部通过；1 = 有违规。
 */
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

// 参与查重的源码扩展名（图片/文档不比对，否则误报太多）
const SOURCE_EXT = new Set(['.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx', '.vue', '.py', '.go', '.rs', '.java']);
// 不参与查重的目录
const SKIP_DIRS = new Set(['node_modules', 'dist', 'build', '.git', '.next', 'target', 'vendor', 'coverage']);
// 图片类（基线里只记文件名，不做像素比对）
const IMAGE_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg']);

// 目录命名：<渠道>__<模型ID>，渠道与模型都只允许字母数字点下划线连字符
const DIR_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*__[A-Za-z0-9][A-Za-z0-9._-]*$/;

// wish.json 必需字段（路径形式，缺一即违规）
const REQUIRED_FIELDS = [
  'title',
  'kind',
  'channel',
  'model',
  'generatedAt',
  'archivedAt',
  'provenance',
  'provenance.generatedIn',
  'provenance.readExistingWorks',
  'provenance.dependencies',
];

// 平台 / 标准库 / 通用 API 术语：跨项目必然重复，不作为抄袭证据。
// 只有「作品自造的」标识才有判别力。命中此表直接忽略。
const GENERIC_TOKENS = new Set([
  // Node / 构建
  'import.meta.url', 'process.env.NODE_ENV', 'process.env', 'require.resolve',
  'copyFileSync', 'readFileSync', 'writeFileSync', 'existsSync', 'mkdirSync', 'readdirSync',
  'createServer', 'createHash', 'dirname', 'fileURLToPath', 'child_process', 'node:fs',
  'node:path', 'node:crypto', 'node:url', 'node:http', 'application/octet-stream',
  'text/html', 'application/json', 'utf-8', 'no-cache',
  // 前端 / three.js
  'MeshStandardMaterial', 'MeshBasicMaterial', 'MeshPhysicalMaterial', 'ShaderMaterial',
  'BufferGeometry', 'InstancedMesh', 'PointsMaterial', 'SpriteMaterial', 'LineBasicMaterial',
  'WebGLRenderer', 'PerspectiveCamera', 'AnimationMixer', 'addEventListener',
  'requestAnimationFrame', 'cancelAnimationFrame', 'ResizeObserver', 'IntersectionObserver',
  'shadowMap', 'toneMapping', 'devicePixelRatio', 'pointerdown', 'pointerup',
  'blending', 'transparent', 'depthWrite', 'side', 'DoubleSide', 'AdditiveBlending',
  'multiplyScalar', 'computeVertexNormals', 'vertexColors', 'emissiveIntensity',
  'receiveShadow', 'castShadow', 'powerPreference', 'setPixelRatio', 'ambientLight',
  // 通用 Web / 浏览器 / GLSL / Vite
  'localStorage', 'sessionStorage', 'WebGL2', 'getContext', 'navigator.userAgent',
  'AudioContext', 'createOscillator', 'createGain', 'createBiquadFilter',
  'createBuffer', 'createBufferSource', 'getChannelData', 'setTargetAtTime', 'setValueAtTime',
  'exponentialRampToValueAtTime', 'linearRampToValueAtTime', 'webkitAudioContext',
  'preventDefault', 'toLocaleString', 'getElementById', 'querySelector', 'querySelectorAll',
  'getBoundingClientRect', 'maxTouchPoints', 'quadraticCurveTo', 'textBaseline', 'clearInterval',
  'vertexShader', 'fragmentShader', 'modelViewMatrix', 'projectionMatrix',
  'defineConfig', 'chunkSizeWarningLimit', 'THREE.MathUtils.lerp', 'THREE.MathUtils.clamp',
  // 常见技术短语（中文）
  '构建脚本', '静态资源', '构建完成', '初始化', '配置文件', '渲染器', '依赖',
  '世界坐标', '地面投影', '地面阴影', '渐变天空', '灯光系统', '粒子更新', '速度控制',
]);

// Three.js / WebAudio / DOM 常见的对象属性链尾段（如 *.position.set / *.rotation.x / *.gain.setValueAtTime），
// 属于标准 API 调用形态而非作品特有标识，跨作品必然碰撞，不作为抄袭证据。
const GENERIC_CHAIN_RE =
  /(?:\.(?:position|rotation|scale|pos|world)\.(?:set|copy|add|clone|addScaledVector|x|y|z)|\.shadowMap\.(?:enabled|type)|\.shadow\.mapSize\.set|\.shadow\.camera\.(?:near|far|left|right|top|bottom)|\.color\.setHex|\.groundColor\.setHex|\.castShadow|\.receiveShadow|\.visible|\.domElement|\.scene\.(?:add|remove)|\.root\.add|\.group\.add|\.headGroup\.add|\.classList\.(?:add|remove|toggle|contains)|\.keys\.(?:has|add|delete)|\.addEventListener|\.(?:push|splice|length)|\.gain\.(?:value|setValueAtTime|setTargetAtTime|exponentialRampToValueAtTime|linearRampToValueAtTime)|\.frequency\.(?:value|setValueAtTime|setTargetAtTime|exponentialRampToValueAtTime|linearRampToValueAtTime)|\.ctx\.(?:state|resume|currentTime|destination|sampleRate|createOscillator|createGain|createBiquadFilter|createBuffer|createBufferSource))$/;

// 特征串最小长度：太短的字符串（如 "game"）会在所有作品里命中，没有判别力
const MIN_TOKEN_LEN = 8;
// 一个特征串出现在多少个作品里算「通用词汇」，需要排除
const COMMON_TOKEN_THRESHOLD = 2;

// ---------------------------------------------------------------- 工具

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

function walkFiles(dir, base = dir, out = []) {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const e of entries) {
    const full = join(dir, e.name);
    if (e.isDirectory()) {
      if (SKIP_DIRS.has(e.name)) continue;
      walkFiles(full, base, out);
    } else if (e.isFile()) {
      out.push({ abs: full, rel: relative(base, full) });
    }
  }
  return out;
}

function extOf(p) {
  const i = p.lastIndexOf('.');
  return i < 0 ? '' : p.slice(i).toLowerCase();
}

function getPath(obj, dotted) {
  let cur = obj;
  for (const key of dotted.split('.')) {
    if (cur === null || typeof cur !== 'object' || !(key in cur)) return undefined;
    cur = cur[key];
  }
  return cur;
}

/**
 * 从源码文本里提取「有判别力的特征串」，用于跨作品查重。
 * 只取：
 *   - 中文短语（≥4 字）—— 项目里自造的中文标识/文案，跨作品重复几乎必然是复制
 *   - 形如 foo-bar-baz / foo_bar_baz 的长标识符（≥3 段）
 *   - 含数字或大小写混排的长 ASCII 标识符（≥ MIN_TOKEN_LEN）
 * 普通英文单词、常见变量名会被排除，避免误报。
 */
function extractTokens(text) {
  const tokens = new Set();
  // 中文短语
  for (const m of text.matchAll(/[\u4e00-\u9fa5]{4,}/g)) {
    tokens.add(m[0]);
  }
  // 长标识符：字母数字开头，内部允许 - _ .，至少 3 段或足够长
  for (const m of text.matchAll(/[A-Za-z][A-Za-z0-9]*(?:[-_.][A-Za-z0-9]+){2,}/g)) {
    if (m[0].length >= MIN_TOKEN_LEN && !GENERIC_CHAIN_RE.test(m[0])) tokens.add(m[0]);
  }
  // 带数字的驼峰标识符（如 createTextureFactory2、rgbToHsv）
  for (const m of text.matchAll(/\b[a-z][A-Za-z0-9]*[A-Z][A-Za-z0-9]*\b/g)) {
    if (m[0].length >= MIN_TOKEN_LEN + 4) tokens.add(m[0]);
  }
  for (const g of GENERIC_TOKENS) tokens.delete(g);
  return tokens;
}

// ---------------------------------------------------------------- 基线构建

/**
 * 为一个作品目录建指纹。
 * @returns {{ dir, srcHashes: Map<hash, rel[]>, tokens: Set<string>, images: Set<string> }}
 */
function fingerprintWork(dirName) {
  const workRoot = join(REPO_ROOT, dirName);
  const files = walkFiles(workRoot);
  const srcHashes = new Map();
  const tokens = new Set();
  const images = new Set();

  for (const f of files) {
    const ext = extOf(f.rel);
    if (IMAGE_EXT.has(ext)) {
      // 图片只做「同名且同哈希」判定，不做内容比对
      images.add(`${f.rel.split('/').pop()}:${sha256(readFileSync(f.abs))}`);
      continue;
    }
    if (!SOURCE_EXT.has(ext)) continue;
    let text;
    try {
      text = readFileSync(f.abs, 'utf8');
    } catch {
      continue;
    }
    const h = sha256(text);
    if (!srcHashes.has(h)) srcHashes.set(h, []);
    srcHashes.get(h).push(f.rel);
    for (const t of extractTokens(text)) tokens.add(t);
  }
  return { dir: dirName, srcHashes, tokens, images };
}

// 仓库自用的保留目录，永远不是作品
const RESERVED_DIRS = new Set(['tools', 'docs', 'scripts', '.github', '.git']);

/**
 * 列出作品目录。
 * 判定标准：是目录、不是隐藏目录、不是保留目录、且名字含 "__"（渠道__模型 的分隔符）。
 * 只靠「是目录」会把 tools/ 也算成作品 —— 这是第一版踩到的坑。
 */
function listWorkDirs() {
  return readdirSync(REPO_ROOT, { withFileTypes: true })
    .filter(
      (e) =>
        e.isDirectory() &&
        !e.name.startsWith('.') &&
        !RESERVED_DIRS.has(e.name) &&
        e.name.includes('__'),
    )
    .map((e) => e.name)
    .sort();
}

/**
 * 统计一个特征串出现在多少个作品里。出现在多个作品里的视为「通用词汇」，
 * 不作为抄袭证据 —— 否则一旦某个词被两个作品都用过，第三个作品就被永久误伤。
 */
function commonTokens(fingerprints) {
  const counter = new Map();
  for (const fp of fingerprints) {
    for (const t of fp.tokens) counter.set(t, (counter.get(t) || 0) + 1);
  }
  const common = new Set();
  for (const [t, n] of counter) if (n >= COMMON_TOKEN_THRESHOLD) common.add(t);
  return common;
}

// ---------------------------------------------------------------- 校验单个作品

function validateOne(dirName, baseline, common) {
  const errors = [];
  const warnings = [];
  const workRoot = join(REPO_ROOT, dirName);

  // 1. 命名
  if (!DIR_PATTERN.test(dirName)) {
    errors.push(
      `目录名不符合 <渠道>__<模型ID> 格式：${dirName}（示例：magic__deepseek-v4.1-flash）`,
    );
  }

    // 2. wish.json
  const wishPath = join(workRoot, 'wish.json');
  let allowlist = new Set();
  if (!existsSync(wishPath)) {
    errors.push('缺少 wish.json（归档元数据）');
  } else {
    let wish;
    try {
      wish = JSON.parse(readFileSync(wishPath, 'utf8'));
    } catch (e) {
      errors.push(`wish.json 不是合法 JSON：${e.message}`);
      wish = null;
    }
    if (wish) {
      if (Array.isArray(wish.allowlist)) {
        for (const item of wish.allowlist) {
          if (typeof item === 'string' && item.trim()) allowlist.add(item.trim());
          else if (item && typeof item === 'object' && typeof item.token === 'string') {
            allowlist.add(item.token.trim());
          }
        }
      } else if (wish.allowlist && typeof wish.allowlist === 'object') {
        for (const k of Object.keys(wish.allowlist)) {
          if (k.trim()) allowlist.add(k.trim());
        }
      }
      for (const field of REQUIRED_FIELDS) {
        const v = getPath(wish, field);
        if (v === undefined || v === null || v === '') {
          errors.push(`wish.json 缺少必需字段：${field}`);
        }
      }
      // 目录名与 wish.json 的渠道/模型必须一致；
      // 同一 <渠道>__<模型ID> 被多件作品使用时，允许在末尾加 -N（N≥1）序号后缀归档，例如 magic__x__-2
      // 也接受 <渠道>__<模型ID>-2 这种加在模型 ID 后、目录末尾的写法（与目录命名正则兼容）。
      if (wish.channel && wish.model) {
        const expected = `${wish.channel}__${wish.model}`;
        const esc = expected.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const suffixed = new RegExp(`^${esc}-[1-9]\\d*$`);
        if (expected !== dirName && !suffixed.test(dirName)) {
          errors.push(`目录名与 wish.json 不一致：目录 ${dirName}，wish.json 推出 ${expected}（同 <渠道>__<模型ID> 再次归档时可加 -N 后缀）`);
        }
      }
      // 4. 隔离生成：生成时的工作目录不得在本仓库内
      const cwdField = getPath(wish, 'provenance.generatedIn');
      if (typeof cwdField === 'string' && cwdField.trim()) {
        const resolved = resolve(cwdField.trim());
        if (resolved === REPO_ROOT || resolved.startsWith(REPO_ROOT + '/')) {
          errors.push(
            `provenance.generatedIn 指向本仓库（${cwdField}）——作品必须在仓库外空目录生成后归档，不能在仓库内直接开发`,
          );
        }
      }
    }
  }

  // 3. 查重
  const files = walkFiles(workRoot);
  const baselineHashes = new Map();
  const baselineTokens = new Map();
  for (const fp of baseline) {
    for (const [h, rels] of fp.srcHashes) {
      if (!baselineHashes.has(h)) baselineHashes.set(h, { dir: fp.dir, rel: rels[0] });
    }
    for (const t of fp.tokens) {
      if (!baselineTokens.has(t)) baselineTokens.set(t, fp.dir);
    }
  }

  const tokenHits = new Map(); // token -> Set(已有作品)
  for (const f of files) {
    const ext = extOf(f.rel);
    if (!SOURCE_EXT.has(ext)) continue;
    let text;
    try {
      text = readFileSync(f.abs, 'utf8');
    } catch {
      continue;
    }
    const h = sha256(text);
    const same = baselineHashes.get(h);
    if (same) {
      errors.push(`源码与已有作品整文件相同：${f.rel}  ==  ${same.dir}/${same.rel}`);
    }
    for (const t of extractTokens(text)) {
      if (common.has(t) || allowlist.has(t)) continue;
      const owner = baselineTokens.get(t);
      if (owner) {
        if (!tokenHits.has(t)) tokenHits.set(t, new Set());
        tokenHits.get(t).add(`${owner}/${f.rel}`);
      }
    }
  }
  if (tokenHits.size > 0) {
    const shown = [...tokenHits.entries()].slice(0, 8).map(([t, where]) => `"${t}" ← ${[...where][0]}`);
    errors.push(
      `代码中出现已有作品的特有标识（${tokenHits.size} 处，可能是复制或参照）：\n      ` +
        shown.join('\n      ') +
        (tokenHits.size > 8 ? `\n      …另有 ${tokenHits.size - 8} 处` : ''),
    );
  }

  // 提醒类：图片同名同哈希
  const baselineImages = new Set();
  for (const fp of baseline) for (const i of fp.images) baselineImages.add(i);
  for (const f of files) {
    const ext = extOf(f.rel);
    if (!IMAGE_EXT.has(ext)) continue;
    const key = `${f.rel.split('/').pop()}:${sha256(readFileSync(f.abs))}`;
    if (baselineImages.has(key)) {
      errors.push(`图片与已有作品完全相同：${f.rel}`);
    }
  }

  return { errors, warnings };
}

// ---------------------------------------------------------------- 主流程

function main() {
  const args = process.argv.slice(2);
  // 所有非保留目录（用于发现「命名不合规因而未被识别为作品」的目录）
  const allDirs = readdirSync(REPO_ROOT, { withFileTypes: true })
    .filter((e) => e.isDirectory() && !e.name.startsWith('.') && !RESERVED_DIRS.has(e.name))
    .map((e) => e.name)
    .sort();
  const works = listWorkDirs();

  if (args.includes('--baseline')) {
    const fps = works.map(fingerprintWork);
    const common = commonTokens(fps);
    const summary = fps.map((fp) => ({
      dir: fp.dir,
      sourceFiles: [...fp.srcHashes.values()].reduce((a, r) => a + r.length, 0),
      uniqueTokens: [...fp.tokens].filter((t) => !common.has(t)).length,
      images: fp.images.size,
    }));
    console.log(JSON.stringify({ works: summary, commonTokens: common.size }, null, 2));
    return 0;
  }

  const only = args.find((a) => !a.startsWith('--'));
  if (only && !works.includes(only)) {
    console.error(`✗ 找不到作品目录：${only}`);
    return 1;
  }

  const targets = only ? [only] : works;

  // 每个作品对「其它所有作品」建基线：自己永远不参与自己的基线。
  // （第一版把全局基线当成每个作品的基线，导致作品被判为抄自己。）
  const allPrints = new Map(works.map((w) => [w, fingerprintWork(w)]));
  /**
   * 「通用词汇」（如 import.meta.url、node:fs 这类跨项目必然重复的标识）只应在
   * **基线作品之间**统计：如果一个词在两个以上已有作品里出现，说明它是通用写法，
   * 不能作为抄袭证据。
   *
   * 关键：**被校验作品本身绝不能参与统计**。第一版把样本自己也算了进去，
   * 于是样本里抄来的 token 瞬间变成「2 个作品都有」→ 被当成通用词自我豁免，
   * 改皮抄袭因此完全漏检。
   */
  let failed = 0;
  const report = [];
  for (const dirName of targets) {
    const baseline = works.filter((w) => w !== dirName).map((w) => allPrints.get(w));
    const common = commonTokens(baseline);
    const { errors, warnings } = validateOne(dirName, baseline, common);
    report.push({ dir: dirName, errors, warnings });
    if (errors.length > 0) failed++;
  }

  for (const r of report) {
    if (r.errors.length === 0 && r.warnings.length === 0) {
      console.log(`✓ ${r.dir}`);
      continue;
    }
    if (r.errors.length > 0) {
      console.log(`✗ ${r.dir}`);
      for (const e of r.errors) console.log(`    ✗ ${e}`);
    } else {
      console.log(`✓ ${r.dir}`);
    }
    for (const w of r.warnings) console.log(`    ⚠ ${w}`);
  }

  // 命名不合规、因而没被当成作品的目录
  const suspicious = allDirs.filter((d) => !works.includes(d));
  for (const d of suspicious) {
    console.log(`? ${d}`);
    console.log(`    ⚠ 目录名不含 "__"，不像 <渠道>__<模型ID> 格式，已跳过校验；确认后请改名`);
  }

  console.log('');
  if (failed > 0) {
    console.log(`门禁未通过：${failed}/${targets.length} 个作品有违规。`);
    console.log('若确认是误报（例如通用专有名词），请把该标识加入 wish.json 的 allowlist 并说明理由。');
    return 1;
  }
  console.log(`门禁通过：${targets.length} 个作品全部合规。`);
  return 0;
}

process.exit(main());
