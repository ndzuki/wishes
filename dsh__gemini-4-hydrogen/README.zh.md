# 鹈鹕暴走：公路狂飙 (Pelican Road Rash)

## 简介
一款基于 Three.js 卡通着色（Cel-Shaded）与 Web Audio API 合成音效的 3D 复古街机暴力摩托风格游戏。

## 实机截图

| 标题画面 | 落日海岸公路疾驰 |
|---|---|
| ![标题画面](./screenshots/01-title.webp) | ![公路疾驰](./screenshots/02-gameplay.webp) |

## 操作方式
- `W` / `↑`：油门加速
- `S` / `↓`：刹车减速
- `A` `D` / `←` `→`：左右转向与压弯
- `J` / `Z`：向左侧挥击（铁拳 / 咸鱼棒 / 重铁链）
- `K` / `X`：向右侧挥击
- `Space`：氮气喷射加速

## 本地运行
在项目目录启动任意静态服务器即可，例如：
```bash
python3 -m http.server 8080
```
然后在浏览器打开 `http://localhost:8080`。
