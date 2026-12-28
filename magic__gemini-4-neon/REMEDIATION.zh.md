# 审查后人工补救记录

> 本文件记录的是 **2026-12-22 独立审查之后，由 lead 所做的人工修复与复测**。
> 当前 `src/game.js` 已不再是 `gemini-4-neon` 的原始生成结果；若用于模型横向对比，必须标注“审查后修复版”，不能当作纯原始样本。

## 1. 修复前的两个阻断

1. **启动即崩**：构造函数先调用 `_initPlayerAndTraffic()`，其 `_mountVehicle()` 会访问 `this.ui.vehicleBadge`，但 `_initUI()` 在其后才执行。开发服务器与生产包均复现 `TypeError: Cannot read properties of undefined (reading 'vehicleBadge')`，开始按钮未绑定。
2. **无人机清道夫任务无法有效完成**：无人机常态高度约 6.3–8.7m，而脉冲炮从约 1.4m 高度近似水平发射。连续 18 次朝向最近无人机的真实射击后，3 架无人机均无损，任务进度为 0。

## 2. 实际改动

游戏运行代码只修改了 `src/game.js`；另外更新了 `README.zh.md`、`wish.json`，并新增本记录、`evidence/` 与 `screenshots/`。

- `src/game.js:61-68`：把 `_initUI()` 提前到 `_initPlayerAndTraffic()` 之前。
- `src/game.js:443`：无人机出生高度由 `12` 调整为 `4.5`。
- `src/game.js:890-891`：巡航高度由 `7.5 ± 1.2` 调整为 `3.2 ± 0.8`，使脉冲炮可在正常交战距离命中。

源码哈希：

```text
original  8886a4b0bf04d299ff3bcb08d50ff1c250b4d1fb3dad935a2c57dfbfda23e54d
fixed     85d8f762b149f067b443bce44aab27777a66bb68636d8adf5dd5b425374f2d2a
```

原始模型输出另存于 `evidence/game.js.original.txt`、`evidence/wish.original.json` 与
`evidence/README.original.zh.md`。其中原始 `wish.json` 已用会话事件重放并核对 sha256，
原始样本评估应以这些文件为准。

## 3. 复测证据

- 生产构建：`evidence/build-after-remediation.txt`，Vite 19 modules，exit 0。
- 完整浏览器冒烟：`evidence/browser-smoke-20261222.json`，**27/27 PASS，0 pageerror**。
  - 覆盖启动、开始按钮、WASD 移动、氮气、视角/天气/电台、脉冲炮、快递 4 检查点并结算、特技/清道夫任务切换、无人机击毁与清道夫结算、下车/跳跃/落地/重新上车、抢警车、通缉与无人机、消星站、数据核心、紧急复位、H 帮助暂停、小地图绘制。
  - 检查点、载具、消星站和收集物使用 `page.evaluate` 传送做确定性 setup；战斗测试每发前将载具 yaw 朝向最近无人机。这些是测试辅助，不替代真实键盘/鼠标触发与真实弹道碰撞。
- 战斗专项：`evidence/combat-probe-20261222.json`，修复前同脚本 18 发 0 击毁；修复后 3 架全部击毁、任务进度达到目标并结算。
- 独立复核：`evidence/independent-fix-review.md` 与 `independent-fix-review.json`，verdict `acceptable-with-caveats`，AC1–5 全 PASS。审查员从干净归档副本重建并自起 Chromium，实测 6 次命中、3 架击毁、任务 3/3 后结算；未复用主审查员的 27/27 作为结论。
- 修复前崩溃证据：`evidence/runtime-before-fix.json`。
- 实拍截图：`screenshots/remediated-01-driving.webp`、`remediated-02-help.webp`、`remediated-03-city.webp`，均小于 200KB。
- 测试环境：Playwright + Chromium 1234，headless，SwiftShader 软件渲染。未验证真实 GPU 帧率、音频听感、移动端触控与长时间稳定性。

## 4. 仍未解决 / 未覆盖

- 归档门禁仍 exit 1：`evidence/gate-after-remediation.txt`。主要原因是 61 个 token 重合及仓库门禁自身的 allowlist 未实现、来源路径和全量口径问题；本次没有为了变绿而批量改名或伪造豁免。
- 会话 `model/selection` 的实际 provider 是 `google`，与当前目录和 `wish.json` 的 `magic` 不一致；本次未改名，需仓库负责人确认渠道口径。
- `archivedAt` 仍是原会话手填值，且工作区从未取得 `.archived` 标记；本目录目前仍是“复制到仓库的未归档修复版”。
- 目标会话在 16:19–16:22 追加 turns 2–3：已把本作品加入根 `README.md` 索引，但仍未取得 `.archived`、门禁仍 exit 1；因此“归档收口”仍不成立。模型身份与路由复核见 [MODEL-IDENTITY.zh.md](./MODEL-IDENTITY.zh.md)（独立审查 `acceptable-with-caveats`）。
- 当前 web profile 默认模型已改为 `pi/gemini-4-neon`（pivox）；本次 `google` 路由结论只适用于目标会话的显式选择，不要外推到新会话。
- 特技任务只验证了接取，未跑满 1500 分；交通碰撞、路障破坏、长时间通缉逃脱、全部天气/镜头组合与移动端未做完整矩阵。
- 画面精美度、手感和可玩性属于主观/长时体验判断，本次只证明关键功能可运行、可交互、可结算。
