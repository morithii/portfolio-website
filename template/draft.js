/* Unfinished sites. clean() tidies what someone has typed so far, and complete() fills the gaps with examples, so the preview always works */
import { BADGES, COLOURS, FIELDS, LINK, TOOLS, TYPES, isFile } from './fields.js';

const plain = o => typeof o === 'object' && o !== null && !Array.isArray(o);
const tidy = words => words.replace(/[\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]+/g, ' ').replace(/ {2,}/g, ' ').trim();
/* People often leave out the start of a link */
export const fullLink = words => /^[a-z0-9-]+(\.[a-z0-9-]+)+(\/|$)/i.test(words) ? 'https://' + words : words.replace(/^http:\/\//i, 'https://');
const slug = words => words.normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 24);

/* Keeps only what the template uses. Items stay in the same places, so a mistake found here points at the right box in the form */
export function clean(draft) {
  const group = (o, fields) => {
    const out = {};
    for (const [k, f] of Object.entries(fields)) {
      const v = one(plain(o) && Object.hasOwn(o, k) ? o[k] : undefined, f);
      if (v !== undefined) out[k] = v;
    }
    return out;
  };
  const one = (v, f) => {
    if (f.kind === 'group') return f.need || plain(v) ? group(v, f.fields) : undefined;
    if (f.kind === 'yes') return typeof v === 'boolean' && v !== !!f.normally ? v : undefined;
    if (f.kind === 'list') return Array.isArray(v) && v.length ? v.map(o => group(o, f.fields)) : undefined;
    if (f.kind === 'lines') { const all = Array.isArray(v) ? v.filter(x => typeof x === 'string').map(tidy).filter(Boolean) : []; return all.length ? all : undefined; }
    if (f.kind === 'types') { const all = Array.isArray(v) ? TYPES.filter(t => v.includes(t)) : []; return all.length ? all : undefined; }
    const words = typeof v === 'string' && tidy(v) || undefined;
    return words && f.kind === 'link' ? fullLink(words) : words;
  };
  const c = group(draft, FIELDS);
  // Each project and job gets a short name for its address, made from its title
  for (const [key, from] of [['projects', 'title'], ['experience', 'company']]) {
    const used = new Set();
    for (const o of c[key] || []) if (/^[a-z0-9]{1,30}$/.test(o.id) && !used.has(o.id)) used.add(o.id); else delete o.id;
    for (const o of c[key] || []) if (!o.id) {
      const start = slug(o[from] || '') || key.slice(0, 7);
      let id = start;
      for (let n = 2; used.has(id); n++) id = start + n;
      used.add(o.id = id);
    }
  }
  for (const r of c.experience || []) if (r.see_also && !c.experience.some(x => x.id === r.see_also.id)) delete r.see_also;
  return c;
}

/* A whole site to look at, whatever is missing. Links and files that aren't right are left out */
export function complete(cleaned, files = new Map()) {
  const group = (o, fields) => {
    const out = {};
    for (const [k, f] of Object.entries(fields)) {
      const v = one(o?.[k], f);
      if (v !== undefined) out[k] = v;
    }
    if (fields.icon?.kind === 'tool' && !out.name) out.name = TOOLS[out.icon];
    return out;
  };
  const one = (v, f) => {
    if (f.kind === 'group') return v || f.need ? group(v, f.fields) : undefined;
    if (f.kind === 'list') return v?.slice(0, f.most).map(o => group(o, f.fields));
    if (f.kind === 'tool') return Object.hasOwn(TOOLS, v || '') ? v : 'other';
    if (f.kind === 'badge') return Object.hasOwn(BADGES, v || '') ? v : 'study';
    if (f.kind === 'colours') return Object.hasOwn(COLOURS, v || '') ? v : undefined;
    if (f.kind === 'picture' || f.kind === 'document') return isFile(v) && files.has(v) ? v : undefined;
    if (f.kind === 'link') return LINK.test(v || '') ? v : f.example;
    return v ?? (f.need && f.example ? f.kind === 'lines' ? [f.example] : f.example : undefined);
  };
  return group(cleaned, FIELDS);
}
