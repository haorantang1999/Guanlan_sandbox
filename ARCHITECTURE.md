# 危机公关「红蓝对抗」推演沙盘 — 架构说明

> 参赛作品 · 第二届全国人工智能应用创新大赛 · 人民数据 OPC 创业专项赛
> 命题方向：社会治理与企业服务 → 子命题「公共事件研判、企业声誉风险与公众沟通」

---

## 1. 系统架构总览

```
┌─────────────────────────────────────────────────────────────┐
│                    前端指挥舱（components/*）                  │
│  输入编辑 · 吵架沙盘渲染 · 可信底座展示 · 上帝视角交互          │
└───────────────────────────┬─────────────────────────────────┘
                            │ SSE 流式推送
┌───────────────────────────▼─────────────────────────────────┐
│               流式编排层（app/api/*/route.ts）                │
│  Sandbox Orchestrator 状态机 · 三引擎调度 · 并发编排           │
└───┬───────────────┬───────────────┬───────────────┬─────────┘
    │               │               │               │
┌───▼─────┐  ┌──────▼──────┐  ┌─────▼──────┐  ┌─────▼──────────┐
│ LLM 能力层│  │ 轻量知识库   │  │ 可信中间件  │  │  状态中枢      │
│ lib/llm/*│  │ lib/rag/*   │  │lib/blockchain│ │ store/*        │
│ 人设·Prompt│ │ data/*.json │  │ 三审哈希链   │  │ Zustand        │
└──────────┘  └─────────────┘  │ 词元电表    │  └────────────────┘
                               └─────────────┘
```

## 2. 四步工作流闭环

```
用户输入[事实清单 + 初稿]
  → Step1 左脑审校  (audit route + 法规/主流语料 RAG)  → AuditResult
  → Step2 右脑推演  (simulate route + 6 蓝军 3 轮并发)  → 评论流 + 爆雷率
  → [可选] 上帝视角注入突发变量                        → 爆雷率跳变
  → Step3 红军重写  (rewrite route + 主流语料 RAG)      → V2 稿
  → Step4 存证计费  (attest route + peopleChainMock)    → 哈希链回执 + 词元账单
```

## 3. 目录结构

```
guanlan-sandbox/
├── src/
│   ├── types/sandbox.ts            # 核心数据结构（强类型契约）✅
│   ├── lib/
│   │   ├── llm/
│   │   │   ├── client.ts           # LLM 客户端封装（OpenAI 兼容）✅
│   │   │   ├── personas.ts         # 六大网民人设 + 中式舆论机制 ✅
│   │   │   └── prompts.ts          # 三引擎 Prompt 正文 ✅
│   │   ├── rag/matcher.ts          # 轻量语料检索（确定性）✅
│   │   └── blockchain/peopleChainMock.ts  # 三审哈希链 + 词元电表 ✅
│   ├── app/                        # Next.js 页面 + API 路由 ⏳ 待开发
│   │   ├── api/{audit,simulate,rewrite,attest}/route.ts
│   │   └── page.tsx
│   ├── components/                 # 前端指挥舱 ⏳ 待开发
│   └── store/useSandboxStore.ts    # Zustand 状态 ⏳ 待开发
├── data/
│   ├── mainstream_corpus.json      # 主流价值语料库 ✅
│   ├── taboo_words.json            # 雷区措辞词典 ✅
│   └── demo_presets.ts             # 3 套演示剧本 ✅
├── scripts/smoke.mjs               # 冒烟测试 ✅
├── package.json / tsconfig.json / next.config.mjs / .env.example ✅
└── ARCHITECTURE.md                 # 本文档 ✅
```

## 4. 7 天单兵 Vibe Coding 冲刺排期

| 天数 | 任务 | 交付物 |
| :--- | :--- | :--- |
| D1 | 项目脚手架 + 数据结构 + 数据文件（本仓库已完成的骨架） | 可 `npm run dev` 空壳 |
| D2 | 左脑审校 API + 前端输入编辑组件 | 审校可跑通 |
| D3 | 右脑推演 API（导演编排 + 并发 + SSE） | 评论流可跑通 |
| D4 | 中央「吵架」视效（感染星图/盖楼互撕/狙击标靶/DEFCON 警报/红绿逆转） | 视效就绪 |
| D5 | 红军重写 API + 二次复测 + 三审存证/词元电表前端 | 全链路闭环 |
| D6 | 3 套剧本打磨 + `?mode=stage_replay` 回放 + 稳定性 | 演示稳定 |
| D7 | 3 分钟路演脚本 + 录屏 + 提交材料 | 可提交 |

## 5. 运行方式

```bash
cd guanlan-sandbox
cp .env.example .env          # 填写 LLM_API_KEY
npm install
npm run dev                   # http://localhost:3000
npm run smoke                 # 冒烟测试（无需 key / 无需 install）
```

## 6. 已知限制（诚实声明）

1. **区块链存证为单机 crypto 模拟**，非真实人民链上链。架构层已预留 `attestViaPeopleChain` 对接接口，实际接入需以人民数据官方 OpenAPI 文档为准。
2. **推演为 LLM 拟真**，无真实舆情数据源，定位为「事前压力测试/推演沙盘」，非舆情监测系统。
3. 参考开源项目（MiroFish AGPL-3.0 / BettaFish GPL-2.0）仅借鉴设计思路，未复制任何源码。
4. 语料库中「主流价值」条目为公开政策表述的脱敏引用，「表述规范」为原创整理，未抓取版权内容。
