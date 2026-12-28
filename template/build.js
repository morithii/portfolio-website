/* Builds a member's website from their content file:   node template/build.js my-site.json /tmp/my-site [https://their.address/]
   Builds the editor that makes those files:           node template/build.js --editor /tmp/editor
   The styles, scripts and icons come from site/, so the design is only kept in one place */
import { cpSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOOLS, check, inspect, mentioned, unpack } from './fields.js';
import { colourStyles, favicon, iconFile, lost, page } from './render.js';

const HERE = dirname(fileURLToPath(import.meta.url)), SITE = join(HERE, '..', 'site');
const SHARED = ['styles.css', 'pages.css', 'pages.js', 'site.js', 'skills.js', 'favicon.svg', 'instrument-sans.woff2', 'FONT-LICENSE.txt'];
const iconPath = id => join(id === 'other' ? HERE : SITE, iconFile(id));
const live = readFileSync(join(SITE, 'index.html'), 'utf8');
export const parts = { symbols: live.match(/<svg hidden>.*?<\/svg>(?=\n)/s)[0], mark: live.match(/<svg class="mark".*?<\/svg>/s)[0], lost: readFileSync(join(SITE, '404.html'), 'utf8') };

/* Pictures can be inside the content file, or beside it in the same folder */
export function gather(content, folder, packed) {
  const files = unpack(packed);
  for (const name of mentioned(content)) {
    const path = resolve(folder, name);
    if (files.has(name) || !existsSync(path) || lstatSync(path).isSymbolicLink() || !realpathSync(path).startsWith(realpathSync(folder) + sep)) continue;
    const file = inspect(name, readFileSync(path));
    if (file) files.set(name, file);
  }
  return files;
}
export function kitFor(files) {
  const drawn = new Map();
  return { parts, drawn, url: name => name, size: name => [files.get(name).width, files.get(name).height], made: (name, svg) => (drawn.set(name, svg), name),
    iconData: id => `data:image/${id === 'transcoder' ? 'png' : 'svg+xml'};base64,${readFileSync(iconPath(id)).toString('base64')}` };
}
function empty(out) {
  if (existsSync(out) && readdirSync(out).length) throw new Error(`${out} already has files in it. Choose an empty folder, so nothing is overwritten`);
  mkdirSync(join(out, 'icons'), { recursive: true });
}
const write = (out, name, data) => { mkdirSync(dirname(join(out, name)), { recursive: true }); writeFileSync(join(out, name), data); };

export function build(source, out, address) {
  let content;
  try { content = JSON.parse(readFileSync(source, 'utf8')); } catch (error) { throw new Error(`The content file can’t be read: ${error.message}`); }
  const { files: packed, ...words } = content ?? {};
  if (address) words.address = address;
  const files = gather(words, dirname(resolve(source)), packed), mistakes = check(words, files);
  if (mistakes.length) throw new Error(`Please fix these first:\n${mistakes.map(m => `- ${m.says} (${m.path.map(p => typeof p === 'number' ? p + 1 : p).join(' > ')})`).join('\n')}`);
  empty(out);
  const kit = kitFor(files), html = page(words, kit);
  write(out, 'index.html', html);
  write(out, '404.html', lost(words, kit));
  for (const name of SHARED) cpSync(join(SITE, name), join(out, name));
  cpSync(join(HERE, 'member.css'), join(out, 'member.css'));
  write(out, 'colours.css', colourStyles());
  write(out, 'favicon.svg', favicon(readFileSync(join(SITE, 'favicon.svg'), 'utf8'), words));
  for (const id of Object.keys(TOOLS)) if (html.includes(`"${iconFile(id)}"`)) cpSync(iconPath(id), join(out, iconFile(id)));
  for (const name of new Set(mentioned(words))) write(out, name, files.get(name).bytes);
  for (const [name, svg] of kit.drawn) write(out, name, svg);
}

export function buildEditor(out) {
  empty(out);
  for (const name of SHARED) cpSync(join(SITE, name), join(out, name));
  for (const name of ['member.css', 'fields.js', 'draft.js', 'speech.js', 'render.js']) cpSync(join(HERE, name), join(out, name));
  for (const name of readdirSync(join(HERE, 'editor'))) cpSync(join(HERE, 'editor', name), join(out, name));
  for (const id of Object.keys(TOOLS)) cpSync(iconPath(id), join(out, iconFile(id)));
  cpSync(join(HERE, 'example', 'content.json'), join(out, 'example.json'));
  write(out, 'colours.css', colourStyles());
  write(out, 'parts.json', JSON.stringify(parts));
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [what, out, address] = process.argv.slice(2);
  try {
    if (!out) throw new Error('Use:  node template/build.js <content.json> <empty folder> [address]\n or:  node template/build.js --editor <empty folder>');
    what === '--editor' ? buildEditor(out) : build(what, out, address);
    console.log(`Done. To look at it: python3 -m http.server -d ${out} 8001`);
  } catch (error) { console.error(error.message); process.exit(1); }
}
