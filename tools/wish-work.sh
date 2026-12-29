#!/usr/bin/env bash
# wishes 许愿作品工作区生命周期管理
#
# 解决的问题：隔离生成需要仓库外的空目录，但空目录用完不清理会让磁盘无限增长。
# 本脚本把「开工 → 开发 → 归档 → 收尾清理」做成闭环，并用安全哨兵防止误删作品。
#
# 用法：
#   ./tools/wish-work.sh new <渠道> <模型ID>     开一个新工作区（打印路径）
#   ./tools/wish-work.sh list                    列出所有工作区及其状态
#   ./tools/wish-work.sh archive <工作区名> <归档目录名> [--audit-log <path>]
#                                                先审计会话，再复制、校验、记录
#                                                必须用 --audit-log 或 WISH_AUDIT_LOG 指定生成会话日志
#   ./tools/wish-work.sh close <工作区名>        收尾：确认已归档后删除工作区
#   ./tools/wish-work.sh gc [--apply]            清理所有「已归档且超期」的工作区
#   ./tools/wish-work.sh status <工作区名>       查看某个工作区的状态
#
# 安全设计（为什么不会误删作品）：
#   1. close / gc 只删带本脚本 .wish-work 标记的目录，别的目录一律不碰
#   2. 删除前必须存在 .archived 记录，且记录里的目标目录真实存在、非空
#   3. 删除前重新比对工作区源码与归档副本的 sha256，任一处不一致就拒绝删除
#   4. 默认不删；gc 不带 --apply 只做演练
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# 工作根放在 home 的缓存目录：不在 /tmp（重启不会丢），也不在仓库内（保证隔离）
WORK_ROOT="${WISH_WORK_ROOT:-$HOME/.cache/wishes/work}"
# 归档后保留多久再回收，默认 7 天，留出人工复核时间
GRACE_DAYS="${WISH_GRACE_DAYS:-7}"
MARKER=".wish-work"
ARCHIVED_MARK=".archived"

die() { echo "✗ $*" >&2; exit 1; }
info() { echo "  $*"; }

# 校验工作区名：只允许字母数字点下划线连字符，且不能含 / 或 ..
validate_name() {
  local n="$1"
  [[ -n "$n" ]] || die "工作区名不能为空"
  [[ "$n" =~ ^[A-Za-z0-9][A-Za-z0-9._-]*$ ]] || die "工作区名非法：$n"
  [[ "$n" == *".."* ]] && die "工作区名不能包含 .."
  return 0
}

work_dir() {
  validate_name "$1"
  echo "$WORK_ROOT/$1"
}

require_workdir() {
  local d
  d="$(work_dir "$1")"
  [[ -d "$d" ]] || die "工作区不存在：$1"
  [[ -f "$d/$MARKER" ]] || die "拒绝操作：$1 没有 $MARKER 标记，不是本脚本创建的工作区"
  echo "$d"
}

# 脚本自己在工作区里放的文件：不参与归档复制，也不参与一致性比对。
# （踩坑记录：早期版本把它们算进比对，归档后永远「不一致」，gc 永远回收不掉。）
TOOL_ARTIFACTS=("$MARKER" "$ARCHIVED_MARK" "README.WORKSPACE.md" "CLAUDE.md" "AGENTS.md" "GEMINI.md")

# 计算一个目录里参与归档的文件的 sha256 清单（不含本地产物与工具产物）
hash_tree() {
  local dir="$1"
  local -a excludes=()
  for a in "${TOOL_ARTIFACTS[@]}"; do excludes+=(-not -name "$a"); done
  (
    cd "$dir"
    find . -type f \
      -not -path '*/node_modules/*' \
      -not -path '*/dist/*' \
      -not -path '*/.git/*' \
      -not -path './.claude/*' \
      "${excludes[@]}" \
      -print0 \
    | LC_ALL=C sort -z \
    | xargs -0 -r sha256sum
  ) 2>/dev/null | sort
}

# ---------------------------------------------------------------- new

