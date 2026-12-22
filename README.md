# wishes · 大模型许愿作品集

收录「让某个大模型自由发挥、做点它自己想做的东西」的成品。
每个作品一个目录，目录名即**渠道 + 模型 ID**。

## 目录命名

```
<渠道>__<模型ID>
```

双下划线分隔，扁平不嵌套，避免模型名里的点（`deepseek-v4.1-flash`）造成嵌套歧义。

**「渠道」的口径**：取 DSH 会话元数据中记录的 provider（聚合网关），例如 `magic`。
平台侧的上游渠道商（如 Doubao、网宿等）不在会话记录中，故不臆测；如需追溯，见各作品
`wish.json` 的 `evidence.channelAndModel`。

## 作品索引

| 目录 | 渠道 | 模型 | 作品 | 类型 | 归档日期 |
|---|---|---|---|---|---|
| [`magic__deepseek-v4.1-flash`](./magic__deepseek-v4.1-flash) | magic | deepseek-v4.1-flash | [NIGHT CITY RIDER · 赛博鹈鹕霓虹飙车](./magic__deepseek-v4.1-flash/README.zh.md) | 3D 网页游戏 | 2026-12-22 |

## 每个作品的约定结构

```
<渠道>__<模型ID>/
├── README.zh.md      归档说明（出处、简介、运行方式、验收记录）
├── wish.json         元数据（渠道、模型、统计、取证来源）
├── screenshots/      实拍截图（WebP）
└── ...               该作品自身的源码与工程文件
```

作品自身的入口文档仍放在各自的 `README.md`（若作品自带）。

## 新增作品

1. 建目录 `<渠道>__<模型ID>`
2. 放入源码 + `wish.json` + `screenshots/`（截图建议转 WebP，单张控制在 200KB 内）
3. 写 `README.zh.md`，**如实记录**验收结论与未验证项
4. 更新本 README 的作品索引表

## 许可

见 [LICENSE](./LICENSE)（MIT）。
