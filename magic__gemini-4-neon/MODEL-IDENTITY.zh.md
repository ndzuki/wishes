# 模型身份与路由复核（2026-12-22）

> 结论范围：**仅目标会话 `session-6652c004-7b20-4b05-a2fb-d3158f5938a1`**，该会话显式选择了 `provider=google, model=gemini-4-neon`。
> 当前 web profile 默认模型已切换为 `pi/gemini-4-neon`（pivox），新会话不要套用本文结论。

## 结论

目标会话的完整 live 记录（221 行）中：

- **27/27** 条 assistant 响应均为 `provider=google, model=gemini-4-neon`，replay `api=google-generative-ai`。
- **27 个**不同 `responseId`，**65 个** replay blocks，其中 **24 个**带 `thoughtSignature`。
- 历史响应中 **0 处** `modelVersion`；因此不能对历史 27 次响应做逐次上游后端级证明。

会话时配置与凭据已由 chezmoi 不可变 git 历史证明：

- profile `ca68ac2f`（2026-12-22 12:08:23）：`google` 块只有 `models` 与 `apiKeyEnv: GOOGLE_API_KEY`，**无 `baseURL`/`headers`/`api` 覆盖**。
- credentials `f4619303`（2026-12-22 10:12:24）：已包含 `GOOGLE_API_KEY`，长度 53，sha256 前 12 位 `1fdd25a26601`。
- pi-ai 内置 Google provider 默认 baseURL 为 `https://generativelanguage.googleapis.com/v1beta`。

当前同指纹 key 的只读探测：

- 路径：**经本机 `HTTPS_PROXY=http://127.0.0.1:7890` 代理到官方端点**；直连 TCP/TLS 超时，不能写成“直连”。
- TLS 验证到 Google Trust Services WR2 → GTS Root R1，SAN `*.googleapis.com`，`Verify return code: 0 (ok)`；Clash 配置无 MITM 项。
- `GET /v1beta/models/gemini-4-neon`：HTTP 200，`version=3.0`，`displayName=Gemini 4 Neon`。
- `POST :generateContent`：HTTP 200，`modelVersion=gemini-4-neon`，`responseId=uTUqa7DmKMq84t4Pw5Ck-QY`。
- `version=3.0` 不是后端身份：`gemini-4-carbon`、`gemini-4-hydrogen`、`gemini-3.8-flash`、`gemini-4-argon` 同为 `3.0`。

## 与旧 pivox 报告的区别

旧报告 `/home/nd/src/repos/git.dtyq.com/yangjinheng/magic-models-manager/reports/pivox-gemini-4-neon-identity-20261221/report.md` 的对象是：

- `provider=pi`，`baseURL=https://www.pivoxapi.com/v1`
- `PI_API_KEY` 指纹 `b2c886e8a5d5`
- 用户会话 `session-e528...`

它指出的 `gemini-4-neon` 返回 `3.1-flash-lite-05-2026` 不适用于本次 `google` / `GOOGLE_API_KEY` 会话。

## 当前默认路由风险

- 2026-12-22 16:22:43，web profile 的 `agent-default-model` 已改为 `pi/gemini-4-neon`；chezmoi 于 16:27:48 提交 `450fca2f`。
- 新会话 `session-7e117af8-...` 正在使用 `pi/gemini-4-neon`（pivox）。
- 扫描 2,855 个会话，`provider=google` 只有目标会话 1 个；`pi/gemini-4-neon` 有 2 个。
- 若之后用默认模型开新会话，会走 pivox，而不是本次的 Google 官方端点。本结论**不得外推**。

## 独立审查

独立审查员 `independent-identity-review`（session `aee5a335-2ae8-45b0-954b-996da47e8d13`）裁决：

- **`acceptable-with-caveats`**
- 全量 8 项：7 PASS / 1 FAIL（AC-A：作者 18/47/17 计数只是 turn-1 快照，完整会话为 27/65/24）
- 合格口径 7/7 PASS（剔除过期计数快照）
- 报告：`evidence/identity-review-20261222/round-1.md`
- 机读裁决：`evidence/identity-review-20261222/round-1.json`
- 修正版证据：`evidence/model-routing-20261222-v2.json`

## 仍需保留的限制

1. 历史 27 条响应未保存 `modelVersion`；当前探测是同一把 key 的 now 时刻结果，不是历史逐次证明。
2. 探测经本机代理；直连超时。TLS 链验证通过且未发现 MITM 配置，但代理出口仍是环境依赖。
3. 当前默认路由已变为 pivox 的 `pi/gemini-4-neon`；本文只对目标会话的显式 `google` 选择成立。
