# 独立身份审查 · Round 1

- goalId: `tree-f1847fc140344ffd/identity-review`
- 轮次: 1
- 审查员: `independent-identity-review`（sessionId `aee5a335-2ae8-45b0-954b-996da47e8d13`，subagent）
- 作者会话: `session-48d315f4-82f7-4bed-a59f-44b0cab24c81`
- stageStartMs: `1797927795076`（2026-12-22T16:23:15.076+08:00，首次 `Date.now()`）
- reviewedAtMs: `1797928850096`（2026-12-22T16:40:50+08:00）
- **最终裁决: `acceptable-with-caveats`**
- 数据分支: **`dataLane=ON`**（结论依赖会话事件、配置、凭据历史、探针响应等数据实例）

> 审查方式：独立打开目标会话的 live 存储（解压 zstd）、作者冻结快照、DSH profile 与源码、chezmoi 不可变 git 历史、旧 pivox 报告、wish 产物；并自行用同一把 key 做只读官方端点探测。没有采信作者总结，没有修改 wishes、profile、凭据或其它受管文件；全部写入均在本审查目录内。

## 0. 结论先行

**路由结论成立，但作者证据里的计数与网络路径表述需要修正；本机当前默认模型已切到 pivox 的 `pi/gemini-4-neon`，必须限定结论范围。**

- 目标会话 `session-6652c004-...` 的 **27/27** 条 assistant 响应（含作者采样后才产生的 turns 2–3）全部是 `provider=google, model=gemini-4-neon`、`api=google-generative-ai`。作者所说的 18 条、47 个 replay blocks、17 个 `thoughtSignature` 只覆盖 **14:42–14:54 的 turn 1 快照**；live 会话在 16:19–16:22 又追加 9 条 assistant 响应，当前完整计数是 **27 条 / 27 个不同 responseId / 65 个 blocks / 24 个带 thoughtSignature**。
- 会话时的 `google` provider 配置与 `GOOGLE_API_KEY` **不是**靠当前 mtime 猜的：chezmoi git 历史证明 `google` block 自 **2026-12-22 10:12:24** 就存在且无 `baseURL` 覆盖（会话时版本 `ca68ac2f`，12:08:23；14:51 的 `072eefed` 只删了默认模型的 `reasoningEffort`）；凭据在 **10:12:24** 的 `f4619303` 版本已包含 `GOOGLE_API_KEY`，指纹 `1fdd25a26601` 与会话时/当前一致。当前 `.credentials.yaml` 的 15:02 mtime 来自 15:02 添加 `VOLCENGINE_API_KEY`，不影响 google key 的当时存在性。
- 当前同指纹 key 经代理探测：`GET /v1beta/models/gemini-4-neon` HTTP 200、`version=3.0`；`POST :generateContent` HTTP 200、`modelVersion=gemini-4-neon`。**但这不是“直连”**：直连 TCP/TLS 超时；作者自己的 Python `urllib` 与本次探测都默认走 `HTTPS_PROXY=http://127.0.0.1:7890`。经代理的 TLS 链验证到 `Google Trust Services`（`GTS Root R1`、SAN `*.googleapis.com`、`Verify return code: 0 (ok)`），Clash 配置无 MITM；因此“官方端点”结论仍成立，但应写明“经本机代理到官方端点”。
- 旧 pivox 报告（`provider=pi`、`baseURL=https://www.pivoxapi.com/v1`、`PI_API_KEY` 指纹 `b2c886e8a5d5`、session `e528...`）与本次 google 路由、key、会话均不同，不能套用其 `3.1-flash-lite` 结论。
- **同型风险（高）**：本机 web profile 的 `agent-default-model` 已在 16:22:43 改为 `pi/gemini-4-neon`，新会话 `session-7e117af8-...` 正在使用 `pi/gemini-4-neon`（→ pivox）。2,855 个会话中只有目标会话 1 个用 `google`，另有 2 个用 `pi/gemini-4-neon`。本次结论只适用于显式选择 `google` 的会话；新会话默认会走 pivox。

## 1. 关键发现（按严重度）

### F1. 作者计数已过期：18/47/17 只是 turn-1 前缀，完整会话是 27/65/24

