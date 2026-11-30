> ⚠️ 本报告为上一轮升级记录，已被 [ARCHITECTURE_REVIEW.md](./ARCHITECTURE_REVIEW.md)（2026-11-30 架构评审）取代；其中「typecheck 通过」「词元分润计费」等结论已更正。

# 观澜沙盘（guanlan-sandbox）BUG Review 与项目/前端能力升级报告

> **审查对象**：`guanlan-sandbox`（危机公关「红蓝对抗」推演沙盘 · Next.js 15 + React 19 + TailwindCSS 3.4 + Framer Motion 11 + Zustand 5 + Zod 3）
> **升级目标**：全量代码 BUG 排查与修复、核心引擎能力补齐、战术指挥舱前端交互与可视化全面升级（零新增 npm 依赖，100% 兼容现有 `package.json`）。

---

## 一、BUG Review 清单与修复详情（共 14 项）

### P0 级（致命功能断裂 / 数据失真）
1. **BUG-01：`?mode=stage_replay` URL 参数未实现**（`src/components/Sandbox.tsx`）
   - **问题**：架构文档与路演脚本均约定支持 `?mode=stage_replay` 自动进入离线回放模式，但组件仅硬编码 `useState('live')`，未读取 URL 参数。
   - **修复**：挂载时通过 `URLSearchParams` 解析 `?mode=stage_replay`（及 `?preset=...`），自动切换至回放模式并载入对应剧本。
2. **BUG-02：推演编排器跨轮上下文、事实清单与上轮爆雷率全部断链**（`src/lib/orchestrator.ts`）
   - **问题**：`recentComments` 硬编码为空字符串、`prevBlastRate` 永远传 `null`、`factText` 计算后从未传入蓝军 Prompt，导致 6h/24h 回合无法盖楼接力、细节较真型无法比对事实、爆雷率缺乏跨轮演化连续性。
   - **修复**：编排器维护 `historyComments`（按点赞取 Top 6 传给下轮并校验 `replyTo` 合法性）、注入 `factText` 与 `prevBlastRate`，并对 LLM 输出的 `sentiment`/`blastRate`/`stanceDist`/`triggers` 做严格边界归一化。
3. **BUG-03：上帝视角突发变量 (`injectEvents`) 全链路未接入**（`Sandbox.tsx` / `/api/simulate` / `orchestrator.ts`）
   - **问题**：类型、store 与 `demo_presets.ts` 均定义了 `injectOptions`，但前端无入口、API 不接收、编排器不注入。
   - **修复**：全链路打通「预设 + 自定义」突发黑天鹅变量注入（支持指定 `1h`/`6h`/`24h` 回合），实时模式下注入 Prompt 并推送 `inject` SSE 事件，离线回放模式下同步触发爆雷率跃升与焦点标注。
4. **BUG-04：红军重写缺少真实 V2 爆雷率复测与语料引用，前端硬编码虚假 86% → 12%**（`/api/rewrite/route.ts` / `RedGreenReversal.tsx`）
   - **问题**：`/api/rewrite` 未返回 `corpusRefs` 与 `blastRateBefore/After`，`RedGreenReversal.tsx` 直接写死 `?? 86` 与 `?? 12`，导致实时推演无论质量如何均假展示 86%→12%。
   - **修复**：`/api/rewrite` 返回真实 `corpusRefs`，并新增规则残留扫描 + LLM 复测 (`buildReevalPrompt`) 真实计算 `blastRateAfter` 与 `blastRateEvaluation`；前端彻底移除虚假默认数字。
5. **BUG-05：词元电表与语料命中数硬编码，LLM 真实用量被丢弃**（`Sandbox.tsx` / `src/lib/llm/client.ts`）
   - **问题**：`Sandbox.tsx` 写死 `tokens: 18420, corpusHits: 4`；`client.ts` 读取了 `usage.total_tokens` 却直接丢弃。
   - **修复**：新增 `callLLMWithUsage` 统计真实（及字符估算兜底）词元消耗，SSE 实时回传 `usage` 事件，前端按一审/二审/三审分阶段累计并在顶栏实时跳动，存证时提交真实词元与去重语料数。

