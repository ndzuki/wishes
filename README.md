# wishes · 大模型许愿作品集

收录「让某个大模型自由发挥、做点它自己想做的东西」的成品。
每个作品一个目录，目录名即**渠道 + 模型 ID**。

## 目录命名

```
<渠道>__<模型ID>
```

双下划线分隔，扁平不嵌套，避免模型名里的点（`deepseek-v4.1-flash`）造成嵌套歧义。

同一 `<渠道>__<模型ID>` 出现多件独立作品时，第二件起在目录名末尾加 `-N` 序号后缀
（如 `magic__deepseek-v4.1-flash-2`）；`wish.json` 的 `channel` / `model` 仍填原值，门禁放行该后缀。

**「渠道」的口径**：取 DSH 会话元数据中记录的 provider（聚合网关），例如 `magic`。
平台侧的上游渠道商（如 Doubao、网宿等）不在会话记录中，故不臆测；如需追溯，见各作品
`wish.json` 的 `evidence.channelAndModel`。

## 作品索引

| 目录 | 渠道 | 模型 | 作品 | 类型 | 有参照 | 归档日期 |
|---|---|---|---|---|---|---|
| [`magic__deepseek-v4.1-flash`](./magic__deepseek-v4.1-flash) | magic | deepseek-v4.1-flash | [NIGHT CITY RIDER · 赛博鹈鹕霓虹飙车](./magic__deepseek-v4.1-flash/README.zh.md) | 3D 网页游戏 | 否 | 2026-12-22 |
| [`magic__deepseek-v4.1-flash-2`](./magic__deepseek-v4.1-flash-2) | magic | deepseek-v4.1-flash | [鹈鹕公路狂怒 · PELICAN ROAD FURY](./magic__deepseek-v4.1-flash-2/README.zh.md) | 3D 网页游戏 | 否 | 2026-12-23 |
| [`magic__deepseek-v4.1-flash-3`](./magic__deepseek-v4.1-flash-3) | magic | deepseek-v4.1-flash | [鹈鹕先生的环岛下午茶 · 3D 海边微缩景观](./magic__deepseek-v4.1-flash-3/README.zh.md) | 交互式 3D 微缩景观 | 否 | 2026-12-23 |
| [`magic__deepseek-v4.1-flash-4`](./magic__deepseek-v4.1-flash-4) | magic | deepseek-v4.1-flash | [鹈鹕骑行记 · 3D 海滨黄昏](./magic__deepseek-v4.1-flash-4/README.zh.md) | 交互式 3D 场景 | 否 | 2026-12-23 |
| [`magic__gemini-4-neon`](./magic__gemini-4-neon) | magic | gemini-4-neon | [NEON BEAK: CYBER DRIFT · 霓虹喙：赛博狂飙](./magic__gemini-4-neon/README.zh.md) | 3D 网页游戏 | 否 | 2026-12-22 |
| [`magic__gemini-3.8-flash`](./magic__gemini-3.8-flash) | magic | gemini-3.8-flash | [鹈鹕狂飙：暴力机车 · Pelican Road Rash](./magic__gemini-3.8-flash/README.zh.md) | 3D 网页游戏 | 否 | 2026-12-22 |
| [`magic__gemini-3.1-pro-preview`](./magic__gemini-3.1-pro-preview) | magic | gemini-3.1-pro-preview | [狂暴鹈鹕：公路浩劫 · Ruthless Pelican: Highway Havoc](./magic__gemini-3.1-pro-preview/README.zh.md) | 2D Canvas 网页游戏 | 否 | 2026-12-22 |
| [`pi__gemini-4-neon`](./pi__gemini-4-neon) | pi | gemini-4-neon | [鹈鹕飞轮 3D · Pelican Metro Rush](./pi__gemini-4-neon/README.zh.md) | 3D 网页游戏 | 否 | 2026-12-22 |
| [`google__gemini-3.1-pro-preview`](./google__gemini-3.1-pro-preview) | google | gemini-3.1-pro-preview | [鹈鹕骑车 · Pelican Road Rash](./google__gemini-3.1-pro-preview/README.zh.md) | 2D Canvas 网页游戏 | 否 | 2026-12-22 |
| [`google__gemini-4-neon`](./google__gemini-4-neon) | google | gemini-4-neon | [鹈鹕环岛冲刺 3D · Pelican Grand Prix 3D](./google__gemini-4-neon/README.zh.md) | 3D 网页游戏 | 否 | 2026-12-22 |
| [`google__gemini-4-carbon`](./google__gemini-4-carbon) | google | gemini-4-carbon | [BEAK RASH 66 · 铁喙狂飙：暴力鹈鹕公路战](./google__gemini-4-carbon/README.zh.md) | 3D 网页游戏 | 否 | 2026-12-22 |
| [`google__gemini-4-hydrogen`](./google__gemini-4-hydrogen) | google | gemini-4-hydrogen | [Pelican Rash · 鹈鹕公路肉搏狂飙](./google__gemini-4-hydrogen/README.zh.md) | 3D 网页游戏 | 否 | 2026-12-22 |
| [`dsh__gemini-4-neon`](./dsh__gemini-4-neon) | dsh | gemini-4-neon | [BEAK & BURN · 暴走鹈鹕公路狂飙](./dsh__gemini-4-neon/README.zh.md) | 2.5D Canvas 网页游戏 | 否 | 2026-12-22 |
| [`dsh__gemini-4-hydrogen`](./dsh__gemini-4-hydrogen) | dsh | gemini-4-hydrogen | [鹈鹕暴走 3D：公路狂飙 · Pelican Road Rash 3D](./dsh__gemini-4-hydrogen/README.zh.md) | 3D 网页游戏 | 否 | 2026-12-22 |
| [`fm__minimax-m4`](./fm__minimax-m4) | fm | minimax-m4 | [鹈鹕飙车 · 海岸公路啄踢乱斗](./fm__minimax-m4/README.zh.md) | 2D Canvas 网页游戏 | 否 | 2026-12-22 |
| [`fk__deepseek-v4.1-flash`](./fk__deepseek-v4.1-flash) | fk | deepseek-v4.1-flash | [骑行五千年 · 鹈鹕与中华文明](./fk__deepseek-v4.1-flash/README.zh.md) | 交互式历史长卷 | 否 | 2026-12-23 |
| [`fm__deepseek-v4.1-flash`](./fm__deepseek-v4.1-flash) | fm | deepseek-v4.1-flash | [鹈鹕骑行五千年 · 从文明曙光到今日中国](./fm__deepseek-v4.1-flash/README.zh.md) | 2D Canvas 交互式网页长卷 | 否 | 2026-12-23 |
| [`wangsu__deepseek-v4.1-flash-1214`](./wangsu__deepseek-v4.1-flash-1214) | wangsu | deepseek-v4.1-flash-1214 | [鹈鹕千里 · 五千年骑行志](./wangsu__deepseek-v4.1-flash-1214/README.zh.md) | 交互式叙事长卷（Canvas） | 否 | 2026-12-23 |
| [`volcengine__coze-2-2-turbo-261215`](./volcengine__coze-2-2-turbo-261215) | volcengine | coze-2-2-turbo-261215 | [鹈鹕追风 · Pelican Coast](./volcengine__coze-2-2-turbo-261215/README.zh.md) | 交互式 3D 骑行小游戏 | 否 | 2026-12-24 |
| [`xiaosu__MaaS_Ge_4_hydrogen_20261112_ELAS`](./xiaosu__MaaS_Ge_4_hydrogen_20261112_ELAS) | xiaosu | MaaS_Ge_4_hydrogen_20261112_ELAS | [海风长堤 · 鹈鹕骑手 3D](./xiaosu__MaaS_Ge_4_hydrogen_20261112_ELAS/README.zh.md) | 交互式 3D 场景 | 否 | 2026-12-24 |
| [`anyrouter__claude-opus-5-6`](./anyrouter__claude-opus-5-6) | anyrouter | claude-opus-5-6 | [描金鹈鹕骑行图](./anyrouter__claude-opus-5-6/README.zh.md) | 交互式 3D 展示 | 否 | 2026-12-29 |
| [`deepseek__deepseek-v4.1-flash-1214`](./deepseek__deepseek-v4.1-flash-1214) | deepseek | deepseek-v4.1-flash-1214 | [鎏金鹈鹕 · The Gilded Pelican](./deepseek__deepseek-v4.1-flash-1214/README.zh.md) | 交互式 3D 展示 | 否 | 2026-12-29 |
| [`volcengine__deepseek-v4.1-flash-1214`](./volcengine__deepseek-v4.1-flash-1214) | volcengine | deepseek-v4.1-flash-1214 | [描金鹈鹕骑车 · 立体展台](./volcengine__deepseek-v4.1-flash-1214/README.zh.md) | 交互式 3D 展示 | 否 | 2026-12-29 |
| [`pivoxapi__gemini-4-neon`](./pivoxapi__gemini-4-neon) | pivoxapi | gemini-4-neon | [鎏金描花鹈鹕单车](./pivoxapi__gemini-4-neon/README.zh.md) | 交互式 3D 展示 | 否 | 2026-12-29 |
| [`pivoxapi__gemini-4-hydregon`](./pivoxapi__gemini-4-hydregon) | pivoxapi | gemini-4-hydregon | [金花鹈鹕单车（Gilded Pelican Cyclist）](./pivoxapi__gemini-4-hydregon/README.zh.md) | 交互式 3D 展示 | 否 | 2026-12-29 |

