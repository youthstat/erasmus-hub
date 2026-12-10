const PALETTE = ['bg-sun text-ink', 'bg-cobalt text-white', 'bg-neon text-ink', 'bg-hot text-white'];
export function categoryColor(name = '') {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) % 997;
  return PALETTE[h % PALETTE.length];
}

export function pointsBadgeColor(categoryName = '', preferred = 'bg-neon') {
  const catCls = categoryColor(categoryName);
  if (catCls.includes(preferred)) {
    return preferred === 'bg-sun' ? 'bg-neon text-ink' : 'bg-sun text-ink';
  }
  return `${preferred} text-ink`;
}
