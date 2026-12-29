# DSH wishes delivery guard

DSH 插件，在工作区回合结束前运行 `wish-check`。缺失交付物时自动让模型补齐一次，避免模型在 `wish.json`、`README.zh.md` 或截图缺失时直接收工。

安装方式：在 wishes 仓库中通过 DSH 插件管理器安装本目录（`plugin_manager` 的 `install_bundle`，目标为这个目录的绝对路径）。插件依赖本机已安装的 `wish-check`（默认 `~/.local/bin/wish-check`）。

配置项：

- `enabled`：是否启用，默认 `true`。
- `wishCheck`：`wish-check` 可执行文件路径，默认 `~/.local/bin/wish-check`，也支持环境变量 `WISH_CHECK`。
- `timeoutMs`：单次检查超时，默认 5000 毫秒。

它只处理 DSH 会话；Claude Code 使用工作区生成的 Stop 钩子，其他工具仍需手动运行 `wish-check`。
