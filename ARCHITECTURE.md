# 危机公关「舆论攻防」推演沙盘 — 架构说明（v2）

> 参赛作品 · 第二届全国人工智能应用创新大赛 · 人民数据 OPC 创业专项赛
> 命题方向：社会治理与企业服务 → 子命题「公共事件研判、企业声誉风险与公众沟通」
> 本版依据《危机公关舆论攻防推演沙盘_需求与技术分析.md》完成架构评审与重构，评审结论见 [ARCHITECTURE_REVIEW.md](./ARCHITECTURE_REVIEW.md)。

---

## 1. 分层架构

```
┌──────────────────────────────────────────────────────────────────────┐
│ 表现层  components/                                                    │
│   Sandbox.tsx（仅组合布局 + URL 初始化）                                 │
│   panels/*（顶栏/进度/输入工作台/上帝视角/动作栏）  vfx/*（7 大视效组件）     │
├──────────────────────────────────────────────────────────────────────┤
│ 前端应用层  lib/client/workflow.ts（四步闭环 / 回放 / 二次复测编排）          │
│            lib/client/api.ts（JSON + SSE 客户端）   store/（Zustand 单一状态）│
├──────────────────────────────────────────────────────────────────────┤
│ 共享领域层（前后端同构，无 Node 依赖）                                      │
│   types/sandbox.ts（领域类型 + SSE 事件协议）   lib/contracts/（Zod 契约 + 限额）│
│   lib/domain/（工作流守卫、事实工具、输入指纹）  lib/billing/（词元电表计费）     │
│   lib/audit/tabooScanner.ts  lib/rag/matcher.ts  lib/replay.ts               │
├──────────────────────────────────────────────────────────────────────┤
│ API 层  app/api/*/route.ts（薄路由：校验 → 服务 → 响应）                     │
├──────────────────────────────────────────────────────────────────────┤
│ 服务层（服务端）                                                          │
│   services/audit.ts · services/rewrite.ts · services/attest.ts             │
│   simulation/orchestrator.ts（流水线多智能体编排） simulation/normalize.ts   │
├──────────────────────────────────────────────────────────────────────┤
│ 基础设施层（服务端）                                                       │
│   llm/client.ts（OpenAI 兼容 · 超时/取消/重试 · 可注入 LLMCaller）           │
│   blockchain/peopleChainMock.ts（内容绑定 Merkle + 平台密钥 ECDSA）          │
│   server/usageTicket.ts（HMAC 计量票据）  server/http.ts（统一校验/错误）     │
└──────────────────────────────────────────────────────────────────────┘
```

**依赖方向**：表现层 → 前端应用层 → 共享领域层 ← 服务层 ← API 层；基础设施只被服务层使用。
前端不得 import `lib/server/*`、`lib/services/*`、`lib/blockchain/peopleChainMock.ts`、`lib/llm/client.ts`（均依赖 Node `crypto` 或密钥）。

## 2. 四步工作流闭环与守卫

```mermaid
flowchart LR
  IN["事实清单 + 初稿 V1"] --> A["① 左脑审校 /api/audit"]
  IN --> S["② 舆论推演 /api/simulate (SSE)"]
  A --> R["③ 定调重写 /api/rewrite"]
  S --> R
  R -->|采纳 V2 · 二次入沙盘| IN
  A --> T["④ 存证计费 /api/attest"]
  S --> T
  R -.可选.-> T
  T --> V["验签 /api/attest/verify"]
```

守卫规则（`lib/domain/workflow.ts`，前端按钮禁用 + 原因提示，服务端 Zod 兜底）：

| 动作 | 前置条件 |
| :--- | :--- |
| 审校 / 推演 | 初稿非空 |
| 重写 | 当前有效的一审 **或** 完整二审 |
| 存证 | 当前有效的一审 **且** 完整 3 轮二审（服务端拒绝空评论/空遥测） |
| 二次复测 | 已有 V2 稿（实时模式） |

「当前有效」= 结果生成时的输入指纹（初稿 + 事实）与现在一致；修改初稿/事实后旧结果自动过期，防止「审 A 稿、发 B 稿」。

## 3. 关键设计

### 3.1 推演编排（性能目标：3 轮 12–15s）
- 每轮 6 个网民 Agent 并发，**返回即推送**；
- 第 N 轮研判官遥测与第 N+1 轮网民发言**并行**（遥测链只依赖本轮评论 + 上轮爆雷率），关键路径由 6 段串行 LLM 调用缩短为 4 段；
- 单条发言 20s / 遥测 25s 超时，失败以占位评论或确定性遥测兜底；
- 客户端中止/断开 → `AbortSignal` 贯穿到 `fetch`，立即停止后续调用；
- 模拟网民上下文只注入「可公开」事实；发布渠道注入 Prompt。