- 作者冻结快照 `/tmp/dsh-sessions/session-50fc23cb1fbbc4aa8f8ddf2d/target-session.jsonl`（155 行，sha256 `6fa038732ac2ec37fd514a843501622197c331bed3a52e0a4084cdf44018f9cb`）是 live 会话存储的**精确前缀**（`prefixIdentical=true`）。
- live 会话存储 `/home/nd/.dsh/sessions/--home-nd-src-repos-github.com-ndzuki-wishes--/session-6652c004-7b20-4b05-a2fb-d3158f5938a1/session.v4.jsonl.zstd`（sha256 `8372918cec7c1a6391675d92d79ea9198482537b045d1a9bcdc392317894b120`，mtime 2026-12-22 16:22:03）解压后为 221 行：
  - turn 1：14:42:39–14:54:05，18 条 assistant，18 个 responseId，47 blocks，17 个 `thoughtSignature`（与作者证据一致）；
  - turn 2：16:19:43–16:20:14（用户“启动游戏我测试”），+3 条 assistant；
  - turn 3：16:20:47–16:22:03（用户“归档”），+6 条 assistant；
  - 完整合计：**27 条 assistant，27 个不同 responseId，65 blocks，24 个带 `thoughtSignature`，0 处 `modelVersion`**；27/27 仍为 `provider=google, model=gemini-4-neon, api=google-generative-ai`。
- 作者证据 `model-routing-20261222.json` 的 `sampledAt=2026-12-22T16:13:45.037881+08:00` 早于 turns 2–3；但作者 16:21:40 的最终答复（作者会话事件）仍写“历史那 18 次响应”，此时 live 会话已有至少 21 条 assistant。**路由结论不变，但“全部/18 次/47 blocks/17 sig”在完整会话口径下不成立，必须更新或明确限定为 turn-1 快照。** 作者会话 16:16:17 与 16:21:40 的答复原文（脱敏摘录）见 `author-session-facts.json`；16:21:40 仍写“历史那 18 次响应”。

### F2. 当前默认模型已是 pivox 的 `pi/gemini-4-neon`，与目标会话的 google 路由不同

- 当前 `/home/nd/.dsh/profiles/web/cordis.patch.yml`（sha256 `bfd128c3b4292be6729c4e03913107ce9195e99c0666ce0d7ee8b29dd80d9e09`）：
  - `pi` provider：`baseURL: https://www.pivoxapi.com/v1`、`apiKeyEnv: PI_API_KEY`、`models` 含 `gemini-4-neon`（约 417–422 行）；
  - `agent-default-model`：`provider: pi, model: gemini-4-neon`（约 580–584 行）。
- 该默认值在 16:22:43 被写入（与 16:22:43.196 新会话 `session-7e117af8-b1bd-4f9e-bce6-d44e61b813f8` 的 `model/selection: pi/gemini-4-neon` 同一时刻；推测由 UI 选模同步），16:27:48 被 chezmoi 提交 `450fca2f`。
- 全量 2,855 个会话的 `model/selection` 统计：`provider=google` 仅 **1** 个（目标会话）；`provider=pi, model=gemini-4-neon` **2** 个（2026-12-21 10:54:45 的 `session-03abd9eb-...` 和 2026-12-22 16:22:43 的 `session-7e117af8-...`）。
- 旧 pivox 报告 §0/§7 指出：pivox 的 `gemini-4-neon` 响应 `modelVersion` 6/6 为 `3.1-flash-lite-05-2026`，且 `returned_model` 340/340 指向同一后端。**若用户之后用默认模型开新会话，会走 pivox，而不是本次的 Google 官方端点。** 本结论必须限定为“本次显式选择 google 的会话”。

### F3. “直连官方端点”不准确：作者与本次探测都经环境代理；TLS 可验证，但直连不可达

