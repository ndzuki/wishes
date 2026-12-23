# BEAK & BURN — 暴走鹈鹕公路狂飙

一款受经典《暴力摩托（Road Rash）》启发的 2.5D 伪 3D 开放公路战斗竞速游戏。你将扮演一只戴着飞行员墨镜、身披红围巾的冷酷鹈鹕，驾驶重型机车在三条风格迥异的公路上狂飙，与动物暴走族对手贴身肉搏，把他们踹进民用迎面车流，并在警犬巡逻摩托的围追堵截中冲向终点。

## 实机截图

| 标题与赛道选择 | 落日海岸高速混战 | 午夜霓虹警犬追击 |
| :---: | :---: | :---: |
| ![标题页](./screenshots/title.webp) | ![落日海岸](./screenshots/gameplay-coast.webp) | ![午夜霓虹](./screenshots/gameplay-neon.webp) |

## 核心特性

- **2.5D 伪 3D 透视公路引擎**：纯 Canvas 2D 分段式透视渲染，支持真实起伏坡度（Hills）、带离心力拉扯的弯道（Curves）、多层视差天空与远山、高速速度线。
- **Road Rash 灵魂近战格斗**：
  - `J` / `Z` / 鼠标左键向左挥击，`K` / `X` / 鼠标右键向右挥击。
  - 4 种可切换武器（路边补给箱拾取）：**铁链（Iron Chain）**、**红色撬棍（Red Crowbar）**、**冰冻金枪鱼（Frozen Tuna）**、**巨喙猛撞（Beak Slam）**。
  - 完整打击感（Game Feel）：顿帧（Hitstop）、屏幕震动（Screen Shake）、火星/碎片粒子爆裂、漫画风打击字（`WHACK!`, `K.O.!`, `TRAFFIC K.O.!`）。
- **混乱公路生态**：
  - 3 种帮派对手（*Razor Gull*、*Iron Boar*、*Viper Croco*）+ **Officer Hound 警犬巡逻摩托**（红蓝警灯闪烁 + 警笛追击）。
  - 民用交通车流、氮气加速带、打滑油污区与武器补给箱。
- **3 条开放公路**：*Sunset Coast Highway*、*Red Rock Canyon*、*Midnight Neon Strip*。
- **零外部依赖**：纯原生 ES Modules + HTML5 Canvas + Web Audio API 动态合成引擎轰鸣、警笛、打击与鹈鹕嘲讽音效。

## 运行方式

在作品目录下启动任意静态 HTTP 服务器即可游玩：

```bash
python3 -m http.server 8080
# 浏览器打开 http://127.0.0.1:8080/
```
