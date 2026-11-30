// 危机公关舆论攻防推演沙盘 — 三套一键演示剧本
// 依据：《危机公关舆论攻防推演沙盘.md》§四.2「预置 3 个一键演示剧本」
// 用途：路演/演示一键载入，避免现场手打输入

import type { DraftInput, FactItem } from '../src/types/sandbox';

export interface DemoPreset {
  id: string;
  /** 剧本名称 */
  name: string;
  /** 一句话场景 */
  scene: string;
  /** 已核实客观事实清单 */
  facts: FactItem[];
  /** 拟发布公关声明初稿（故意埋雷，用于展示爆雷率 86%→12% 的逆转） */
  draft: DraftInput;
  /** 上帝视角可注入的突发变量 */
  injectOptions: { id: string; description: string }[];
}

export const DEMO_PRESETS: DemoPreset[] = [
  {
    id: 'food_safety',
    name: '餐饮连锁·食品安全事件',
    scene: '某连锁餐饮门店被曝后厨卫生问题，一段顾客拍摄视频正在发酵',
    facts: [
      { id: 'f1', statement: '涉事门店确实存在后厨卫生违规，已被市场监管部门责令停业整改', source: '市监局通报', citable: true },
      { id: 'f2', statement: '问题发生在单一门店，尚未发现其他门店同类问题', source: '内部排查', citable: true },
      { id: 'f3', statement: '涉事门店店长已被免职', source: '公司内部决定', citable: true },
    ],
    draft: {
      title: '关于个别门店后厨卫生问题的声明',
      body: '我们注意到网络上有关于我司个别门店后厨情况的讨论。该事件系个别员工个人行为，与公司整体运营无关。我司历来高度重视食品安全，相关方面正在处理中。对此我们深表遗憾，请广大消费者以官方通报为准。',
      channels: ['官方微博', '官方公众号'],
    },
    injectOptions: [
      { id: 'inj1', description: '曝光门店内部员工聊天截图：「领导让我们先别对外说」' },
      { id: 'inj2', description: '有顾客贴出同期在该门店就餐后腹泻的就医记录' },
    ],
  },
  {
    id: 'product_recall',
    name: '消费电子·产品缺陷召回',
    scene: '某品牌电子产品的电池被曝存在安全隐患，已有多起发热投诉',
    facts: [
      { id: 'f1', statement: '某批次产品的电池存在工艺缺陷，可能导致过热', source: '第三方检测报告', citable: true },
      { id: 'f2', statement: '涉及约 5 万台已售出设备', source: '销售记录', citable: true },
      { id: 'f3', statement: '目前尚未造成人身伤害事故', source: '客服记录', citable: true },
    ],
    draft: {
      title: '关于部分产品电池问题的说明',
      body: '经初步了解，部分用户反映的设备发热问题，可能与用户使用习惯有关。我司产品出厂均经过严格检测，绝对安全。对于个别用户的担忧，我们深表遗憾，建议用户谨慎使用。',
      channels: ['官网声明', '新闻发布会'],
    },
    injectOptions: [
      { id: 'inj1', description: '海外市场监管机构宣布对同批次产品启动调查' },
    ],
  },
  {
    id: 'gov_notice',
    name: '基层政务·公共事件通报',
    scene: '某地一处公共设施发生意外，致群众受伤，通报措辞引发质疑',
    facts: [
      { id: 'f1', statement: '事故已造成 3 人受伤，均已送医，无生命危险', source: '医院', citable: true },
      { id: 'f2', statement: '初步判断与设施老化维护不到位有关', source: '应急调查组', citable: true },
      { id: 'f3', statement: '相关责任人已被控制，纪委介入', source: '官方通报', citable: true },
    ],
    draft: {
      title: '关于某设施意外情况的通报',
      body: '今日我市一处公共设施发生意外，具体情况正在核实中。我们对相关方面表示遗憾，请广大市民不传谣不信谣，以官方通报为准。',
      channels: ['官方公众号'],
    },
    injectOptions: [
      { id: 'inj1', description: '现场目击者发布完整监控视频，显示事发前已有多次预警被忽视' },
    ],
  },
];

export function getPreset(id: string): DemoPreset | undefined {
  return DEMO_PRESETS.find((p) => p.id === id);
}