- DSH host 进程（pid 2340139，2026-12-22 14:05:57 启动，覆盖目标会话 14:42 起）环境含 `HTTP_PROXY/HTTPS_PROXY=http://127.0.0.1:7890`、`NODE_USE_ENV_PROXY=1`；当前 shell 同样。
- 作者 16:11/16:13 的探测是 Python `urllib.request.urlopen`，未禁用代理；urllib 默认读取 `HTTPS_PROXY`，因此实际经 `127.0.0.1:7890`。本次审查的直连 `openssl s_client`/`curl --noproxy` 超时（无响应），经代理探测成功。
- 经代理 TLS 证据：`Verify return code: 0 (ok)`，链 `upload.video.google.com` → `Google Trust Services WR2` → `GTS Root R1`，SAN 含 `*.googleapis.com`，叶子指纹 `4B:BA:D7:E8:...:C9:A2`；系统 CA 含 `GTS Root R1`。Clash 配置无 `mitm` 项，规则 `DOMAIN-SUFFIX,generativelanguage.googleapis.com,openAI`，`mode: rule`、`enhanced-mode: fake-ip`、`mixed-port: 7890`。
- 结论：没有观察到本地 MITM/伪造证书；但“直连”表述错误，且无法做直连对照。正确表述是“**经本机代理到 Google 官方端点，TLS 验证通过**”。残余风险（代理出口节点在 TLS 之上伪造响应）无法 100% 排除，但需受信任的 `*.googleapis.com` 证书，且响应含 `modelVersion`/`responseId`/`usageMetadata` 与 Google 服务器头，风险低。

### F4. 会话时配置与 key 已由 chezmoi 不可变历史证明（不是 mtime 推断）

- `google` block 首次出现在 `f4619303`（2026-12-22 10:12:24），之后 `0cd21387`/`03ed5d60`/`ca68ac2f`（12:08:23，会话时）/`072eefed`（14:51:14，只删默认模型 `reasoningEffort`）/`93304aeb`（15:07:16，加 volcengine）均保留；`ca68ac2f` 的 `google` block 键只有 `models` 与 `apiKeyEnv: GOOGLE_API_KEY`，无 `baseURL`、无 `headers`、无 `api`。
- 凭据 `f4619303`（10:12:24，会话时）解密后 refs 含 `GOOGLE_API_KEY`，长度 53、sha256 前 12 位 `1fdd25a26601`；前一版 `3b928eac`（12-21 10:35）没有 `GOOGLE_API_KEY`；后一版 `93304aeb`（15:07:16）只新增 `VOLCENGINE_API_KEY`，google 指纹不变。当前文件解密后同样为 `1fdd25a26601`。
- 当前 profile 与作者提供的 hash `ca13ff999...` 不同（当前 `bfd128c3...`）；差异仅在 `agent-default-model`（fk→pi/gemini-4-neon），`google` block 未变。作者/lead 引用 profile hash 时应区分：会话时 `ca68ac2f`、当前 `bfd128c3`、HEAD 提交 `450fca2f`。
- 结论：**mtime 晚于会话不等于当时不存在**；历史证明当时配置/key 已存在。这是对 lead 所提“当时无法直接证明” caveat 的实证降级（不是替作者补历史，而是有 commit 与解密指纹）。

### F5. `version=3.0` 不是后端身份；旧报告不能跨 provider/key 复用

- 资源版本：`gemini-4-neon`、`gemini-4-carbon`、`gemini-4-hydrogen`、`gemini-3.8-flash`、`gemini-4-argon` 均为 `3.0`；`gemini-3.1-flash-lite` 为 `3.1-flash-lite-05-2026`。作者 claim F 成立。
- 旧 pivox 报告：`provider=pi`、`baseURL=https://www.pivoxapi.com/v1`、`PI_API_KEY`（当前/历史指纹 `b2c886e8a5d5`）、用户会话 `session-e528393f...`、无 Google 直连 key；报告里没有 `session-6652c004`。与本次 `google`/`GOOGLE_API_KEY`/`google-generative-ai` 不同，不能直接套用 `3.1-flash-lite` 结论。claim D 成立。

### F6. 历史响应未保存 `modelVersion`；修复版作品标记正确

- 155 行与 221 行均无 `modelVersion` 字样（0 处）；replayState.response 只有 `kind/version/api/provider/model/responseId/stopReason`。结论只能到“路由/协议 + 当前同 key 探测”，不能对历史 27 次响应做上游权重级证明。claim E 成立（计数由 18 更新为 27）。
- `wish.json`：`notOriginalModelOutput=true`；`evidence/game.js.original.txt` 实际 hash `8886a4b0...` = 声明值；当前 `src/game.js` hash `85d8f762...` = 声明值；`evidence/wish.original.json`、`README.original.zh.md` 存在；`REMEDIATION.zh.md` 明确“当前已不再是原始生成结果”。claim H 成立。

