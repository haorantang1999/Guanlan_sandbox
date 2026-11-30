// 输入规模上限（前后端共享）：防止超长输入导致 Prompt 成本失控（PRD §1.5「成本」）
// 独立成文件，避免前端为读取常量而打包 zod。

export const LIMITS = {
  draftTitle: 120,
  draftBody: 3000,
  facts: 30,
  factStatement: 400,
  factSource: 60,
  injectEvents: 6,
  injectDescription: 200,
  comments: 60,
  signer: 40,
} as const;
