# 鹈鹕公路狂怒 · PELICAN ROAD FURY

> 鹈鹕骑车，做成暴力摩托风格的游戏。

一只戴护目镜的鹈鹕骑士，骑蓝黄涂装的街车在海岸公路上和五名对手打满三圈：
油门到底、氮气直道、拳脚往侧面招呼，把人踹下车就能拿走赏金。

## 玩法

- **竞速**：3 圈，6 车发车（玩家末位起步）。冲线按严格名次结算：先到者按完赛时间，未完赛按圈数再按里程。
- **战斗**：`J` 出拳（快、耗力气少），`K` 飞踢（慢、更疼、击退更远）。每名车手有 HP 与力气条，HP 归零摔车 3.1 秒后回赛道。
- **击倒**：3.5 秒内最后一次打中他的人拿到 TAKEDOWN +$350，连续击倒累计连击。
- **行驶**：`W/↑` 油门，`S/↓` 刹车，`A/D` 或 `←/→` 转向，`Shift` 氮气，`P` 暂停，`M` 静音，`R` 重开。
- **氮气与加速带**：氮气上限 240 km/h，直道上的橙色箭头带压过回 45% 氮气；越野会减速并轻微掉血。
- **难度**：新手 / 街头 / 亡命（决定 AI 速度、出手欲望与冷却）。
- **触屏**：粗指针设备自动显示虚拟按键（左右、油、刹、拳、踢、氮气）。

## 运行

```bash
npm install
npm run build        # esbuild → dist/
npm run serve        # http://localhost:5173
```

或一键 `./start.sh`。必须走 http(s)（`file://` 下 ES module 不加载）。
`PORT=5288 npm run serve` 可换端口。

## 技术栈与规模

three.js 0.180 · WebGL2 · esbuild 0.28 · WebAudio · Canvas 2D（程序化贴图）。

- 源码 14 个 ES module / 4,412 行；bundle 578 KB。
- 赛道：Catmull-Rom 闭合曲线重采样为 1,308 个等弧长样本，带曲率、路宽与护栏/路肩/加速带布置。
- 场景：天空着色器（渐变+日晕）、海面滚动纹理、海岛地形（按最近赛道样本压平）、护栏/锥桶/路灯/广告牌/报废车/棕榈（InstancedMesh）。
- 角色：鹈鹕骑士 + 摩托全部程序化拼装（长喙、喉囊、护目镜、夹克、轮组、车灯、尾灯）。
- 战斗：`combat.js` 统一结算近战命中、车体挤压、摔车与击倒归属；`racer.js` 负责物理、圈数、摔车复位与姿态。
- AI：追踪前视点走线、按曲率控速、氮气直道使用、4~7 秒挑衅窗口并线贴人、1.1~2.4 秒出手冷却。
- 音频：WebAudio 即时合成引擎声（双振荡器+LFO 脉冲+带通风声）、拳/踢/金属/摔车/倒计时/击倒音与循环鼓点。
- HUD：名次/圈数/用时/最快圈/速度表/HP/力气/氮气/实时名次榜/3D 飘字/TAKEDOWN 横幅/结算表格与领奖台。

归档目录：`magic__deepseek-v4.1-flash-2`（同一渠道+模型的第二件作品，按仓库约定加 `-2` 后缀；`wish.json` 中 channel/model 仍为原值）。

## 截图（`screenshots/`，1600×900 WebP，单张 ≤79KB）

| 文件 | 内容 |
|---|---|
| `01-menu.webp` | 主菜单与难度选择 |
| `02-countdown.webp` | 发车倒计时 3-2-1 |
| `03-race.webp` | 起步集团与 GO! |
| `04-lean.webp` | 开局加速 |
| `05-brawl.webp` | 并排出拳命中（-11） |
| `06-takedown.webp` | 击倒（TAKEDOWN +$350） |
| `07-results.webp` | 赛果：名次表、击倒与奖金 |

截图由 `tools/capture.mjs` 在无头 Chromium（WebGL2/SwiftShader）里驱动真实游戏循环拍摄，再转 WebP。

## 验证记录（如实）

- **逻辑单测**（`tools/tests/logic.test.mjs`）：赛道闭合/取模/投影还原、名次规则（含「先过线者 progress 归零不掉名次」）、工具函数。
- **转向与压弯**（`tools/simulate-steer.mjs`）：按右 `yaw`/`lean` 为正、按左为负；相机始终在玩家身后。
- **整场 3 圈到结算**（`tools/simulate-race.mjs`）：60Hz 逻辑步进，玩家自动驾驶跑完，结算表格 6 行齐全、名次与完赛时间一致。
- **无头实机冒烟**：加载 0 报错；菜单/倒计时/比赛/暂停/静音/重开/结算流程均通过；战斗中击倒、加钱、连击、掉盔、撞墙减速节流均验证；AI 在 15 秒内命中过玩家。
- **未独立验证**：真实 GPU 帧率与手感（无头环境为 SwiftShader 软件渲染，约 10~15fps）；听感；真机触控。

## 目录

```
src/            14 个 ES module（main/game/track/world/models/racer/ai/combat/fx/audio/input/textures/util/config）
tools/          capture.mjs（截图）、simulate-race.mjs、simulate-steer.mjs、tests/logic.test.mjs
screenshots/    7 张 WebP 实拍
dist/           构建产物（不归档，可由 npm run build 重建）
build.mjs / serve.mjs / start.sh / index.html / styles.css / package.json
wish.json       归档元数据
```