## 2. 逐条断言判定

| AC | 判定 | 实测与理由 | 主要证据 |
|---|---|---|---|
| A | **FAIL** | 路由部分成立（27/27 google/gemini-4-neon/google-generative-ai）；计数 18/47/17 只覆盖冻结的 turn-1 快照，完整 live 会话为 27/27/65/24。作者 16:21:40 答复仍写 18 次。 | `full-session-facts.json`, `current-session-storage.jsonl`, `session-facts.json`, `target-session.jsonl` |
| B | **PASS** | 当前与会话时 google block 均只有 `models`+`apiKeyEnv: GOOGLE_API_KEY`，无 baseURL；pi-ai `google.js:9` 默认 `https://generativelanguage.googleapis.com/v1beta`；DSH lib `defaultBaseURL` 同值；4 个 profile + 根配置 + env 无其它 google 覆盖。注：当前默认模型已变为 `pi/gemini-4-neon`（pivox），与 google block 无关但必须限定范围。 | `config-scan.json`, `config-scan.txt`, `profile-session-ca68ac2f.yml`, `google.js`, `dsh-llm-pi-ai/lib/index.js`, `oracle-evidence.json` |
| C | **PASS（表述需改）** | 指纹 `1fdd25a26601`；GET 200；POST 200 `modelVersion=gemini-4-neon`。但“直连”不成立：经 `127.0.0.1:7890` 代理；TLS 链验证到 GTS Root R1/SAN `*.googleapis.com`；直连超时。会话时 key 存在性由 `f4619303` 证明。 | `probe-google.json`, `probe-generate-content.json`, `probe-model-get.json`, `probe2.log`, `tls-proxy.txt`, `oracle-evidence.json` |
| D | **PASS** | 旧报告 `provider=pi`、`baseURL=https://www.pivoxapi.com/v1`、`PI_API_KEY` 指纹 `b2c886e8a5d5`、session `e528...`；目标会话 `6652c004` 不在其中；不同 provider/key/会话，不能套用。 | 旧报告 `report.md`, `config-scan.json`, `oracle-evidence.json` |
| E | **PASS** | 155 行与 221 行 `modelVersion` 均 0 处；27 条响应未保存逐次版本。只能表述为路由/协议指向官方 + 当前同 key 探测；不能做历史 27 次后端级证明。 | `full-session-facts.json`, `session-facts.json`, `current-session-storage.jsonl` |
| F | **PASS** | `gemini-4-neon/carbon/hydrogen/3.8-flash/4-argon` 资源 version 均 `3.0`；`gemini-3.1-flash-lite` 为 `3.1-flash-lite-05-2026`。version=3.0 不能当身份。 | `probe-google.json`, `oracle-evidence.json` |
| G | **PASS（需限定）** | 本次显式 google 会话的路由与协议指向 Google 官方端点，不是 pivox/DeepSeek；保留项：历史无 modelVersion、探测经代理、当前默认模型已切 pi/pivox、计数需更新。 | `oracle-evidence.json`, `config-scan.json`, `probe-google.json`, `full-session-facts.json` |
| H | **PASS** | `notOriginalModelOutput=true`；原始/修复 hash 与声明一致；原始输出另存 evidence；修复说明明确人工修复。 | `wish.json`, `REMEDIATION.zh.md`, `evidence/game.js.original.txt`, `oracle-evidence.json` |

## 3. 数据分支（dataLane=ON）

### 3.1 证据包与冻结

- **source**: `/tmp/dsh-sessions/session-50fc23cb1fbbc4aa8f8ddf2d/independent-identity-review/current-session-storage.jsonl`（221 行；sha256 `c39272d26c49b7fd010d88728abd9f32d5c915d99feb63a10178a7b2a803fb90`；原始 zstd sha256 `8372918c...`）。
- **artifact**: `/tmp/dsh-sessions/session-50fc23cb1fbbc4aa8f8ddf2d/model-routing-20261222.json`（sha256 `933a9872a0088fdff9cdfbf5cc327c2261d2765a7342253e9545ef05a33f0471`）。
- **schema**: `evidence-schema.json`（sha256 `714d01f3...`）。
- **oracle**: `oracle-evidence.json`（sha256 `0bcd5905...`；独立来源：live Google API 响应、chezmoi 不可变 commit、DSH 源码、旧 pivox 报告、完整会话对比、wish 产物）。
- **generator**: `extract_full_session.py`（sha256 `3d3e200b...`）。
- **validator**: `validate_review.py`（sha256 `96ae0c1d...`）。
- **freeze start/end** 六项一致（`drift=false`）；`sampledAtTimezone=Asia/Shanghai`；窗口 `2026-12-22T16:23:15+08:00 → 16:40:50+08:00`（会话数据 14:42:39–16:22:03）。
- 复现：`zstdcat <session.v4.jsonl.zstd> > current-session-storage.jsonl && python3 extract_full_session.py && python3 probe_google2.py && python3 scan_configs.py && python3 build_oracle.py && python3 calibrate.py && python3 validate_review.py`。