cmd_new() {
  local channel="${1:-}" model="${2:-}"
  [[ -n "$channel" && -n "$model" ]] || die "用法：wish-work.sh new <渠道> <模型ID>"
  validate_name "$channel"
  validate_name "$model"

  local slug="${channel}__${model}"
  local stamp
  stamp="$(date +%Y%m%d-%H%M%S)"
  local dir="$WORK_ROOT/${slug}__${stamp}"
  local baseline_ref=""
  if git -C "$REPO_ROOT" rev-parse --verify HEAD >/dev/null 2>&1; then
    baseline_ref="$(git -C "$REPO_ROOT" rev-parse HEAD)"
  fi

  mkdir -p "$WORK_ROOT"
  [[ -e "$dir" ]] && die "工作区已存在：$dir"
  mkdir -p "$dir"

  cat > "$dir/$MARKER" <<EOF
channel=${channel}
model=${model}
slug=${slug}
created_at=${stamp}
baseline_ref=${baseline_ref}
created_by=wish-work.sh
EOF

  cat > "$dir/README.WORKSPACE.md" <<'EOF'
# 许愿工作区：生成者须知

这个目录是你唯一的工作区。目标：从零做出一个你自己的作品。

## 规则

- 只在本目录内读写。不访问 wishes 仓库、其它工作区、任何会话日志。
- 如果看到了别人的作品：停下，告诉用户。不要继续，换目录也没用，需要新会话。
- 不主动归档。用户回复“归档”后，只运行 `wish-archive`，原样转述结果；失败就停下，不为过门禁改代码，不进入仓库。
- 不要在 `wish.json` 里写 `allowlist`。

## 交付清单

- 源码，已自测可运行
- `wish.json`，至少包含：

      {
        "title": "",
        "kind": "",
        "channel": "",
        "model": "",
        "generatedAt": "",
        "provenance": {
          "generatedIn": "本目录的绝对路径",
          "readExistingWorks": false,
          "dependencies": []
        }
      }

  如实填写 `readExistingWorks`。
- `README.zh.md`
- `screenshots/`：WebP，单张 ≤200KB

依赖目录和构建产物只放在顶层 `node_modules/`、`dist/`。子目录里不要出现同名目录。

完成后先运行 `wish-check`；交付完整后告诉用户“可以归档了”，然后等用户回复。
EOF

  local f
  for f in CLAUDE.md AGENTS.md GEMINI.md; do cp "$dir/README.WORKSPACE.md" "$dir/$f"; done
  mkdir -p "$dir/.claude"
  cat > "$dir/.claude/settings.json" <<'JSON'
{"hooks":{"Stop":[{"hooks":[{"type":"command","command":"wish-check --hook \"$CLAUDE_PROJECT_DIR\""}]}]}}
JSON

  echo "✓ 工作区已创建"
  info "路径：$dir"
  info "渠道：$channel　模型：$model"
  echo
  echo "开始工作："
  echo "  cd \"$dir\""
  echo
  echo "完成后的归档命令："
  echo "  cd \"$REPO_ROOT\" && ./tools/wish-work.sh archive ${slug}__${stamp} ${slug}"
}

# ---------------------------------------------------------------- list / status

human_size() {
  local d="$1"
  du -sh "$d" 2>/dev/null | cut -f1
}