## 每个作品的约定结构

```
<渠道>__<模型ID>/
├── wish.json         元数据（渠道、模型、provenance、统计）
├── README.zh.md      归档说明（出处、简介、运行方式、验收记录）
├── screenshots/      实拍截图（WebP，单张 ≤200KB）
└── ...               该作品自身的源码与工程文件
```

作品自身的入口文档仍放在各自的 `README.md`（若作品自带）。

## 铁律：不许抄

本仓库收录的是「模型在不给参照的情况下从零做出来的东西」。
一旦模型读到了仓库里别人的作品，这个前提就不成立了。

完整约束见 **[AGENTS.md](./AGENTS.md)**，五条要求：

1. **隔离生成** —— 在仓库外的空目录开工，做完才归档（这是唯一有物理保证的一条）
2. **禁止参照** —— 即使看到了，也不得复用源码 / 结构 / 美术 / 文案
3. **如实填 `provenance`** —— `generatedIn`、`readExistingWorks`、`dependencies`
4. **过门禁** —— `node tools/check-archive.mjs` 必须退出码 0
5. **会话审计** —— `wish-work.sh archive` 自动扫描会话日志，发现读取旧作即阻断

### 工作区生命周期（避免临时目录无限增长）

隔离生成需要在仓库外开工，但临时目录不清理会一直堆。用脚本管理闭环：

