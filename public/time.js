// 时区计算：全部基于 Intl，不依赖任何库。
export const browserZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

export function validZone(tz) {
  try { new Intl.DateTimeFormat('en', { timeZone: tz }); return true; } catch { return false; }
}

const cache = new Map();
function dateKey(tz, t) {
  let f = cache.get(tz);
  if (!f) cache.set(tz, f = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }));
  return f.format(t);
}

// 二分查找日期翻页的瞬间。夏令时切换日（23 或 25 小时）、
// 以及午夜本身被跳过的时区，都能得到正确结果。
function boundary(tz, inside, outside) {
  const key = dateKey(tz, inside);
  while (Math.abs(outside - inside) > 1) {
    const mid = Math.floor((inside + outside) / 2);
    if (dateKey(tz, mid) === key) inside = mid; else outside = mid;
  }
  return Math.max(inside, outside);
}

export function dayBounds(tz, now) {
  const span = 26 * 3600e3;
  return { start: boundary(tz, now, now - span), end: boundary(tz, now, now + span) };
}
