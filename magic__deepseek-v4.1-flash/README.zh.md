# 归档说明 · magic / deepseek-v4.1-flash

本目录是「大模型许愿作品」归档中的一份，作品为 **《NIGHT CITY RIDER · 赛博鹈鹕霓虹飙车》**。

## 命名与出处

| 项 | 值 |
|---|---|
| 渠道 | `magic`（DSH 聚合网关，`https://gateway.magicrew.io/v1`） |
| 模型 | `deepseek-v4.1-flash`（显示名 Deepseek-V4.1-Flash） |
| 生成日期 | 2026-12-21 |
| 归档日期 | 2026-12-22 |

> **渠道口径说明**：这里的「渠道」取 DSH 会话元数据里记录的聚合网关 `magic`。
> 平台侧另有 Doubao / 小宿FuModel_CN / 火山_Deepseek / 网宿2_Openai 四家渠道商供应同名模型，
> 但会话记录中没有实际上游渠道商信息，故不臆测。
> 取证：DSH 会话 `session-123889b0-…` 的 `model/selection` 事件 → `{"provider":"magic","model":"deepseek-v4.1-flash"}`。

## 作品简介

一只赛博朋克鹈鹕在雨夜的不眠之城骑摩托送外卖、飙车、甩警察。
纯前端 3D 开放世界网页游戏，GTA 式自由探索 + 赛博朋克霓虹美术。
**所有资产程序化生成**——无任何外部模型、贴图、音频文件。

- 三类任务：外卖配送 / 地下竞速 / 逃亡委托
- 0–5 星通缉，无人机与拦截车追捕
- 改装工坊（引擎 / 抓地 / 氮气 / 装甲，各 4 级，均真实生效）
- 26 条霓虹鱼 + 34 个现金点收集、跳台特技、4 个合成器电台、地图导航、存档

## 如何运行

```bash
npm install
npm run build      # → dist/
npm run serve      # → http://localhost:5173
```

或一键：`./start.sh`

端口可用 `PORT=5288 npm run serve` 覆盖。必须用 http(s) 打开，`file://` 下 ES module 无法加载。

## 技术栈

three.js 0.160 · WebGL2 · esbuild · WebAudio（实时合成 4 个电台）· Canvas 2D（程序化贴图）

规模：源码 11,246 行 / 19 个模块；构建产物 740 KB 单文件；约 590 draw call / 18 万三角面。

## 目录内容

```
src/          游戏源码（19 个 ES module）
tools/        无头浏览器冒烟与截图脚本（shot / playtest / inspect）
screenshots/  13 张实拍截图（WebP，1600px 宽）
wish.json     归档元数据（渠道、模型、统计、取证来源）
README.md     作品自身文档（操作说明、玩法、性能参数）
```

## 截图

`screenshots/` 下为 Playwright + 无头 Chromium 实拍：

| 文件 | 内容 |
|---|---|
| `01-boot.webp` | 开场标题页 |
| `02-city.webp` | 进入城市 |
| `03-driving.webp` | 雨夜街道驾驶 |
| `04-nitro.webp` | 氮气加速 |
| `05-turn.webp` | 高速转向 |
| `06-pause.webp` | 暂停菜单 |
| `07-map.webp` | 全屏地图 |
| `08-final.webp` | 自由探索 |
| `play-01-mission.webp` | 接取外卖委托 |
| `play-02-wanted.webp` | 2 星通缉 |
| `play-03-garage.webp` | 改装工坊 |
| `play-04-race.webp` | 地下竞速 |
| `mobile.webp` | 移动端竖屏布局 |

## 验收记录（如实标注）

独立审查首轮 58/100，指出 10 项缺陷（时钟恒显 44:00、速度表量程虚标、4 项改装中 3 项无效、步行离车软锁、中央环穿模、现金不入档、「再来一单」空转、进度条写死、移动端 HUD 重叠、黑色弧形遮挡）。
上述 10 项已全部修复，并经定向回归脚本复验通过（详见 `wish.json` 与提交记录）。

**未独立验证的部分**：真实 GPU 帧率（无头环境为 SwiftShader 软件渲染）、音色与音乐听感、真机触控手感。
