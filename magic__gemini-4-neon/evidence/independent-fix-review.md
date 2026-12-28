# 第二轮独立复核：初始化阻断与无人机交战阻断

- 产物：`/home/nd/src/repos/github.com/ndzuki/wishes/magic__gemini-4-neon`
- 审查员：`f92252b7-04ed-454f-bf98-9e6fc07cb625`
- 作者会话：`session-6652c004-7b20-4b05-a2fb-d3158f5938a1`
- Timeline：`tree-6cda1c9e3f478503` / `independent-fix`；相关 `fix-init`、`browser-smoke`
- 复核时间：2026-12-22 15:54:58–15:59:08 +08:00
- **限定 verdict：`acceptable-with-caveats`。两个代码阻断均已修复并经我自己的干净构建、随机端口和真实 Chromium 操作复现。可以标注为“经关键路径独立冒烟验证的可玩修复版”，但不能标注为原始模型输出、全游戏无 bug、全玩法验收通过或归档/推送已合规。**

## 独立方法

- 当前 `src/game.js` sha256 = `85d8f762b149f067b443bce44aab27777a66bb68636d8adf5dd5b425374f2d2a`，与 REMEDIATION 给出的 fixed hash 一致；原始 hash 与首轮冻结值一致。
- 与首轮 13 个冻结文件相比，现存文件中只有 `src/game.js`、`wish.json`、`README.zh.md` 内容变化；其余源码、HTML、CSS、配置未变。新增 REMEDIATION、证据和截图。
- 我把归档目录完整复制到 `/tmp/dsh-sessions/session-50fc23cb1fbbc4aa8f8ddf2d/independent-fix-runtime`，未修改 wishes 源码；在该副本执行 `npm run build`，exit 0，19 modules：[build.txt](</tmp/dsh-sessions/session-50fc23cb1fbbc4aa8f8ddf2d/independent-fix-build.txt>)。依赖复用本机已有 `node_modules`，构建产物在审查目录。
- 探针自行启动 `127.0.0.1` 随机端口，没有使用 lead 的 4181 服务；Chromium 1234 + Playwright，结束后关闭浏览器和 HTTP 服务。完整原始状态、逐发结果与控制台错误：[runtime.json](</tmp/dsh-sessions/session-50fc23cb1fbbc4aa8f8ddf2d/independent-fix-runtime.json>)、[stdout.txt](</tmp/dsh-sessions/session-50fc23cb1fbbc4aa8f8ddf2d/independent-fix-runtime.stdout.txt>)，探针为 [independent-fix-probe.mjs](</tmp/dsh-sessions/session-50fc23cb1fbbc4aa8f8ddf2d/independent-fix-probe.mjs>)。

## AC 逐条结论