cmd_list() {
  [[ -d "$WORK_ROOT" ]] || { echo "（还没有工作区，工作根：$WORK_ROOT）"; return 0; }
  local found=0
  printf '%-46s %-8s %-12s %s\n' "工作区" "体积" "归档状态" "路径"
  for d in "$WORK_ROOT"/*; do
    [[ -d "$d" ]] || continue
    [[ -f "$d/$MARKER" ]] || continue
    found=1
    local name status
    name="$(basename "$d")"
    if [[ -f "$d/$ARCHIVED_MARK" ]]; then
      status="已归档"
    else
      status="未归档"
    fi
    printf '%-46s %-8s %-12s %s\n' "$name" "$(human_size "$d")" "$status" "$d"
  done
  [[ "$found" -eq 1 ]] || echo "（工作根为空：$WORK_ROOT）"
  echo
  echo "工作根：$WORK_ROOT"
  echo "回收宽限期：${GRACE_DAYS} 天（已归档且超期的工作区可被 gc 清理）"
}

cmd_status() {
  local name="${1:-}"
  [[ -n "$name" ]] || die "用法：wish-work.sh status <工作区名>"
  local d
  d="$(require_workdir "$name")"
  echo "工作区：$d"
  echo "体积：$(human_size "$d")"
  if [[ -f "$d/$ARCHIVED_MARK" ]]; then
    echo "归档状态：已归档"
    sed 's/^/  /' "$d/$ARCHIVED_MARK"
  else
    echo "归档状态：未归档"
  fi
}

# ---------------------------------------------------------------- archive

cmd_archive() {
  local name="${1:-}" target="${2:-}"
  [[ -n "$name" && -n "$target" ]] || die "用法：wish-work.sh archive <工作区名> <归档目录名> [--audit-log <path>]"
  shift 2 || true
  local audit_log="${WISH_AUDIT_LOG:-}" explain=0
  while [[ $# -gt 0 ]]; do
    case "$1" in
      --explain)
        explain=1
        shift
        ;;
      --audit-log)
        [[ -n "${2:-}" ]] || die "--audit-log 需要路径"
        audit_log="$2"
        shift 2
        ;;
      *)
        die "未知参数：$1"
        ;;
    esac
  done

  local src dst
  src="$(require_workdir "$name")"
  validate_name "$target"
  dst="$REPO_ROOT/$target"

  [[ "$target" == *"__"* ]] || die "归档目录名必须符合 <渠道>__<模型ID>：$target"
  [[ -e "$dst" ]] && die "归档目标已存在，拒绝覆盖：$dst"

  # 同一时间只允许一个归档写入仓库，避免并发修改 README/门禁基线。
  local lock_file="$REPO_ROOT/.git/wishes-archive.lock"
  if command -v flock >/dev/null 2>&1; then
    exec 9>"$lock_file"
    flock -n 9 || die "另一个归档正在进行，请稍后重试"
  else
    ARCHIVE_LOCK_DIR="$lock_file.d"
    mkdir "$ARCHIVE_LOCK_DIR" 2>/dev/null || die "另一个归档正在进行，请稍后重试"
    trap 'rmdir "${ARCHIVE_LOCK_DIR:-}" 2>/dev/null || true' EXIT
  fi
  [[ -e "$dst" ]] && die "归档目标已存在，拒绝覆盖：$dst"

  echo "交付自检"
  [[ -f "$REPO_ROOT/tools/wish-check" ]] || die "缺少交付自检脚本：$REPO_ROOT/tools/wish-check"
  node "$REPO_ROOT/tools/wish-check" "$src" || die "交付不完整，补齐后再归档"

  if [[ -z "$audit_log" || ! -f "$audit_log" ]]; then
    die "请用 --audit-log <生成会话日志> 指定日志"
  fi

  echo "① 会话审计"
  local audit_rc=0
  local -a audit_cmd=(node "$REPO_ROOT/tools/wishes-audit.mjs" --log "$audit_log" --work "$src" --target "$target" --write)
  "${audit_cmd[@]}" || audit_rc=$?
  if [[ "$audit_rc" -eq 2 ]]; then
    die "会话审计未通过：检测到读取旧作/其它会话，已阻止归档。请先更正 provenance 并重新审计。"
  elif [[ "$audit_rc" -ne 0 ]]; then
    die "会话审计执行失败（exit $audit_rc），已阻止归档。"
  fi

  echo "② 复制到归档目录"
  info "从 $src"
  info "到 $dst"
  mkdir -p "$dst"
  # 复制时排除本地产物与生命周期标记
  tar -C "$src" \
      --exclude=node_modules --exclude=dist --exclude=.git \
      --exclude="$MARKER" --exclude="$ARCHIVED_MARK" \
      --exclude="README.WORKSPACE.md" --exclude=CLAUDE.md --exclude=AGENTS.md \
      --exclude=GEMINI.md --exclude=.claude \
      -cf - . | tar -C "$dst" -xf -
  info "已复制，体积 $(human_size "$dst")"

  local baseline_ref
  baseline_ref="$(grep '^baseline_ref=' "$src/$MARKER" | cut -d= -f2- || true)"
  local -a gate_cmd=(node "$REPO_ROOT/tools/check-archive.mjs")
  if [[ -n "$baseline_ref" ]]; then
    gate_cmd+=(--baseline-ref "$baseline_ref")
  else
    info "未记录 baseline_ref，使用当前仓库基线"
  fi
  gate_cmd+=("$target")
  [[ "$explain" -eq 1 ]] && gate_cmd+=(--explain)

  echo "③ 门禁校验"
  if ! "${gate_cmd[@]}"; then
    echo
    rm -rf -- "$dst"
    die "门禁未通过，已撤销本次复制。在工作区修正后重新 archive（维护者可加 --explain）。"
  fi

  echo "④ 记录归档时间（用于后面判断是否可回收）"
  cat > "$src/$ARCHIVED_MARK" <<EOF
archived_at=$(date +%Y-%m-%dT%H:%M:%S%z)
archive_dir=$dst
archive_relative=$target
EOF
  info "$src/$ARCHIVED_MARK"

  echo
  echo "✓ 归档完成：$dst"
  echo
  echo "下一步（可选）：提交并推送"
  echo "  cd \"$REPO_ROOT\" && git add \"$target\" && git commit -m 'feat(archive): 归档 $target' && git push"
  echo
  echo "确认无误后收尾清理工作区："
  echo "  ./tools/wish-work.sh close $name"
}

# ---------------------------------------------------------------- close（单次安全删除）

cmd_close() {
  local name="${1:-}"
  [[ -n "$name" ]] || die "用法：wish-work.sh close <工作区名>"
  local d
  d="$(require_workdir "$name")"

  echo "① 安全检查：是否有归档记录"
  [[ -f "$d/$ARCHIVED_MARK" ]] || die "拒绝删除：$d 还没有归档记录。
先归档：
  ./tools/wish-work.sh archive $name <归档目录名>"
  local archive_dir archive_rel
  archive_dir="$(grep '^archive_dir=' "$d/$ARCHIVED_MARK" | cut -d= -f2-)"
  archive_rel="$(grep '^archive_relative=' "$d/$ARCHIVED_MARK" | cut -d= -f2-)"
  info "归档到：$archive_dir"

  echo "② 安全检查：归档目录真实存在且非空"
  [[ -d "$archive_dir" ]] || die "拒绝删除：归档目录已不存在（$archive_dir）。工作区保留。"
  local count
  count="$(find "$archive_dir" -type f | wc -l)"
  [[ "$count" -gt 0 ]] || die "拒绝删除：归档目录是空的（$archive_dir）。工作区保留。"

  echo "③ 安全检查：逐文件比对 sha256（归档副本必须与工作区一致）"
  local h_src h_dst
  h_src="$(hash_tree "$d")"
  h_dst="$(hash_tree "$archive_dir")"
  if [[ "$h_src" != "$h_dst" ]]; then
    echo "✗ 内容不一致，拒绝删除。差异如下：" >&2
    diff <(echo "$h_src") <(echo "$h_dst") | head -20 >&2 || true
    die "工作区保留在 $d。若归档后你又改过工作区，请重新 archive 覆盖（先删归档目录）。"
  fi
  info "一致（$(echo "$h_dst" | wc -l) 个文件）"

  echo "④ 删除工作区"
  # 最后一道哨兵：路径必须在 WORK_ROOT 下，且带标记
  case "$d" in
    "$WORK_ROOT"/*) ;;
    *) die "拒绝删除：$d 不在工作根内" ;;
  esac
  [[ -f "$d/$MARKER" ]] || die "拒绝删除：$d 缺少标记文件"
  rm -rf -- "$d"
  echo "✓ 已删除：$d"
  echo "  归档副本完好：$archive_dir"
}

# ---------------------------------------------------------------- gc（批量回收）

cmd_gc() {
  local apply=0
  for a in "$@"; do [[ "$a" == "--apply" ]] && apply=1; done

  [[ -d "$WORK_ROOT" ]] || { echo "（工作根不存在：$WORK_ROOT）"; return 0; }

  echo "工作根：$WORK_ROOT"
  echo "宽限期：${GRACE_DAYS} 天"
  [[ "$apply" -eq 1 ]] && echo "模式：真实删除" || echo "模式：演练（加 --apply 才真删）"
  echo

  local reclaimed=0 deleted=0 skipped=0
  for d in "$WORK_ROOT"/*; do
    [[ -d "$d" ]] || continue
    [[ -f "$d/$MARKER" ]] || { info "跳过（非本脚本创建）：$(basename "$d")"; skipped=$((skipped+1)); continue; }
    local name
    name="$(basename "$d")"

    if [[ ! -f "$d/$ARCHIVED_MARK" ]]; then
      info "跳过（未归档，绝不删）：$name"
      skipped=$((skipped+1)); continue
    fi

    # 宽限期判断
    local age_days
    age_days=$(( ( $(date +%s) - $(stat -c %Y "$d/$ARCHIVED_MARK") ) / 86400 ))
    if [[ "$age_days" -lt "$GRACE_DAYS" ]]; then
      info "跳过（归档仅 ${age_days} 天 < ${GRACE_DAYS} 天）：$name"
      skipped=$((skipped+1)); continue
    fi

    local archive_dir
    archive_dir="$(grep '^archive_dir=' "$d/$ARCHIVED_MARK" | cut -d= -f2-)"
    if [[ ! -d "$archive_dir" ]]; then
      info "跳过（归档目录不存在，保留工作区）：$name"
      skipped=$((skipped+1)); continue
    fi

    local h_src h_dst
    h_src="$(hash_tree "$d")"
    h_dst="$(hash_tree "$archive_dir")"
    if [[ "$h_src" != "$h_dst" ]]; then
      info "跳过（内容与归档不一致，保留工作区）：$name"
      skipped=$((skipped+1)); continue
    fi

    local size
    size="$(du -sk "$d" 2>/dev/null | cut -f1)"
    if [[ "$apply" -eq 1 ]]; then
      rm -rf -- "$d"
      info "已删除：$name（回收 $((size/1024)) MB）"
      deleted=$((deleted+1))
      reclaimed=$((reclaimed+size))
    else
      info "可删除：$name（可回收 $((size/1024)) MB）"
      deleted=$((deleted+1))
      reclaimed=$((reclaimed+size))
    fi
  done
  echo
  if [[ "$apply" -eq 1 ]]; then
    echo "✓ 回收完成：删除 $deleted 个，回收 $((reclaimed/1024)) MB，跳过 $skipped 个"
  else
    echo "演练结果：可删除 $deleted 个，可回收 $((reclaimed/1024)) MB，跳过 $skipped 个"
    if [[ "$deleted" -gt 0 ]]; then
      echo "确认无误后执行：$0 gc --apply"
    fi
  fi
  return 0
}

# ---------------------------------------------------------------- 主入口

main() {
  local cmd="${1:-}"
  shift || true
  case "$cmd" in
    new) cmd_new "$@" ;;
    list) cmd_list ;;
    status) cmd_status "$@" ;;
    archive) cmd_archive "$@" ;;
    close) cmd_close "$@" ;;
    gc) cmd_gc "$@" ;;
    ""|-h|--help|help)
      sed -n '2,22p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'
      ;;
    *)
      die "未知命令：$cmd（可用：new / list / status / archive / close / gc）"
      ;;
  esac
}

main "$@"
