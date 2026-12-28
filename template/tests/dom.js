/* Reads a page into a simple tree, so two pages can be compared without spaces or the order of attributes mattering */
const VOID = new Set(['img', 'br', 'meta', 'link', 'input', 'use', 'path', 'stop']);
const words = s => s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(n)).replace(/&(amp|lt|gt|quot);/g, (_, n) => ({ amp: '&', lt: '<', gt: '>', quot: '"' })[n]);

export function read(html) {
  const root = { tag: 'root', attrs: {}, kids: [] }, open = [root];
  for (const [, comment, end, tag, attrs, self, text] of html.matchAll(/(<!--[\s\S]*?-->|<!DOCTYPE[^>]*>)|<\/([a-z0-9]+)\s*>|<([a-z][a-z0-9]*)((?:\s+[^\s=>\/]+(?:=(?:"[^"]*"|[^\s">]+))?)*)\s*(\/?)>|([^<]+|<)/gi)) {
    if (comment) continue;
    if (text) open.at(-1).kids.push(words(text));
    else if (end) { const i = open.findLastIndex(n => n.tag === end); if (i > 0) open.length = i; }
    else {
      const node = { tag, attrs: {}, kids: [] };
      for (const [, k, a, b] of attrs.matchAll(/([^\s=]+)(?:=(?:"([^"]*)"|([^\s"]+)))?/g)) node.attrs[k] = words(a ?? b ?? '');
      open.at(-1).kids.push(node);
      if (!VOID.has(tag) && !self) open.push(node);
    }
  }
  return root;
}
export const all = (node, test = () => true) => node.kids.flatMap(k => typeof k === 'string' ? [] : [...(test(k) ? [k] : []), ...all(k, test)]);
export const byId = (node, id) => all(node, n => n.attrs.id === id)[0];
export const byTag = (node, ...tags) => all(node, n => tags.includes(n.tag));
export const plain = node => node && [node.tag, Object.entries(node.attrs).sort(([a], [b]) => a < b ? -1 : 1), node.kids.map(k => typeof k === 'string' ? k.split(/\s+/).filter(Boolean).join(' ') : plain(k)).filter(k => k.length)];
