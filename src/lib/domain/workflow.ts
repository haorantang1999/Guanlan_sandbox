// 危机公关舆论攻防推演沙盘 — 四步闭环工作流状态机（前置条件守卫）
// 依据：PRD §1.4「先合规筑底 → 再舆论博弈 → 后定调重写 → 全链路存证计费」
// 纯函数、前后端同构，便于单测；前端据此禁用按钮并给出原因提示。

export type WorkflowAction = 'audit' | 'simulate' | 'rewrite' | 'attest' | 'retest';

export interface WorkflowSnapshot {
  busy: boolean;
  hasDraft: boolean;
  /** 一审结果存在且对应当前输入 */
  auditCurrent: boolean;
  /** 二审 3 轮遥测已完整产出 */
  simulationComplete: boolean;
  /** 二审结果对应当前输入 */
  simulationCurrent: boolean;
  /** 已产出 V2 定调稿 */
  rewriteExists: boolean;
}

export interface GuardResult {
  ok: boolean;
  reason?: string;
}

export function checkAction(action: WorkflowAction, s: WorkflowSnapshot): GuardResult {
  if (s.busy) return { ok: false, reason: '当前步骤运行中，请稍候或先中止' };
  if (!s.hasDraft) return { ok: false, reason: '请先输入或载入拟发布声明初稿（V1）' };

  switch (action) {
    case 'audit':
    case 'simulate':
      return { ok: true };
    case 'rewrite':
      return s.auditCurrent || (s.simulationComplete && s.simulationCurrent)
        ? { ok: true }
        : { ok: false, reason: '请先完成一审或二审，回应方需吸收审校硬伤 / 舆论雷点后再重写' };
    case 'attest':
      if (!s.auditCurrent) return { ok: false, reason: '一审结果缺失或已因初稿/事实修改而过期，请重新审校' };
      if (!s.simulationComplete) return { ok: false, reason: '二审推演尚未完整跑完 3 轮，无法生成压测报告存证' };
      if (!s.simulationCurrent) return { ok: false, reason: '二审结果已因初稿/事实修改而过期，请重新推演' };
      return { ok: true };
    case 'retest':
      return s.rewriteExists ? { ok: true } : { ok: false, reason: '请先完成公关定调重写（V2）' };
    default:
      return { ok: false, reason: '未知操作' };
  }
}
