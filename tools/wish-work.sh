#!/usr/bin/env bash
# wishes 许愿作品工作区生命周期管理
#
# 解决的问题：隔离生成需要仓库外的空目录，但空目录用完不清理会让磁盘无限增长。
# 本脚本把「开工 → 开发 → 归档 → 收尾清理」做成闭环，并用安全哨兵防止误删作品。
#
# 用法：
#   ./tools/wish-work.sh new <渠道> <模型ID>     开一个新工作区（打印路径）
#   ./tools/wish-work.sh list                    列出所有工作区及其状态
#   ./tools/wish-work.sh archive <工作区名> <归档目录名>
#                                                把工作区内容归档进仓库并校验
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
TOOL_ARTIFACTS=("$MARKER" "$ARCHIVED_MARK" "README.WORKSPACE.md")

# 计算一个目录里参与归档的文件的 sha256 清单（不含本地产物与工具产物）
hash_tree() {
  local dir="$1"
  local -a excludes=()
  for a in "${TOOL_ARTIFACTS[@]}"; do excludes+=(-not -name "$a"); done
  (
    cd "$dir"
    find . -type f \
      -not -path './node_modules/*' \
      -not -path './dist/*' \
      -not -path './.git/*' \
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

  mkdir -p "$WORK_ROOT"
  [[ -e "$dir" ]] && die "工作区已存在：$dir"
  mkdir -p "$dir"

  cat > "$dir/$MARKER" <<EOF
channel=${channel}
model=${model}
slug=${slug}
created_at=${stamp}
created_by=wish-work.sh
EOF

  cat > "$dir/README.WORKSPACE.md" <<EOF
# 许愿工作区

- 渠道：${channel}
- 模型：${model}
- 创建：${stamp}

## 铁律

1. **这个目录是你唯一的开发区**。不要 cd 到 wishes 仓库里开发，也不要读它的 \`*/src/\`。
2. 从零开始做。做完写 \`wish.json\`，其中 \`provenance.generatedIn\` 填本目录的绝对路径。
3. 归档：在 wishes 仓库执行
   \`\`\`
   ./tools/wish-work.sh archive ${slug}__${stamp} ${slug}
   \`\`\`
   它会复制、校验、并记录归档时间。
4. 收尾：确认无误后
   \`\`\`
   ./tools/wish-work.sh close ${slug}__${stamp}
   \`\`\`
   脚本会先证明归档副本与这里一致，再删除本目录。

## 别忘了

- 截图转 WebP，单张 ≤200KB
- \`node_modules\` / \`dist\` 不会进归档，也不会参与一致性校验
EOF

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
  [[ -n "$name" && -n "$target" ]] || die "用法：wish-work.sh archive <工作区名> <归档目录名>"
  local src dst
  src="$(require_workdir "$name")"
  validate_name "$target"
  dst="$REPO_ROOT/$target"

  [[ "$target" == *"__"* ]] || die "归档目录名必须符合 <渠道>__<模型ID>：$target"
  [[ -e "$dst" ]] && die "归档目标已存在，拒绝覆盖：$dst"

  echo "① 复制到归档目录"
  info "从 $src"
  info "到 $dst"
  mkdir -p "$dst"
  # 复制时排除本地产物与生命周期标记
  tar -C "$src" \
      --exclude=node_modules --exclude=dist --exclude=.git \
      --exclude="$MARKER" --exclude="$ARCHIVED_MARK" \
      --exclude="README.WORKSPACE.md" \
      -cf - . | tar -C "$dst" -xf -
  info "已复制，体积 $(human_size "$dst")"

  echo "② 门禁校验"
  if ! node "$REPO_ROOT/tools/check-archive.mjs" "$target"; then
    echo
    die "门禁未通过。归档目录保留在 $dst 供你修正；修好后可重跑：
  node $REPO_ROOT/tools/check-archive.mjs $target"
  fi

  echo "③ 记录归档时间（用于后面判断是否可回收）"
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
      sed -n '2,30p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'
      ;;
    *)
      die "未知命令：$cmd（可用：new / list / status / archive / close / gc）"
      ;;
  esac
}

main "$@"
