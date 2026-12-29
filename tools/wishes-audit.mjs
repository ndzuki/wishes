#!/usr/bin/env node
/**
 * wishes 会话审计：从 DSH 或 Claude Code 会话日志中检查是否读取过其它作品。
 *
 * 审计只读会话日志和本作品工作区；不会读取其它作品的源码/截图/wish.json。
 * 退出码：0 = 无违规；2 = 检测到旧作/其它会话读取；1 = 用法或日志错误。
 *
 * 用法：
 *   node tools/wishes-audit.mjs --session <session-id> --work <workspace> [--target <archive-name>] [--write] [--json]
 *   node tools/wishes-audit.mjs --log <session.v4.jsonl[.zstd]> --work <workspace> --target <archive-name> [--write]
 *
 * --write 会把审计结果写入工作区 wish.json 的 provenance.audit；发现违规时同时把
 * provenance.readExistingWorks 置为 true。归档脚本在复制前调用它，发现违规即阻断。
 */
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { dirname, join, resolve, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import os from 'node:os';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const RESERVED_DIRS = new Set(['tools', 'docs', 'scripts', '.github', '.git']);
const args = process.argv.slice(2);

function die(message) {
  console.error(`✗ ${message}`);
  process.exit(1);
}

function usage() {
  console.log(`用法：
  node tools/wishes-audit.mjs --session <id> --work <workspace> [--target <name>] [--write] [--json]
  node tools/wishes-audit.mjs --log <session.jsonl[.zstd]> --work <workspace> --target <name> [--write]`);
}

function parseArgs(argv) {
  const out = { log: '', session: '', work: '', target: '', write: false, json: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--write') out.write = true;
    else if (a === '--json') out.json = true;
    else if (a === '--help' || a === '-h') { usage(); process.exit(0); }
    else if (a === '--log' || a === '--session' || a === '--work' || a === '--target') {
      const v = argv[i + 1];
      if (!v) die(`${a} 需要参数`);
      out[a.slice(2)] = v;
      i += 1;
    } else if (a.startsWith('--log=') || a.startsWith('--session=') || a.startsWith('--work=') || a.startsWith('--target=')) {
      const [k, ...rest] = a.slice(2).split('=');
      out[k] = rest.join('=');
    } else {
      die(`未知参数：${a}`);
    }
  }
  return out;
}

function findSessionLog(sessionId) {
  const root = join(os.homedir(), '.dsh', 'sessions');
  if (!existsSync(root)) return '';
  for (const dirent of readdirSync(root, { withFileTypes: true })) {
    if (!dirent.isDirectory()) continue;
    for (const dirnameCandidate of [`session-${sessionId}`, sessionId]) {
      const p = join(root, dirent.name, dirnameCandidate, 'session.v4.jsonl.zstd');
      if (existsSync(p)) return p;
    }
  }
  return '';
}

function readLog(path) {
  if (path.endsWith('.zstd')) {
    try {
      return execFileSync('zstd', ['-dc', path], { maxBuffer: 256 * 1024 * 1024, encoding: 'utf8' });
    } catch (e) {
      die(`无法解压会话日志 ${path}：${e.message}`);
    }
  }
  return readFileSync(path, 'utf8');
}

function sha256(value) {
  return createHash('sha256').update(value).digest('hex');
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function listOldWorks(ownTarget) {
  return readdirSync(REPO_ROOT, { withFileTypes: true })
    .filter((e) => e.isDirectory() && !e.name.startsWith('.') && !RESERVED_DIRS.has(e.name) && e.name.includes('__') && e.name !== ownTarget)
    .map((e) => e.name)
    .sort();
}

function deriveTarget(workDir) {
  const name = basename(resolve(workDir || process.cwd()));
  return name.replace(/__\d{8}-\d{6}$/, '');
}

/**
 * 只把旧作目录名当作路径匹配；要求后面是 /、空白或结束，避免把 README
 * 索引行里的 `[old__x`]` 文本误判成读取。
 */
function findOldWorkInText(text, oldWorks) {
  for (const old of oldWorks) {
    // 允许 :、=、引号、路径分隔符作前界；后界允许 /、空白、引号或结束。
    // 这样能覆盖 git show HEAD:<old>/...、workdir=<old>、带引号的旧作路径。
    const re = new RegExp('(?:^|[\\s\'"`:=/])' + escapeRegExp(old) + '(?=[/\\s\'"]|$)');
    if (re.test(text)) return old;
  }
  return '';
}

function findOldWorkInPath(path, oldWorks) {
  for (const old of oldWorks) {
    const re = new RegExp(`(?:^|/)${escapeRegExp(old)}(?:/|$)`);
    if (re.test(path)) return old;
  }
  return '';
}

function kindForPath(path, oldWork) {
  const raw = String(path || '');
  const idx = oldWork ? raw.indexOf(oldWork) : -1;
  const rel = idx >= 0 ? raw.slice(idx + oldWork.length) : raw;
  const lower = rel.toLowerCase();
  if (lower.includes('wish.json')) return 'old-wish-json';
  if (lower.includes('/screenshots/') || /\.(png|jpe?g|webp|gif)$/i.test(lower)) return 'old-screenshots';
  if (lower.includes('readme')) return 'old-readme';
  if (lower.includes('/src/') || lower.includes('/js/') || /\.(js|mjs|cjs|ts|tsx|jsx|vue|py|go|rs|java)$/i.test(lower)) return 'old-source';
  return 'old-work-path';
}

function shellSegments(text) {
  return String(text).split(/\n|;|&&|\|\||\|/).map((s) => s.trim()).filter(Boolean);
}

function segmentReadsContent(segment) {
  return /\b(?:cat|sed|head|tail|less|grep|rg)\b/.test(segment) ||
    /\bgit\s+(?:diff|show)\b(?!\s+--stat)/.test(segment) ||
    /\bgit\s+log\b[^;|&]*\s(?:-p|--patch)\b/.test(segment);
}

function segmentMetadataOnly(segment) {
  return /\b(?:ls|find|stat|du|tree)\b/.test(segment) ||
    /\bgit\s+(?:ls-files|status|log)\b/.test(segment) ||
    /\bgit\s+(?:diff|show)\s+--stat\b/.test(segment);
}

function segmentIsRootReadme(segment, cwdPath, ownWorkDir) {
  if (!/\bREADME\.md\b/i.test(segment)) return false;
  if (segment.includes('<OWN_WORK>') || (ownWorkDir && segment.includes(ownWorkDir))) return false;
  if (segment.includes(join(REPO_ROOT, 'README.md'))) return true;
  if (/\bgit\s+(?:show\s+HEAD:README\.md|diff\s+--\s+README\.md)\b/i.test(segment)) return true;
  if (cwdPath) {
    const cwd = resolve(REPO_ROOT, cwdPath);
    if (cwd !== REPO_ROOT) return false;
  }
  return true;
}

function kindForCommand(text, oldWork) {
  const lower = text.toLowerCase();
  if (lower.includes('wish.json')) return 'old-wish-json';
  if (lower.includes('screenshots/')) return 'old-screenshots';
  if (lower.includes('readme')) return 'old-readme';
  if (lower.includes('src/') || lower.includes('js/') || lower.includes('app.js') || lower.includes('scenes.js') || lower.includes('data.js')) return 'old-source';
  return 'old-work-path';
}

const CLAUDE_TOOL_NAMES = new Map([
  ['Bash', 'bash'],
  ['Read', 'read'],
  ['Write', 'write'],
  ['Edit', 'edit'],
  ['MultiEdit', 'edit'],
  ['Glob', 'glob'],
  ['Grep', 'grep'],
]);

/** 把 Claude Code 的 tool_use/tool_result 记录归一化为本脚本使用的 DSH 事件形状。 */
function normalizeClaudeEvents(rawEvents) {
  const events = [];
  let seq = 0;
  let sessionId = '';
  for (const e of rawEvents) {
    if (!sessionId && typeof e.sessionId === 'string') sessionId = e.sessionId;
    const content = e.message && Array.isArray(e.message.content) ? e.message.content : null;
    if (!content) continue;
    for (const block of content) {
      if (!block || typeof block !== 'object') continue;
      if (block.type === 'tool_use') {
        const originalName = String(block.name || '');
        const name = CLAUDE_TOOL_NAMES.get(originalName) || originalName;
        const input = block.input && typeof block.input === 'object' ? block.input : {};
        // Bash 的 command 保持原始文本，便于按 shell 片段扫描。
        const args = name === 'bash' && typeof input.command === 'string'
          ? input.command
          : JSON.stringify({ ...input, cwd: input.cwd || e.cwd || '' });
        events.push({ type: 'tool/call', seq: seq++, data: { callId: block.id, name, arguments: args } });
      } else if (block.type === 'tool_result') {
        const resultText = typeof block.content === 'string'
          ? block.content
          : Array.isArray(block.content)
            ? block.content.map((b) => (b && typeof b === 'object' && b.type === 'text' ? b.text || '' : '')).join('\n')
            : '';
        events.push({ type: 'tool/result', seq: seq++, data: { message: { content: [{ type: 'text', text: resultText }] } } });
      }
    }
  }
  return { events, sessionId };
}

function main() {
  const opts = parseArgs(args);
  const workDir = resolve(opts.work || process.cwd());
  const target = opts.target || deriveTarget(workDir);
  if (!existsSync(workDir)) die(`工作区不存在：${workDir}`);

  let logPath = opts.log ? resolve(opts.log) : '';
  if (!logPath && opts.session) logPath = findSessionLog(opts.session);
  if (!logPath) die('找不到会话日志；请用 --log 指定，或设置 DSH_SESSION_ID 并确认会话日志存在');
  if (!existsSync(logPath)) die(`会话日志不存在：${logPath}`);

  const rawLog = readFileSync(logPath);
  const text = readLog(logPath);
  const rawEvents = text.split('\n').filter((line) => line.trim()).map((line, i) => {
    try { return JSON.parse(line); } catch (e) { die(`会话日志第 ${i + 1} 行不是合法 JSON：${e.message}`); }
  });
  const isClaudeCode = !rawEvents.some((e) => e.type === 'session' || e.type === 'tool/call') &&
    rawEvents.some((e) => (e.type === 'assistant' || e.type === 'user') && typeof e.sessionId === 'string');
  const claude = isClaudeCode ? normalizeClaudeEvents(rawEvents) : null;
  const events = claude ? claude.events : rawEvents;
  const header = claude ? { id: claude.sessionId } : (rawEvents.find((e) => e.type === 'session') || {});
  const sessionId = String(header.id || opts.session || '').replace(/^session-/, '');
  if (opts.session && sessionId !== String(opts.session).replace(/^session-/, '')) {
    die(`日志会话 ID 不匹配：日志=${sessionId}，指定=${opts.session}`);
  }
  if (!text.includes(basename(workDir))) die('日志里没有出现本工作区名，可能指定了别的会话');
  const oldWorks = listOldWorks(target);
  const roots = [REPO_ROOT];
  if (REPO_ROOT.startsWith(os.homedir() + '/')) {
    const rel = REPO_ROOT.slice(os.homedir().length);
    roots.push('~' + rel, '$HOME' + rel, '${HOME}' + rel);
  }
  const repoRe = new RegExp(`(?:${roots.map(escapeRegExp).join('|')})(?![\\w.-])(?!/tools(?![\\w.-]))`);
  const ownWorkDir = workDir;
  const ownTarget = target;

  const violations = [];
  const seenViolations = new Set();
  const addViolation = (kind, seq, tool, detail) => {
    const key = `${seq}:${kind}`;
    if (seenViolations.has(key)) return;
    seenViolations.add(key);
    violations.push({ kind, seq, tool, detail: String(detail || '').replace(/\s+/g, ' ').slice(0, 360) });
  };
  const exposure = {
    rootReadmeIndex: false,
    oldWorkMetadata: false,
    gateTokenNames: false,
    gateExplain: false,
    localPreviewPorts: [],
  };

  const scrub = (value) => String(value || '').split(ownWorkDir).join('<OWN_WORK>');
  const toolCalls = new Map();
  for (const e of events) {
    if (e.type !== 'tool/call') continue;
    const d = e.data || {};
    toolCalls.set(d.callId, { seq: e.seq, name: d.name, raw: String(d.arguments || '') });
  }

  const scanCall = (call) => {
    const { seq, name, raw } = call;
    const textValue = scrub(raw);
    let parsed = null;
    try { parsed = JSON.parse(raw); } catch { /* bash 等参数可能不是 JSON 对象 */ }
    const filePath = parsed && typeof parsed === 'object' && typeof parsed.file_path === 'string' ? parsed.file_path : '';
    const toolPath = parsed && typeof parsed === 'object' && typeof parsed.path === 'string' ? parsed.path : '';
    const readPath = filePath || toolPath;
    const cwdPath = parsed && typeof parsed === 'object' ? String(parsed.workdir || parsed.cwd || '') : '';
    if (cwdPath) {
      const oldCwd = findOldWorkInPath(cwdPath, oldWorks);
      if (oldCwd) addViolation('old-workdir', seq, name, `工作目录指向旧作：${oldCwd}`);
    }

    // write/edit 只检查目标路径，不扫描正文里的旧作目录名（更新根 README 索引是允许的）。
    const isWrite = name === 'write' || name === 'edit';
    const probe = isWrite ? readPath : `${textValue} ${cwdPath}`;
    const inRepo = isWrite && readPath && resolve(workDir, readPath).startsWith(REPO_ROOT + '/');
    if (inRepo || repoRe.test(probe)) addViolation('repo-access', seq, name, '访问了归档仓库');

    if (name === 'write' || name === 'edit') {
      const old = findOldWorkInPath(readPath, oldWorks);
      if (old) addViolation(kindForPath(readPath, old), seq, name, `写入旧作路径：${old}`);
      return;
    }

    if (name === 'read' || name === 'read_image') {
      const old = findOldWorkInPath(readPath, oldWorks);
      if (old) addViolation(kindForPath(readPath, old), seq, name, `读取旧作：${old}`);
      else if (name === 'read' && resolve(REPO_ROOT, readPath) === join(REPO_ROOT, 'README.md')) exposure.rootReadmeIndex = true;
      return;
    }

    if (name === 'glob' || name === 'grep') {
      const old = findOldWorkInPath(readPath, oldWorks);
      if (old) addViolation(kindForPath(readPath, old), seq, name, `在旧作目录检索：${old}`);
      return;
    }

    // bash / 其它命令：按 shell 片段判断，避免 git show HEAD:README.md 把整条命令的旧作检测关掉。
    // 根 README 更新脚本的字符串常量会带旧作目录名；只有非读取片段才忽略。
    const rootReadmeUpdate = /\bREADME\.md\b/i.test(textValue) &&
      /(?:README\.our\.md|README\.head\.md|git\s+update-index)/i.test(textValue);

    for (const segment of shellSegments(textValue)) {
      const old = findOldWorkInText(segment, oldWorks);
      const oldPathLike = old && new RegExp(`${escapeRegExp(old)}/`).test(segment);
      const rootReadme = segmentIsRootReadme(segment, cwdPath, ownWorkDir) && !oldPathLike;
      if (rootReadme) exposure.rootReadmeIndex = true;
      if (!old) continue;
      if (rootReadme && /\b(?:grep|rg)\b/.test(segment) && !oldPathLike) {
        // 根 README 索引维护时 grep 旧作名是模式匹配，不是读取旧作。
        continue;
      }
      if (segmentReadsContent(segment)) {
        addViolation(kindForCommand(segment, old), seq, name, `命令涉及旧作路径：${old}`);
      } else if (segmentMetadataOnly(segment)) {
        exposure.oldWorkMetadata = true;
      } else if (rootReadmeUpdate) {
        // 根 README 索引行里的旧作目录名，不是读取旧作。
      } else {
        addViolation(kindForCommand(segment, old), seq, name, `命令涉及旧作路径：${old}`);
      }
    }

    if (/check-archive\.mjs/.test(textValue) && /--explain/.test(textValue)) exposure.gateExplain = true;

    for (const m of textValue.matchAll(/(?:https?:\/\/)?(?:127\.0\.0\.1|localhost):(\d+)/g)) {
      if (!exposure.localPreviewPorts.includes(m[1])) exposure.localPreviewPorts.push(m[1]);
    }

    if (/(?:\.dsh\/sessions|\/sessions\/|session\.v4\.jsonl)/.test(textValue)) {
      const otherSessions = [...textValue.matchAll(/session-([0-9a-f]{8}-[0-9a-f-]{27,})/g)]
        .map((m) => m[1])
        .filter((id) => id !== sessionId);
      for (const id of [...new Set(otherSessions)]) addViolation('other-session-log', seq, name, `涉及其它会话：${id}`);
    }
  };

  for (const call of toolCalls.values()) scanCall(call);

  // 门禁结果可能泄露旧作 token 名；记录为 exposure，不当作文件读取违规。
  for (const e of events) {
    if (e.type !== 'tool/result') continue;
    const d = e.data || {};
    const msg = d.message || {};
    const textValue = (msg.content || []).filter((b) => b && b.type === 'text').map((b) => b.text || '').join('\n');
    if (textValue.includes('已有作品的特有标识') && textValue.includes('←')) exposure.gateTokenNames = true;
  }

  const readExistingWorks = violations.some((v) =>
    ['old-wish-json', 'old-screenshots', 'old-source', 'old-readme', 'old-work-path', 'other-session-log', 'repo-access', 'old-workdir'].includes(v.kind),
  );

  const audit = {
    schemaVersion: 1,
    auditedAt: new Date().toISOString(),
    sessionId: sessionId || '(unknown)',
    log: { path: logPath, sha256: sha256(rawLog) },
    work: { dir: ownWorkDir, target: ownTarget },
    readExistingWorks,
    exposure,
    violations,
  };

  let wrote = false;
  if (opts.write) {
    const wishPath = join(ownWorkDir, 'wish.json');
    if (existsSync(wishPath)) {
      let wish;
      try { wish = JSON.parse(readFileSync(wishPath, 'utf8')); }
      catch (e) { die(`wish.json 不是合法 JSON：${e.message}`); }
      wish.provenance = wish.provenance || {};
      wish.provenance.audit = audit;
      wish.provenance.exposure = exposure;
      if (readExistingWorks) wish.provenance.readExistingWorks = true;
      writeFileSync(wishPath, `${JSON.stringify(wish, null, 2)}\n`);
      wrote = true;
    }
  }

  if (opts.json) {
    console.log(JSON.stringify(audit, null, 2));
  } else {
    console.log(`wishes-audit: session=${audit.sessionId} work=${ownWorkDir}`);
    console.log(`  readExistingWorks=${readExistingWorks} violations=${violations.length}`);
    console.log(`  exposure: rootReadmeIndex=${exposure.rootReadmeIndex} oldWorkMetadata=${exposure.oldWorkMetadata} gateTokenNames=${exposure.gateTokenNames} gateExplain=${exposure.gateExplain} localPreviewPorts=${exposure.localPreviewPorts.join(',') || '-'}`);
    for (const v of violations) console.log(`  ✗ seq=${v.seq} ${v.kind} (${v.tool}) ${v.detail}`);
    if (opts.write) console.log(`  audit record: ${wrote ? join(ownWorkDir, 'wish.json') : 'skipped (no wish.json)'}`);
  }

  process.exit(violations.length > 0 ? 2 : 0);
}

main();