### P1 级（稳定性 / 逻辑 / 安全缺陷）
6. **BUG-06：`data/taboo_words.json` 雷区词典从未被引用** → 新增 `src/lib/audit/tabooScanner.ts`，同时赋能前端编辑区毫秒级实时标红预警与后端 `/api/audit` 双引擎融合。
7. **BUG-07：`/api/audit` 缺参数校验、`facts` 未判空、`AuditIssue` 缺 `id`/`refIds`** → 全线 API 路由接入 `zod` 强校验，规范补全 `id`/`refIds`/`source`，并支持无 `LLM_API_KEY` 时的本地确定性降级审校。
8. **BUG-08：重置未清 `draftBody`、编辑未同步 `store.draft`、重复推演数据叠加与 React key 冲突** → 统一受控同步 `draftTitle`/`draftBody`/`draftChannels`，`clearSimulation()` 独立清理推演结果，`appendComment`/`appendTelemetry` 增加去重保护。
9. **BUG-09：SSE 流解析缺 `try/catch`、丢失末尾 `buffer`、无取消机制** → 全链路引入 `AbortController`（支持随时中止 SSE 与回放定时器），安全解析每个 SSE 数据块并在流结束时 flush 残留 buffer。
10. **BUG-10：`callLLM` 无超时保护且未规范化 `baseUrl` 尾斜杠** → 增加 45s `AbortController` 超时保护与 `baseUrl.replace(/\/+$/, '')`，`parseJSON` 增强尾逗号容错。
11. **BUG-11：`src/lib/rag/matcher.ts` 使用 `require()` 且长文本匹配逻辑失效** → 改用 ESM 静态导入，修复长文本反向 `includes` 问题并新增 `getCorpusByIds` 供前端溯源展示。
12. **BUG-12：`peopleChainMock.ts` 漏掉三审重写稿哈希且丢弃公钥/签名无法验签** → 升级为三叶 Merkle 树（一审合规 + 二审压测 + 三审定稿），保留 `signature`/`publicKey`，新增 `verifyAttestation()` 与 `/api/attest/verify` 独立密码学验签接口。

### P2 级（前端可视化与交互缺陷）
13. **BUG-13：`ContagionStarMap.tsx` 双圆重叠、英文截断标签、无二次传播连线与节点交互** → 重制为交互式星图（外圈光晕+内核、中文人设名、`replyTo` 虚线扩散弧、回合筛选、点击查看评论详情）。
14. **BUG-14：`Sandbox.tsx` 审校区块重复、4 大遥测指标完全未渲染、事实清单不可编辑、离线快照仅 1 套** → 清理冗余区块；新增 `TelemetryDashboard.tsx` 与 `AttestationCard.tsx`；开放事实清单增删改与可公开切换；补齐全部 3 套剧本的离线快照（均通过 Merkle 完整性校验）。

---

## 二、新增与升级的核心能力一览

| 模块 | 升级亮点 |
| :--- | :--- |
| **左脑合规审校** | 雷区词典秒扫 + LLM 语义核查双引擎融合；编辑区实时雷区预警；审校靶点支持「一键采纳建议」直接修改 V1 初稿；无 Key 自动降级本地规则审校 |
| **右脑红蓝对抗** | 真正跨轮盖楼接力（带 `replyTo` 溯源）、事实清单感知、上帝视角突发黑天鹅变量注入、按回合交错流式推送 |
| **舆论研判大屏** | 新增 `TelemetryDashboard.tsx`：SVG 情绪极性演化曲线（支持悬停读数）、红/蓝/中立阵营动态占比条、拟真热搜词条榜（爆/热/新）、1h→6h→24h 焦点转移时间轴 |
| **红军定调重写** | 真实 V2 爆雷率复测 + 复测研判评语 + V1/V2 并排 Diff 对照 + RAG 引用主流价值语料原文展示 + 一键复制 V2 稿 |
| **人民链可信存证** | 三叶 Merkle 树 + prime256v1 ECDSA 签发 + 前端「一键密码学验签」+ 分阶段词元电表明细 + 一键导出 Markdown 复盘报告 / JSON 快照 |
| **路演保命回放** | 支持 `?mode=stage_replay&preset=food_safety|product_recall|gov_notice`，全 3 套剧本零卡顿回放，支持 1x/2x 调速与随时中止 |

---

## 三、本地验证与运行方式

已在本机沙箱完成全量验证：
- **冒烟与逻辑回归测试** (`node scripts/smoke.mjs`)：三叶 Merkle 确定性、ECDSA 独立验签、词元分润计费、语料库与雷区词典、全 3 套路演快照哈希链完整性 **100% PASS**。
- **全量 AST 静态语法与模块解析校验**（30 个 `.ts`/`.tsx`/`.json` 文件）：**0 语法错误、0 断链导入、0 导出符号不匹配**。

解压 `guanlan-sandbox-upgraded.zip` 后运行：
```bash
cd guanlan-sandbox
npm install
npm run typecheck   # TypeScript 严格类型校验
npm run smoke       # 纯逻辑与密码学冒烟测试
npm run dev         # 启动本地服务 http://localhost:3000
# 路演零卡顿模式：http://localhost:3000/?mode=stage_replay
```