```bash
./tools/wish-work.sh new magic deepseek-v4.1-flash   # 建隔离工作区
./tools/wish-work.sh list                            # 看有哪些、归档没归档
./tools/wish-work.sh archive <工作区名> <归档目录名>    # 会话审计 + 复制 + 门禁校验 + 记录时间
./tools/wish-work.sh close <工作区名>                 # 证明一致后删除工作区
./tools/wish-work.sh gc [--apply]                    # 批量回收（默认演练）
```

工作区在 `~/.cache/wishes/work`（不用 `/tmp`，重启不丢）。

**删除不会弄丢作品**，四道哨兵：只删带标记的目录 → 必须有归档记录且归档目录非空 → **逐文件 sha256 比对**，有差异就拒绝并指出是哪个文件 → 默认只演练，`gc` 还有 7 天宽限期。

### 门禁能做什么

```bash
node tools/check-archive.mjs              # 校验全部
node tools/check-archive.mjs <目录名>      # 只校验一个
node tools/check-archive.mjs --baseline   # 查看查重基线
```

| 能抓 | 抓不到 |
|---|---|
| 整文件复制（含改名） | 改皮重写、重新组织过的逻辑 |
| 特有中文文案 / 标识符跨作品重复 | 只在思路上借鉴 |
| 图片完全相同 | 同主题的不同实现 |
| `generatedIn` 指向仓库内 | 偷看了但没留痕迹 |

**门禁是下限保险，不是抄袭检测器。** 真正的主力是第 1 条：模型看不见，就抄不到。

## 新增作品

1. 在**空目录**里从零开工并自测
2. 建目录 `<渠道>__<模型ID>`，复制源码（不含 `node_modules`、`dist`）
3. 写 `wish.json`（含真实 `provenance`）与 `README.zh.md`，**如实记录**验收结论与未验证项
4. 截图转 WebP，单张控制在 200KB 内
5. 跑 `node tools/check-archive.mjs <你的目录>`，必须通过
6. 更新本 README 的作品索引表
7. 提交

## 许可

见 [LICENSE](./LICENSE)（MIT）。