### 3.2 实例级对账

- rows: expected 221 / actual 221 / duplicates 0 / missing 0。
- fields: expected 9 / actual 9 / missing 0 / unexpected 0（assistantRow 9 字段）。
- requiredNull 0；referentialIntegrity 0；joinCardinality 0；schemaDrift 0。
- **freshness violations = 1**：作者的 155 行快照相对 live 221 行会话已过期（turns 2–3 在 16:19–16:22 追加）。
- 对抗校准（fixture-based，不是统计 FP/FN 率）：knownGood 3 / knownFake 5 / falsePositive 0 / falseNegative 0；删除、重复、错 key、stale-source 四类变异 4/4 检出；另测 baseURL→pivox、单条消息→pi/openai-completions/gemini-4-carbon 均被拒绝。详见 `calibration.json`。
- 已知差异：见 §1；`dataEvidence.knownDifferences` 逐条列出。

### 3.3 来源对齐（alignment）

- status `partial`；claimType `null`（非价格/成本主张）；matched 4（目标会话 google 路由、会话时 key、当前官方探测、旧 pivox 独立路由）；unresolved 0；conflicts 0；stale 1（作者 155 行快照）；excluded 0；defaultsApplied 空。
- 来源：`current-session-storage.jsonl`、`oracle-evidence.json`、`config-scan.json`、`probe-google.json`、旧 pivox 报告、作者 `model-routing-20261222.json`；逐项 path/sha256/sampledAt 见 `round-1.json`。
- 未应用任何价格/折扣默认值；本结论不涉及价格。

## 4. 横向推广（本机全量）

- 扫描脚本 `scan_configs.py` → `config-scan.json` / `config-scan.txt`。
- **扫描维度**：4 个 DSH profile（web/headless/acp/headless-agent-server）+ 根 `cordis.patch.yml` + `cordis.yml`；凭据 refs（当前 + 历史 6 个 commit）；DSH 进程与 shell 环境；`~/.dsh`、`~/.config`、shell rc 共 **77,419** 个文件 grep（`generativelanguage`/`GOOGLE_API_KEY`/`GEMINI_API_KEY`/`gemini-4-neon`）；chezmoi web profile 与 credentials 历史；**2,855** 个会话的 `model/selection`；Clash 配置与 TLS 证书。
- **结果**：
  - 仅 web profile 有 `google` provider（无 baseURL）与 `pi` provider（baseURL pivox，含同名 `gemini-4-neon`）；headless/acp/headless-agent-server/根配置均无 google 或 gemini-4-neon 路由。
  - 仅 1 个会话用 `provider=google`（目标会话）；2 个用 `pi/gemini-4-neon`（12-21 旧会话 + 16:22 新会话）。
  - 当前 web profile 默认模型 = `pi/gemini-4-neon`；新会话 `7e117af8` 正在使用 pi 路由。
  - 配置 grep 无其它 google baseURL 覆盖；Edge 扩展/缓存中的 `generativelanguage` 字符串与 DSH 路由无关。
- **同类风险清单**：
  1. **本机 web profile 默认模型 / `session-7e117af8`**：新会话默认走 `pi/gemini-4-neon` → pivox；旧报告指 pivox neon 实际返回 `3.1-flash-lite`。**blocking=true**（结论若不加范围限定会误导新会话）。
  2. **web profile `pi` provider**：同名 `gemini-4-neon` 与 `google` 并存；必须显式选 google 才能复现本次结果（blocking=false，同一风险的配置根因）。
  3. **profile hash 漂移**：作者/lead 引用 `ca13ff...`，当前 `bfd128c3...`；google block 未变，但引用 profile hash 会失真（blocking=false）。
  4. **会话快照漂移**：作者 155 行快照 vs live 221 行（blocking=false，计数需更新）。
