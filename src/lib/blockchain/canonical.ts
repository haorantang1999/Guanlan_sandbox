// 规范化 JSON 序列化（键名递归排序、剔除 undefined），保证同一内容在任何端序列化结果字节一致。
// 存证哈希必须基于规范化序列化，否则前端对象键顺序变化即会导致哈希不一致、验签误判。

export function canonicalJSON(value: unknown): string {
  return JSON.stringify(normalize(value));
}

function normalize(value: unknown): unknown {
  if (value === null || typeof value !== 'object') {
    return typeof value === 'number' && !Number.isFinite(value) ? null : value;
  }
  if (Array.isArray(value)) {
    return value.map((v) => (v === undefined ? null : normalize(v)));
  }
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(value as Record<string, unknown>).sort()) {
    const v = (value as Record<string, unknown>)[key];
    if (v !== undefined) out[key] = normalize(v);
  }
  return out;
}