### 3.2 三审三校存证（v2）
- 叶子哈希 = SHA-256(规范化 JSON)：一审绑定 `事实清单 + 初稿 + 审校结果`，二审绑定 `初稿 + 突发变量 + 评论 + 遥测`，三审绑定 `V2 稿`；
- 平台签发密钥：`ATTEST_PRIVATE_KEY_PEM` 或进程级缓存密钥，回执带 `keyId`；
- 签名覆盖 `merkleRoot + signer + timestamp + keyId`；
- 验签可携带原文复算；区分「签名有效」与「本平台签发」；兼容旧版预录制快照回执；
- **诚信声明**：单机 crypto 架构级模拟，非真实上链，`attestViaPeopleChain` 为预留对接点。

### 3.3 词元电表
- 计价：¥0.02 / 千词元 + ¥0.15 / 条语料（与 PRD 示例「18,420 词元 ≈ ¥0.36 + ¥0.60」一致）；
- 每个 LLM 阶段返回服务端 HMAC 计量票据，存证时复核；无有效票据时按客户端自报结算并在账单标注 `meterSource`；
- 语料分润条数由服务端按可识别语料 ID 去重计算。

### 3.4 路演保命
- `?mode=stage_replay&preset=food_safety|product_recall|gov_notice`；
- 回放结束时用页面实际展示数据（含突发变量叠加）调用本地 `/api/attest` 现场存证，失败回退快照回执；
- 无 LLM Key：一审/三审自动走本地规则引擎，二审返回 503 引导使用回放。

## 4. 目录结构

```
guanlan-sandbox/
├── src/
│   ├── types/sandbox.ts                 # 领域类型 + ROUND_META + SSE 事件协议
│   ├── lib/
│   │   ├── contracts/{api,limits}.ts    # Zod 契约（单一事实来源）+ 输入限额
│   │   ├── domain/{workflow,facts}.ts   # 工作流守卫 / 事实工具 / 输入指纹
│   │   ├── billing/tokenMeter.ts        # 词元电表（同构）
│   │   ├── client/{api,workflow}.ts     # 浏览器端 API 客户端 + 工作流编排
│   │   ├── services/{audit,rewrite,attest}.ts
│   │   ├── simulation/{orchestrator,normalize}.ts
│   │   ├── llm/{client,personas,prompts}.ts
│   │   ├── blockchain/{peopleChainMock,canonical}.ts
│   │   ├── server/{http,usageTicket}.ts
│   │   ├── audit/tabooScanner.ts  rag/matcher.ts  replay.ts  exportReport.ts
│   ├── store/useSandboxStore.ts
│   ├── components/{Sandbox.tsx, panels/*, vfx/*}
│   └── app/{page,layout}.tsx + api/{audit,simulate,rewrite,attest,attest/verify}/route.ts
├── data/{mainstream_corpus.json, taboo_words.json, demo_presets.ts, stage_replay_snapshot.ts}
├── tests/*.test.ts                      # vitest 单元测试（直接测试源码）
├── scripts/{smoke.mjs, api-e2e.mjs, llm-integration.mjs}
└── eslint.config.mjs · vitest.config.mts · .env.example
```

## 5. 运行与质量门禁

```bash
cd guanlan-sandbox
cp .env.example .env          # 填写 LLM_API_KEY（可选）
npm install
npm run dev                   # http://localhost:3000 ；路演：/?mode=stage_replay
npm run verify                # typecheck + lint + vitest + smoke
npm run build && npm start    # 生产构建
BASE_URL=http://localhost:3000 npm run e2e   # API 端到端回归（服务启动后）
npm run llm:check             # 真实 LLM 联调（需 .env）
```

## 6. 已知限制（诚实声明）

1. 区块链存证为单机 crypto 架构级模拟，非真实人民链上链，不具备司法存证效力。
2. 推演为 LLM 拟真，无真实舆情数据源，定位为「事前压力测试/推演沙盘」，非舆情监测或预测系统。
3. 单机 Demo 定位：无鉴权、多租户与持久化；计量票据与签发密钥未配置环境变量时随进程重置。
4. 参考开源项目（MiroFish AGPL-3.0 / BettaFish GPL-2.0）仅借鉴设计思路，未复制任何源码。
5. 语料库「主流价值」条目为公开政策表述的脱敏引用，「表述规范」为原创整理。
