/* Filling in the form by speaking: which questions to ask, and how to turn spoken words into answers. The editor does the listening.
   A field is asked about if it has "ask" in fields.js. Links, pictures and files are quicker to add by hand */
import { BADGES, TOOLS, TYPES } from './fields.js';

const NUMBERS = { two: '2', three: '3', fifty: '50' };
const squash = words => words.toLowerCase().replace(/[^a-z0-9]/g, '');
const SAID = new Map(Object.entries(TOOLS).filter(([id]) => id !== 'other').map(([id, name]) => [squash(name), id]));
for (const [words, id] of Object.entries({ fargate: 'fargate', ecs: 'fargate', easy2: 'ec2', eventbridges: 'eventbridge', stepfunction: 'stepfunctions', restapi: 'rest', github: 'github', githubaction: 'github', glacier: 'glacier', codepipelines: 'codepipeline',
  securityscan: 'scanning', securityscanning: 'scanning', rubyonrails: 'rails', dynamo: 'dynamodb', route503: 'route53' })) SAID.set(words, id);

/* "Cloud front, lambda and dynamo DB" becomes the ids of those tools, in order */
export function toolsIn(words) {
  const said = words.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).map(w => NUMBERS[w] || w), found = [];
  for (let i = 0; i < said.length; i++) for (let n = Math.min(4, said.length - i); n; n--) {
    const id = SAID.get(said.slice(i, i + n).join(''));
    if (id) { if (!found.includes(id)) found.push(id); i += n - 1; break; }
  }
  return found;
}
const typesIn = words => TYPES.filter(t => new RegExp(`\\b${t.replace(/s$/, '')}`, 'i').test(words));

/* Tidies what was heard. Short answers lose a start such as "my name is", and the full stop some browsers add */
export function heard(words, f) {
  let said = words.replace(/\s*\bfull stop\b/gi, '.').replace(/\s+/g, ' ').trim();
  if (f.max <= 60) said = said.replace(/^(my name is|my name's|i['’]?m called|i work as an?|i['’]?m based in|i am based in|i['’]?m an?|i am an?|i['’]?m|i am|it['’]?s called|it is called)\s+(?=\S)/i, '');
  if (f.max <= 90) said = said.replace(/\.$/, '');
  return said.charAt(0).toUpperCase() + said.slice(1);
}
export const command = words => ({ next: 'next', 'next question': 'next', skip: 'next', 'skip this': 'next', 'go back': 'back' })[words.toLowerCase().replace(/[^a-z ]/g, '').trim()];

/* What can be chosen instead of written, as [value, words] */
export const choices = step => step.kind === 'badge' ? Object.entries(BADGES) : ['yes', 'add'].includes(step.kind) ? [[true, 'Yes'], [false, 'No']] : null;
export function chosen(words, step) {
  if (step.kind === 'badge') return Object.entries(BADGES).find(([, name]) => new RegExp(`\\b${name}`, 'i').test(words))?.[0];
  return /^\W*(yes|yeah|yep|sure|ok)\b/i.test(words) ? true : /^\W*(no|nope|nah)\b/i.test(words) ? false : undefined;
}

/* What an answer puts in the form: a list of [path, value] */
export function answer(step, words) {
  const { kind, path, f } = step, said = words.trim() || undefined;
  if (kind === 'tools') { const all = toolsIn(words).slice(0, f.most).map(icon => ({ icon, name: TOOLS[icon] })); return [[path, all.length ? all : undefined]]; }
  if (kind === 'types') { const all = typesIn(words); return [[path, all.length ? all : undefined]]; }
  if (kind === 'tool') { const [icon] = toolsIn(words); return [[path, said && (icon || 'other')], [[...path.slice(0, -1), 'name'], icon ? TOOLS[icon] : said]]; }
  return [[path, said]];
}
/* What's already in the form, as words */
export function written(step, get) {
  const v = get(step.path);
  if (step.kind === 'tools') return (v || []).map(t => t.name || TOOLS[t.icon]).filter(Boolean).join(', ');
  if (step.kind === 'types') return (v || []).join(', ');
  if (step.kind === 'tool') return get([...step.path.slice(0, -1), 'name']) || '';
  return typeof v === 'string' ? v : '';
}

/* The questions for one part of the site. Only what's still empty, unless again is true */
export function questions(fields, path, get, again) {
  return Object.entries(fields).flatMap(([k, f]) => {
    const here = [...path, k], v = get(here), empty = v === undefined || v.length === 0;
    if (!f.ask || f.hidden) return [];
    if (f.kind === 'lines') return empty || again ? [line(f, here, v?.length || 0)] : [];
    if (f.kind === 'list' && !f.rows) return listed(f, here, get, again);
    return empty || again ? [{ kind: f.kind === 'list' ? 'tools' : f.kind, f, path: here, ask: f.ask }] : [];
  });
}
/* One line at a time, then "Anything else?" until there isn't */
export const line = (f, path, n) => ({ kind: 'line', f, path: [...path, n], ask: n ? 'Anything else?' : f.ask });
export function listed(f, path, get, again) {
  const all = get(path) || [];
  return [...all.flatMap((_, i) => questions(f.fields, [...path, i], get, again)), ...all.length < f.most ? [{ kind: 'add', f, path, ask: all.length ? `Do you want to add another ${f.one}?` : f.ask }] : []];
}