| AC | 结论 | 独立证据 |
|---|---|---|
| **1）干净构建、生产包启动、开始按钮、无 pageerror** | **PASS** | 构建 exit 0。`window.__neonBeakGame` 存在，初始 `started=false`；真实点击 `#btn-start` 后 `started=true`、开始层隐藏、HUD 显示。全程 `pageErrors=[]`、`consoleErrors=[]`、`failedRequests=[]`。见 [runtime.json:141-168](</tmp/dsh-sessions/session-50fc23cb1fbbc4aa8f8ddf2d/independent-fix-runtime.json#L141-L168>)。修复顺序也可直接读于 [game.js:61-68](</home/nd/src/repos/github.com/ndzuki/wishes/magic__gemini-4-neon/src/game.js#L61-L68>)：`_initUI()` 已在 `_initPlayerAndTraffic()` 前。 |
| **2）真实键盘驾驶、上下车；任务/射击不是空壳** | **PASS** | 按 W+Shift 约 1.8s、A 约 0.5s，车辆从 `(0,0,-10)` 移动到 `(31.51,10.85,81.93)`，水平位移 **97.18m**，速度约 **45.25**。按 F 后 `inVehicle=false`；Space 后 `player.y` 从 6.30 升至 8.21；落地后再按 F，`inVehicle=true`。按 M 三次实际切到 `takedown`，goal=3、初始 progress=0，并生成 3 架无人机。随后 E 键射击真实生成弹丸并完成击毁/任务结算。 |
| **3）降低无人机高度后，脉冲炮可击毁并推进/完成 takedown，不能只改 progress** | **PASS** | 我只在每发前设置无人机/载具的位置和朝向作为确定性测试 setup，**没有调用 `_firePulseCannon`、没有修改无人机 hp、没有写 mission.progress**。实际按 E 共 **6 次，6 次命中，3 次击毁**（每架 hp=2）。保存的任务对象从 `progress=0` 变为 **3/3**，随后 `mission=null`；出现横幅“任务完成！获得奖励 ¥ 3000”，credits **620→4820**（含击落连击与任务奖励）。逐发 `hit/kill` 见 [runtime.json:474](</tmp/dsh-sessions/session-50fc23cb1fbbc4aa8f8ddf2d/independent-fix-runtime.json#L474>)、[:524](</tmp/dsh-sessions/session-50fc23cb1fbbc4aa8f8ddf2d/independent-fix-runtime.json#L524>)、[:572](</tmp/dsh-sessions/session-50fc23cb1fbbc4aa8f8ddf2d/independent-fix-runtime.json#L572>)。真实扣血、删除无人机和任务自增逻辑位于 [game.js:913-927](</home/nd/src/repos/github.com/ndzuki/wishes/magic__gemini-4-neon/src/game.js#L913-L927>)，不是测试脚本直接推进。高度改动见 [game.js:437-445](</home/nd/src/repos/github.com/ndzuki/wishes/magic__gemini-4-neon/src/game.js#L437-L445>) 与 [game.js:890-892](</home/nd/src/repos/github.com/ndzuki/wishes/magic__gemini-4-neon/src/game.js#L890-L892>)。 |
| **4）修复范围/披露与元数据真实，不掩盖未解决项** | **PASS（附文档措辞瑕疵）** | 代码层面确实只改了 `src/game.js`；其余 `src/*.js`、HTML/CSS 哈希不变。[wish.json:24-31](</home/nd/src/repos/github.com/ndzuki/wishes/magic__gemini-4-neon/wish.json#L24-L31>) 明确 `postGenerationRemediation.notOriginalModelOutput=true` 和修复前后 hash；[wish.json:8](</home/nd/src/repos/github.com/ndzuki/wishes/magic__gemini-4-neon/wish.json#L8>) 标 `archiveStatus=not-archived`，[:19-23](</home/nd/src/repos/github.com/ndzuki/wishes/magic__gemini-4-neon/wish.json#L19-L23>) 标 provider 冲突待 owner 决定；[README.zh.md:3-5](</home/nd/src/repos/github.com/ndzuki/wishes/magic__gemini-4-neon/README.zh.md#L3-L5>) 也披露非原始稿、门禁未过和渠道待复核。当前门禁我再跑仍 exit 1：[gate.txt](</tmp/dsh-sessions/session-50fc23cb1fbbc4aa8f8ddf2d/independent-fix-gate.txt>)；`wish-work status` 仍为未归档。**瑕疵**：[REMEDIATION.zh.md:13](</home/nd/src/repos/github.com/ndzuki/wishes/magic__gemini-4-neon/REMEDIATION.zh.md#L13>) 的“只修改了 `src/game.js`”若按整个归档目录字面理解不准确，因为 `wish.json` 和 `README.zh.md` 也改了；应写成“游戏代码只改了 `src/game.js`，另改元数据/说明并新增证据”。 |
| **5）指出仍未覆盖的关键玩法，不把 27/27 等同全游戏无 bug** | **PASS** | lead 的 27 项证据我只作为线索阅读，未把它当作本轮结论。下面单列“未独立复现/未覆盖”清单；27/27 只代表其脚本断言集合，不覆盖全部任务、长尾状态、性能、音频、移动端和主观手感。REMEDIATION 第 43-44 行也承认特技分、交通碰撞、长时间通缉、天气/镜头矩阵、移动端和 GPU 帧率未完整验证。 |

## 本轮未独立复现或仍未覆盖的关键玩法

以下是**未覆盖/未由本轮复现**，不是已证实 FAIL：

1. **特技任务完整结算**：只验证能切到 `stunt`，未跑满 1500 分；漂移、腾空、破坏得分的长时累计与超时/重复接取未测完。
2. **快递任务完整结算**：lead 证据声称 4 个检查点完成，但本轮没有重新传送并跑完整流程。
3. **通缉系统长尾**：交通碰撞加星、抢警车、多无人机追捕、伤害/最低 HP 状态、消星站清除与恢复、通缉超时/重复触发未做完整矩阵。
4. **街头抢车与不同载具**：本轮验证的是 F 下车和重新上车，未独立复现“靠近 AI 跑车/警车抢夺”及不同车辆手感。
5. **步行滑翔与跳台全流程**：验证了跳跃和落地，没有专门验证长按 Space 滑翔、多个跳台、屋顶/边界碰撞与坠落复位。
6. **可破坏物与流量**：能量桶、路障、交通碰撞、高空飞车和粒子性能只做了场景存在性/ incidental 观察，未逐项断言。
7. **音画与兼容性**：未验证实际听感、长时间 GPU 帧率/显存、移动端触控、不同分辨率与浏览器；headless SwiftShader 结果不代表真实 GPU 体验。
8. **长时稳定性与高自由度主观评价**：未进行长时间游玩、重复任务、资源累积/泄漏和全部城市区域探索；因此不能据此证明“高自由、精美、耐玩”已经达到用户原始期望。

## 对推送状态的影响（不计作本次代码修复失败）

门禁仍因 61 个 token 与脚本自身缺陷 exit 1；`google`/`magic` 渠道冲突仍待仓库负责人决定；工作区仍无 `.archived`；根 README 索引仍未更新。这些是首轮遗留的**归档/元数据/流程阻断**，不应被误判为“初始化或交战修复失败”，但也没有因本轮代码可运行而消失。

因此：

- **针对“初始化阻断 + 交战阻断是否修复”：PASS，均已修复。**
- **针对“能否标注为可玩修复版”：可以，但必须带“审查后人工修复、关键路径独立冒烟、非原始模型输出、非全量验收”的限定。**
- **针对“是否可作为原始 gemini-4-neon 样本或已合规归档推送”：仍不可以。**
