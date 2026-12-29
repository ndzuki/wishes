# Wishes 交付自检

插件在 `agent/turn-stopping` 时检查当前会话是否位于一个未归档的 wishes 工作区（目录里有 `.wish-work`，没有 `.archived`）。如果存在，就运行 `wish-check <工作区>`。

- 交付完整：正常结束回合。
- 交付不完整：用一条 steering 消息把 `wish-check` 的报告发给模型，让它在同一回合里补齐一次。
- 同一回合只提醒一次，避免无限循环。

`wish-check` 默认取 `~/.local/bin/wish-check`，也可以在配置里用 `wishCheck` 指定路径，或用环境变量 `WISH_CHECK`。`timeoutMs` 默认 5000 毫秒。

限制：

- 只在 DSH 会话中生效；Claude Code 使用工作区的 Stop 钩子，其他工具仍需手动运行 `wish-check`。
- 只检查工作区根目录或向上四层内带 `.wish-work` 的目录。
- 归档前检查仍由 `wish-archive` 强制执行，插件只负责在回合结束前提醒模型。