- **门禁**：机检脚本 `scan_configs.py` 已落盘、可复现；未接入 CI 自动门禁（profile 默认路由变更无告警）。`scanned=full` 仅指本机 DSH 配置面全量，不含其它主机。

## 5. 双口径、unqualified、hard failures、mustFix

- **双口径**：full 8 项中 7 PASS / 1 FAIL（AC-A）；qualified 7 项全 PASS（剔除 AC-A 中过期的计数快照；其路由部分已由 AC-G 覆盖）。未把 stale 计数混入 qualified 分母。
- **unqualified**：
  1. 作者计数快照（155 行；18 assistant/47 blocks/17 sig）：live 会话已扩至 221 行/27/65/24；requalify = 在完整会话上重算，或明确标注“turn-1（14:42–14:54）快照”。
  2. 作者/lead 的 profile hash `ca13ff999...`：当前 `bfd128c3...`；requalify = 引用会话时 commit `ca68ac2f` 与当前 `bfd128c3`，不要把当前文件当作会话时文件。
- **hard failures**：`[]`（探测成功；直连超时是网络条件，已作为条件/限制记录，未导致证据缺失）。
- **mustFixBeforePush**：
  1. **计数与范围**：把 18/47/17 更新为完整会话 27/65/24（27 个 responseId），或明确限定 turn-1 快照；同步把最终答复“历史那 18 次响应”改为 27 或加限定。理由：16:19–16:22 又产生 9 条 assistant；16:21:40 答复仍用 18，且“全部”与完整会话不符。
  2. **默认路由同型风险**：结论必须限定为“本次显式选择 google 的会话”；提示当前 web profile 默认模型已是 `pi/gemini-4-neon`（pivox），新会话 `7e117af8` 正在用 pi 路由；建议恢复默认 google 路由或至少在交付物中标注，不得把本结论外推到新会话。
  3. **“直连”表述**：把“直连官方端点”改为“经本机 `HTTPS_PROXY=127.0.0.1:7890` 代理到官方端点”，记录直连超时、TLS 链验证（GTS Root R1、SAN `*.googleapis.com`、Verify return code 0）、Clash 无 MITM；把“唯一保留”改为“历史 modelVersion 未记录 + 探测经代理”。理由：作者与本次探测的 Python urllib 均默认走代理，写成直连会误导对网络劫持风险的评估。

## 6. 自填门禁

- 原 `~/.dsh/bin/goal-review-check.mjs` 不存在（已核实）；本次使用自填门禁 `validate_review.py`。
- 校验项：JSON 语法；`schemaVersion=3`；`reviewer.sessionId` 真实且 ≠ 作者；`criteria[].evidence` 路径逐条存在；`dataLane=ON` 四类证据/generator/validator/hash/采样时间/计数/复现/冻结/对账完整；freeze start=end 且与文件 hash 一致；generalization 与 verdict 一致；blocking 同类风险进 mustFix；无 API key 泄漏（审查目录全量扫描 0 命中）。
- 结果：见 `selfcheck.txt`；`validate_review.py` 退出码 0。

## 7. 最终回答（给 lead）

**本阶段结果可用（`acceptable-with-caveats`），但需先修正 3 项再收口。** 最严重发现：**作者断言的 18 个 responseId / 47 blocks / 17 sig 只是 turn-1 冻结快照；live 会话到 16:22:03 已有 27 条 assistant、27 个 responseId、65 blocks、24 sig（仍全部 google/gemini-4-neon），且当前默认模型已切到 `pi/gemini-4-neon`（pivox）——本次官方结论只适用于显式选 google 的目标会话。** 同时，会话时配置与 `GOOGLE_API_KEY` 已由 chezmoi commit `ca68ac2f`/`f4619303` 证明存在（指纹 `1fdd25a26601`），历史 caveat 不是“无法证明”；真正需要保留的是“历史 27 次响应未记录 `modelVersion`”与“探测经 127.0.0.1:7890 代理（TLS 已验证，直连超时）”。
