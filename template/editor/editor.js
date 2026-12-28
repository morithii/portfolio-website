/* The portfolio editor. The form is drawn from FIELDS, and the preview is the real site, made by the same code that builds it.
   Nothing is sent anywhere: the work stays in this browser until its owner downloads it. The one exception is speaking, where the browser may use its maker's speech service */
import { BADGES, BIGGEST, COLOURS, FIELDS, LINK, TOOLS, TYPES, check, mentioned, unpack } from './fields.js';
import { clean, complete, fullLink } from './draft.js';
import { iconFile, page } from './render.js';
import { answer, choices, chosen, command, heard, line, listed, questions, written } from './speech.js';

const $ = id => document.getElementById(id);
const PAGE = { person: 'home', projects: 'projects', experience: 'experience', skills: 'skills', certificates: 'certificates', personal: 'hobbies', contact: 'contact', look: '' };          // colours don't have a page of their own
const SECTIONS = Object.keys(PAGE);
let draft = {}, files = new Map(), section = 'person', opened = new Set(), before, shown = complete(clean({}));

const h = (tag, set = {}, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(set)) if (v !== undefined && v !== false) k in el && k !== 'list' ? el[k] = v : el.setAttribute(k, v);
  el.append(...kids.flat().filter(k => k || k === 0));
  return el;
};
const at = path => path.reduce((o, k) => o?.[k], draft);
const put = (path, value) => {
  let o = draft;
  path.slice(0, -1).forEach((k, i) => { o = o[k] ??= typeof path[i + 1] === 'number' ? [] : {}; });
  if (value === undefined) delete o[path.at(-1)]; else o[path.at(-1)] = value;
};
const key = path => path.join('.');

/* ---------- Saving, in this browser only ---------- */
const store = (mode, act) => new Promise((yes, no) => {
  const ask = indexedDB.open('portfolio', 1);
  ask.onupgradeneeded = () => ask.result.createObjectStore('work');
  ask.onerror = () => no(ask.error);
  ask.onsuccess = () => {
    const go = ask.result.transaction('work', mode), got = act(go.objectStore('work'));
    go.oncomplete = () => { ask.result.close(); yes(got.result); };
    go.onerror = go.onabort = () => { ask.result.close(); no(go.error); };
  };
});
const packed = content => Object.fromEntries([...new Set(mentioned(content))].filter(n => files.has(n)).map(n => [n, files.get(n).url]));
let waiting;
async function save() {
  clearTimeout(waiting); waiting = 0;
  try { await store('readwrite', s => s.put({ draft, files: packed(draft) }, 'mine')); $('saved').textContent = 'Saved in this browser'; $('saved').className = ''; }
  catch { $('saved').textContent = 'Can’t save here. Download a copy before you leave'; $('saved').className = 'bad'; }
}
function changed() {
  $('saved').textContent = 'Saving…';
  clearTimeout(waiting);
  waiting = setTimeout(() => { save(); preview(); }, 350);
}
addEventListener('visibilitychange', () => { if (document.hidden && waiting) save(); });

/* ---------- The preview ---------- */
const icons = {};
let parts, size = 1280, frame, coming, typing;
const kit = {
  url: name => files.get(name).url, size: name => [files.get(name).width, files.get(name).height],
  made: (name, svg) => 'data:image/svg+xml,' + encodeURIComponent(svg), iconData: id => icons[id], get parts() { return parts; },
};
window.previewPage = () => page(shown, kit).replace('</head>', '<link rel="stylesheet" href="preview.css"></head>');

/* The page that matches the part being edited: #projects-shop while the shop project is open */
function wanted() {
  if (section === 'look') return frame?.contentWindow.location.hash.slice(1) || 'home';      // stay on the page being looked at
  const list = shown[section], i = [...opened].map(k => k.split('.')).find(k => k[0] === section && k.length === 2)?.[1];
  if (section !== 'person' && section !== 'contact' && !list?.length) return 'home';
  return PAGE[section] + (['projects', 'experience'].includes(section) && list[i] ? '-' + list[i].id : '');
}
function fit() {
  const { clientWidth: w, clientHeight: tall } = $('stage'), small = innerWidth <= 900, wide = small ? w : size, scale = Math.min(1, w / wide);
  for (const f of $('stage').children) Object.assign(f.style, { width: wide + 'px', height: tall / scale + 'px', transform: `scale(${scale})`, left: (w - wide * scale) / 2 + 'px' });
}
function preview() {
  shown = complete(clean(draft), files);
  coming?.remove();
  coming = h('iframe', { title: 'Your site', src: 'preview.html#' + wanted() });
  $('stage').append(coming);
  fit();
}
/* The new page is ready, so swap it for the old one. The old one stays until now, so nothing flashes */
window.previewReady = win => {
  if (win !== coming?.contentWindow) return;
  const top = frame?.contentWindow.location.hash === win.location.hash ? frame.contentWindow.scrollY : 0;
  listen(win);
  win.scrollTo(0, top);
  coming.classList.add('on');
  frame?.remove(); frame = coming; coming = null;
  follow();
};
/* Show the part being edited */
function follow() {
  if (!frame || coming) return;
  const to = '#' + wanted();
  if (frame.contentWindow.location.hash !== to) typing = document.activeElement, frame.contentWindow.location.hash = to;
  if (section === 'skills') {
    const [, i, , n] = [...opened].filter(k => k.startsWith('skills.')).sort((a, b) => b.length - a.length)[0]?.split('.') || [];
    const name = shown.skills?.[i]?.area, tab = name && [...frame.contentDocument.querySelectorAll('.areas button')].find(b => b.textContent === name);
    tab?.click();
    if (tab && n) frame.contentDocument.getElementById(tab.getAttribute('aria-controls')).children[n]?.click();
  }
}
/* Selecting something in the preview opens it in the form */
function listen(win) {
  let theirs = false;
  win.addEventListener('click', e => {
    theirs = e.isTrusted || theirs;
    if (!e.isTrusted) return;
    if (e.target.closest('.ring')) return go(['person', 'photo']);
    if (e.target.closest('a, button, form, summary') && !e.target.closest('.kit, .plate')) return;
    const el = e.target.closest('h1, h2, h3, h4, p, li, b, small, .kit button, .plate') || e.target, path = find(el.closest('.plate') ? '' : e.target.textContent.trim()) || find(el.textContent.trim());
    if (path) go(path);
  });
  win.addEventListener('pagechange', () => {
    if (!theirs) return typing?.focus({ preventScroll: true });          // a new page takes the focus, so give it back to the form
    theirs = false;
    if (section === 'look') return;
    const [name, id] = win.location.hash.slice(1).split('-'), to = SECTIONS.find(s => PAGE[s] === name);
    if (!to) return;
    const i = id ? shown[to].findIndex(o => o.id === id) : -1;
    hush();
    section = to;
    opened = new Set(i < 0 ? [] : [`${to}.${i}`]);
    draw();
  });
}
function find(words) {
  if (words.length < 2 || words.length > 500) return;
  const all = [], walk = (v, path) => typeof v === 'string' ? all.push([v, path]) : v && Object.entries(v).forEach(([k, x]) => walk(x, [...path, Array.isArray(v) ? +k : k]));
  const [on, id] = wanted().split('-'), here = SECTIONS.find(s => PAGE[s] === on), i = id ? shown[here].findIndex(o => o.id === id) : -1;
  for (const s of SECTIONS) if (s !== 'look') walk(shown[s], [s]);
  const near = p => (p[0] === here) * 2 + (p[1] === i);
  const fits = all.filter(([v, p]) => p.at(-1) !== 'id' && (v === words || v.length > 3 && words.includes(v)));
  return fits.sort(([a, p], [b, q]) => (b === words) - (a === words) || near(q) - near(p) || b.length - a.length)[0]?.[1];
}

/* ---------- The form ---------- */
/* What's wrong with something already typed. Things that are only missing wait until Finish */
function wrong(value, f) {
  const words = Array.isArray(value) ? value : [value || ''], long = f.max && words.map(w => w.trim()).find(w => w.length > f.max);
  if (long) return `This is ${long.length} characters, and ${f.max} is the most that fits.`;
  if (f.kind === 'link' && value?.trim() && !LINK.test(fullLink(value.trim()))) return 'This should be a full link that starts with https://';
  if (words.some(w => /\S+@\S+\.\S+/.test(w) || f.kind !== 'link' && /(\+|\b0)(\d[\s-]?){9,}/.test(w))) return 'This looks like a private contact detail. Your site is public, so think about leaving it out.';
}
function box(f, path) {
  const id = 'f-' + key(path), many = f.kind === 'lines', value = at(path), hint = h('p', { className: 'hint', id: id + '-hint' }, f.hint || ''), bad = h('p', { className: 'wrong', id: id + '-bad' });
  const el = h(many || f.max > 90 && f.kind === 'text' ? 'textarea' : 'input', { id, value: many ? (value || []).join('\n') : value || '', placeholder: f.starts || '', 'aria-describedby': `${hint.id} ${bad.id}` });
  const look = () => { const says = wrong(at(path), f); bad.textContent = says || ''; el.setAttribute('aria-invalid', !!says); };
  if (f.kind === 'link') el.type = 'url';
  el.oninput = () => {
    put(path, many ? el.value.split('\n') : el.value || undefined);
    look(); changed(); title(path);
  };
  look();
  return h('div', { className: 'field' }, h('label', { htmlFor: id }, f.label + (f.need ? '' : ' (optional)')), el, f.hint && hint, bad);
}
/* The heading of each item follows what's typed in it */
const nameOf = (item, f) => item?.title || item?.company || item?.area || item?.name || `New ${f.one}`;
function title(path) {
  for (let n = path.length - 1; n > 1; n--) if (typeof path[n - 1] === 'number') {
    const s = $('i-' + key(path.slice(0, n)))?.firstElementChild;
    if (s) s.textContent = nameOf(at(path.slice(0, n)), { one: s.dataset.one });
  }
}
function pick(f, path, choices, label) {
  const el = h('select', { id: 'f-' + key(path), 'aria-label': label || f.label }, h('option', { value: '' }, 'Choose…'), Object.entries(choices).map(([v, name]) => h('option', { value: v, selected: at(path) === v }, name)));
  el.onchange = () => { put(path, el.value || undefined); changed(); };
  return el;
}
function upload(f, path) {
  const id = 'f-' + key(path), name = at(path), file = files.get(name), bad = h('p', { className: 'wrong', role: 'alert' }), pdf = f.kind === 'document';
  const input = h('input', { type: 'file', accept: pdf ? 'application/pdf' : 'image/*', hidden: true });
  input.onchange = async () => {
    bad.textContent = '';
    try {
      const [ending, url] = await (pdf ? readPdf : readPicture)(input.files[0], f.square), made = `${key(path).replaceAll('.', '-').replaceAll('_', '-')}-${crypto.randomUUID().slice(0, 6)}.${ending}`, got = unpack({ [made]: url });
      if (!got.size) throw new Error('That file doesn’t work here. Please try another one.');
      files.set(made, got.get(made));
      put(path, made); changed(); draw(id);
    } catch (error) { bad.textContent = error.message; }
    input.value = '';
  };
  return h('div', { className: 'field' }, h('b', {}, f.label + (f.need ? '' : ' (optional)')), h('div', { className: 'pic' }, file && !pdf && h('img', { src: file.url, alt: '' }),
    h('button', { type: 'button', className: 'btn', id, 'aria-label': `${file ? 'Change' : 'Add'}: ${f.label}`, onclick: () => input.click() }, file ? 'Change' : pdf ? 'Add a PDF' : 'Add a picture'),
    file && h('button', { type: 'button', className: 'quiet', 'aria-label': `Remove: ${f.label}`, onclick: () => remove(path, id) }, 'Remove'), input), f.hint && h('p', { className: 'hint' }, f.hint), bad);
}
const asUrl = blob => new Promise((yes, no) => { const r = new FileReader(); r.onload = () => yes(r.result); r.onerror = no; r.readAsDataURL(blob); });
async function readPdf(file) {
  if (file.size > BIGGEST) throw new Error('That PDF is over 2 MB. Please save a smaller one.');
  return ['pdf', await asUrl(new Blob([file], { type: 'application/pdf' }))];
}
/* Pictures are drawn again at a sensible size. That also removes hidden details, such as where a photo was taken */
async function readPicture(file, square) {
  const img = new Image(), from = URL.createObjectURL(file);
  try { await new Promise((yes, no) => { img.onload = yes; img.onerror = no; img.src = from; }); } catch { throw new Error('This browser can’t open that picture. Please try a JPG or PNG.'); } finally { URL.revokeObjectURL(from); }
  const w = img.naturalWidth || 800, tall = img.naturalHeight || 800, side = Math.min(w, tall), scale = Math.min(1, (square ? 800 : 1600) / (square ? side : Math.max(w, tall)));
  const canvas = h('canvas', square ? { width: Math.round(side * scale), height: Math.round(side * scale) } : { width: Math.max(1, Math.round(w * scale)), height: Math.max(1, Math.round(tall * scale)) });
  const draw2d = canvas.getContext('2d');
  // A square photo keeps the upper part of a tall picture, where the face usually is
  square ? draw2d.drawImage(img, (w - side) / 2, (tall - side) * .2, side, side, 0, 0, canvas.width, canvas.height) : draw2d.drawImage(img, 0, 0, canvas.width, canvas.height);
  for (const [type, ending] of [['image/webp', 'webp'], [square ? 'image/jpeg' : 'image/png', square ? 'jpg' : 'png'], ['image/jpeg', 'jpg']]) {
    const blob = await new Promise(yes => canvas.toBlob(yes, type, .86));
    if (blob?.type === type && blob.size <= BIGGEST) return [ending, await asUrl(blob)];
  }
  throw new Error('That picture is too large. Please try a smaller one.');
}
function control(f, path) {
  if (f.hidden) return;
  if (f.kind === 'yes') {
    const value = at(path) ?? !!f.normally, el = h('input', { type: 'checkbox', id: 'f-' + key(path), checked: value });
    el.onchange = () => { put(path, el.checked); changed(); };
    return h('label', { className: 'tick' }, el, f.label);
  }
  if (f.kind === 'types') return h('div', { className: 'field', role: 'group', 'aria-label': f.label }, h('b', {}, f.label + ' (optional)'), h('div', { className: 'chips' }, TYPES.map((t, i) => {
    const el = h('input', { type: 'checkbox', id: i ? undefined : 'f-' + key(path), checked: !!at(path)?.includes(t) });
    el.onchange = () => { put(path, TYPES.filter(x => x === t ? el.checked : at(path)?.includes(x))); changed(); };
    return h('label', { className: 'tick' }, el, t);
  })));
  if (f.kind === 'colours') return h('div', { className: 'field', role: 'radiogroup', 'aria-label': f.label }, h('p', { className: 'hint' }, f.hint), h('div', { className: 'samples' }, Object.entries(COLOURS).map(([id, { name }]) => {
    const el = h('input', { type: 'radio', name: 'colours', id: 'f-' + key(path) + (id === (at(path) || 'blue') ? '' : '-' + id), checked: id === (at(path) || 'blue') });
    el.onchange = () => { put(path, id); changed(); };
    return h('label', {}, el, h('span', { 'data-colours': id }), name);
  })));
  if (f.kind === 'badge') return h('div', { className: 'field' }, h('label', { htmlFor: 'f-' + key(path) }, f.label), pick(f, path, BADGES));
  if (f.kind === 'tool') return h('div', { className: 'field' }, h('label', { htmlFor: 'f-' + key(path) }, f.label), tool(f, path));
  if (f.kind === 'picture' || f.kind === 'document') return upload(f, path);
  if (f.kind === 'list') return h('div', { className: 'field', role: 'group', 'aria-label': f.label }, h('b', {}, f.label + (f.need || f.either ? '' : ' (optional)')), f.hint && h('p', { className: 'hint' }, f.hint), items(f, path));
  return box(f, path);
}
/* Choosing a tool also fills in its name, unless a different one was typed */
function tool(f, path) {
  const el = pick(f, path, TOOLS), name = [...path.slice(0, -1), 'name'];
  let was = TOOLS[at(path)];
  el.onchange = () => {
    put(path, el.value || undefined);
    if (!at(name) || at(name) === was) { put(name, el.value && el.value !== 'other' ? TOOLS[el.value] : undefined); const input = $('f-' + key(name)); if (input) input.value = at(name) || ''; }
    was = TOOLS[el.value];
    title(name); changed();
  };
  return el;
}
const group = (fields, path) => h('div', { className: 'fields' }, Object.entries(fields).filter(([, f]) => !f.when || at([...path, f.when])).map(([k, f]) => control(f, [...path, k])));

function items(f, path) {
  const list = at(path) || [], add = h('button', { type: 'button', className: 'btn', id: 'f-' + key(path), onclick: () => {
    const next = [...path, (at(path) || []).length];
    put(next, {});
    if (!f.rows) for (const k of opened) if (k.startsWith(key(path) + '.')) opened.delete(k);
    opened.add(key(next)); changed(); draw(); focusIn(next);
  } }, `Add a ${f.one}`);
  return h('div', { className: 'items' }, list.map((item, i) => {
    const here = [...path, i];
    if (f.rows) return h('div', { className: 'row', id: 'i-' + key(here) }, tool(f.fields.icon, [...here, 'icon']), (() => {
      const el = h('input', { id: 'f-' + key([...here, 'name']), value: item.name || '', placeholder: 'Its name', 'aria-label': 'Its name' });
      el.oninput = () => { put([...here, 'name'], el.value || undefined); changed(); };
      return el;
    })(), h('button', { type: 'button', className: 'quiet', 'aria-label': `Remove ${item.name || 'this tool'}`, onclick: () => remove(here, add.id) }, '×'));
    const el = h('details', { id: 'i-' + key(here), open: opened.has(key(here)) }, h('summary', { 'data-one': f.one }, nameOf(item, f)), group(f.fields, here), h('div', { className: 'fields' }, h('div', { className: 'end' },
      i > 0 && h('button', { type: 'button', className: 'quiet', onclick: () => move(path, i) }, 'Move up'), h('button', { type: 'button', className: 'quiet', onclick: () => remove(here, add.id) }, 'Remove'))));
    el.firstElementChild.onclick = e => {                      // one open at a time, so the preview knows which to show
      e.preventDefault();
      const open = !el.open;
      for (const o of el.parentElement.children) if (o.tagName === 'DETAILS') { o.open = o === el && open; if (!o.open) opened.delete(o.id.slice(2)); }
      if (open) opened.add(key(here));
      follow();
    };
    return el;
  }), list.length < f.most && add);
}
function keep() { before = { draft: structuredClone(draft), opened: new Set(opened), section }; }
function remove(path, focus) {
  keep();
  if (typeof path.at(-1) === 'number') { at(path.slice(0, -1)).splice(path.at(-1), 1); const all = key(path.slice(0, -1)) + '.'; for (const k of opened) if (k.startsWith(all)) opened.delete(k); }
  else put(path, undefined);
  changed(); draw(focus); note('Removed.');
}
function move(path, i) {
  const list = at(path), a = key([...path, i]), b = key([...path, i - 1]);
  [list[i - 1], list[i]] = [list[i], list[i - 1]];
  const all = key(path) + '.';
  opened = new Set([...opened].map(k => k === a || k.startsWith(a + '.') ? b + k.slice(a.length) : k).filter(k => !k.startsWith(all) || k === b || k.startsWith(b + '.')));
  changed(); draw(); $('i-' + b).firstElementChild.focus();
}
let fading;
function note(words) {
  $('note').firstElementChild.textContent = words;
  $('note').hidden = false;
  clearTimeout(fading);
  fading = setTimeout(() => { $('note').hidden = true; }, 9000);
}
$('note').lastElementChild.onclick = () => { hush(); ({ draft, opened, section } = before); $('note').hidden = true; changed(); draw(); };

function draw(focus) {
  if (talk) return drawTalk();
  const f = FIELDS[section], next = SECTIONS[SECTIONS.indexOf(section) + 1];
  $('sections').replaceChildren(...SECTIONS.map(s => h('button', { type: 'button', 'aria-current': s === section ? 'true' : undefined, onclick: () => { open(s); $('sections').querySelector('[aria-current]').focus(); } }, FIELDS[s].label)));
  const where = $('edit').scrollTop;
  $('form').replaceChildren(h('h2', {}, f.label), section === 'look' ? '' : h('button', { type: 'button', className: 'btn speak', onclick: () => startTalk() }, mic(), 'Speak instead of typing'), f.kind === 'list' ? h('p', { className: 'hint' }, f.hint || '') : '', f.kind === 'list' ? h('div', { className: 'fields' }, items(f, [section])) : group(f.fields, [section]),
    h('p', { className: 'next' }, next ? h('button', { type: 'button', className: 'btn main', onclick: () => { open(next); $('sections').querySelector('[aria-current]').focus(); } }, `Next: ${FIELDS[next].label}`) : h('button', { type: 'button', className: 'btn main', onclick: finish }, 'Finish')));
  $('edit').scrollTop = where;
  if (focus) $(focus)?.focus();
}
function open(s) { hush(); section = s; opened = new Set(); draw(); $('edit').scrollTop = 0; follow(); }
function focusIn(path) {
  const el = $('i-' + key(path));
  el?.scrollIntoView({ block: 'start' });
  el?.querySelector('input:not([hidden]), textarea, select')?.focus({ preventScroll: true });
}
/* Opens the form at one answer, such as ['projects', 0, 'title'] */
function go(path) {
  hush();
  section = path[0];
  opened = new Set(path.flatMap((p, i) => typeof p === 'number' && i ? [key(path.slice(0, i + 1))] : []));
  document.body.classList.remove('seeing'); label();
  draw(); follow();
  for (let n = path.length; n; n--) {
    const el = $('f-' + key(path.slice(0, n)));
    if (el) { el.scrollIntoView({ block: 'center' }); return el.focus({ preventScroll: true }); }
  }
}
$('form').onsubmit = e => e.preventDefault();

/* ---------- Speaking instead of typing ----------
   One question at a time, in place of the form, so the site can be seen changing. The browser turns speech into words, and nothing here records it.
   talk is { steps, n, listening, first, says }, or null when the form is showing */
let talk = null, agreed = false;
const Listener = window.SpeechRecognition || window.webkitSpeechRecognition;
const mic = () => { const s = document.createElement('span'); s.className = 'mic'; s.setAttribute('aria-hidden', 'true'); return s; };
const TROUBLE = { 'not-allowed': 'The microphone is blocked. Allow it in your browser’s settings, or type your answer.', 'audio-capture': 'No microphone was found. You can type your answer.', 'no-speech': 'I didn’t hear anything. Select Speak to try again.',
  other: 'Speaking doesn’t work in this browser. Try Chrome, Edge or Safari, or type your answer.' };

function startTalk(again) {
  const f = FIELDS[section];
  talk = { again, n: 0, says: '', steps: f.kind === 'list' ? listed(f, [section], at, again) : questions(f.fields, [section], at, again) };
  if (f.kind === 'list' && !at([section])?.length) talk.steps = adding(talk.steps[0]);          // nothing here yet, so go straight to the first one
  opened = new Set(); drawTalk(); if (agreed) listenTo();
}
const adding = step => { const i = (at(step.path) || []).length; return [...questions(step.f.fields, [...step.path, i], at), { ...step, ask: `Do you want to add another ${step.f.one}?` }]; };
/* Words still being worked out when someone moves on are kept as they were on screen */
function stopListening() {
  const l = talk?.listening, now = talk?.steps[talk.n];
  if (!l) return;
  talk.listening = null; l.onresult = l.onend = l.onerror = null; l.abort();
  if (talk.spoke === now && !choices(now)) fill(now, $('talk-words').value);
}
function hush() { stopListening(); talk = null; }
function endTalk() { hush(); draw(); $('edit').scrollTop = 0; }

function fill(step, words) {
  for (const [path, value] of answer(step, words)) {
    if (step.kind === 'line' && !value) { const all = at(path.slice(0, -1)); if (all) { all.splice(path.at(-1), 1); if (!all.length) put(path.slice(0, -1), undefined); } }
    else if (value !== undefined || at(path) !== undefined) put(path, value);
  }
  changed(); found(step);
}
function found(step) {
  const el = $('talk-found'), words = $('talk-words').value;
  if (['tools', 'types'].includes(step.kind)) { const got = written(step, at); el.textContent = got ? `Found: ${got}` : words.trim() ? 'I don’t recognise that yet. Try the name again, or choose it in the form later.' : ''; }
  else el.textContent = wrong(words, step.f) || '';
}
function step(by) {
  const now = talk.steps[talk.n];
  stopListening(); talk.says = '';
  if (by > 0 && now.kind === 'line' && at(now.path) && now.path.at(-1) + 1 < (now.f.most || 7) && talk.steps[talk.n + 1]?.path.join() !== [...now.path.slice(0, -1), now.path.at(-1) + 1].join()) talk.steps.splice(talk.n + 1, 0, line(now.f, now.path.slice(0, -1), now.path.at(-1) + 1));
  talk.n = Math.max(0, talk.n + by);
  drawTalk(); listenTo();
}
function choose(value) {
  const now = talk.steps[talk.n];
  if (now.kind !== 'add') { put(now.path, value); changed(); }
  else if (value) {
    const more = adding(now);
    if ((at(now.path) || []).length + 1 >= now.f.most) more.pop();          // that was the last one that fits
    talk.steps.splice(talk.n + 1, 0, ...more);
  }
  step(1);
}
function listenTo() {
  const now = talk?.steps[talk.n];
  if (!now || talk.listening) return;
  if (!Listener) { talk.says = TROUBLE.other; return status(); }
  const l = new Listener(), box = $('talk-words'), start = box.value, before = talk.spoke === now ? box.value.trim() : '';          // speaking again adds to an answer just given, but replaces an old one
  Object.assign(l, { lang: 'en-GB', continuous: true, interimResults: true });
  l.onresult = e => {
    const all = [...e.results], sure = all.filter(r => r.isFinal).map(r => r[0].transcript.trim()), last = all.at(-1);
    const act = last.isFinal && command(last[0].transcript);
    const words = (act ? all.slice(0, -1) : all).map(r => r[0].transcript.trim()).join(' ');
    if (choices(now)) { const pick = last.isFinal ? chosen(last[0].transcript, now) : undefined; if (pick !== undefined) return choose(pick); }
    else if (words) {
      talk.spoke = now;
      box.value = heard(`${before} ${words}`, now.f);
      if (sure.length === all.length) fill(now, box.value);
    }
    if (act) { if (!words) box.value = start; step(act === 'next' ? 1 : -1); }
  };
  l.onerror = e => { talk.says = TROUBLE[e.error === 'service-not-allowed' ? 'not-allowed' : e.error] || TROUBLE.other; };
  l.onend = () => { if (talk?.listening !== l) return; talk.listening = null; if (talk.spoke === now) fill(now, box.value); status(); };
  talk.says = ''; talk.listening = l;
  try { l.start(); } catch { talk.listening = null; talk.says = TROUBLE.other; }
  status();
}
function status() {
  const on = !!talk.listening;
  $('talk-mic').replaceChildren(mic(), on ? 'Stop' : 'Speak');
  $('talk-mic').classList.toggle('on', on);
  $('talk-says').textContent = on ? 'Listening…' : talk.says;
}
function drawTalk() {
  const f = FIELDS[section], now = talk.steps[talk.n], leave = h('button', { type: 'button', className: 'quiet', onclick: endTalk }, 'Back to the form'), next = SECTIONS[SECTIONS.indexOf(section) + 1];
  const button = (words, act, main) => h('button', { type: 'button', className: main ? 'btn main' : 'btn', onclick: act }, words);
  for (const b of $('sections').children) b.textContent === f.label ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current');
  let view;
  if (!agreed) view = [h('h2', { tabIndex: -1 }, 'Speak your answers'), h('p', {}, 'You’ll get one question at a time. Say just the answer, then select Next or say “next”.'),
    h('p', { className: 'hint' }, 'Your browser turns your voice into words. To do that, it may send your voice to the company that makes it, such as Google, Microsoft or Apple. Cloud Club never receives it.'),
    h('div', { className: 'actions' }, button('Start speaking', () => { agreed = true; drawTalk(); if (talk.steps.length) listenTo(); }, true), leave)];
  else if (!now) view = [h('h2', { tabIndex: -1 }, talk.steps.length ? 'That’s this page done' : 'This page is already filled in'), h('p', {}, 'Check the words in the form. Pictures, links and files are added there too.'),
    h('div', { className: 'actions' }, button('Check the form', endTalk, true), next && next !== 'look' && button(`Next: ${FIELDS[next].label}`, () => { section = next; stopListening(); startTalk(); }), button('Go through it again', () => startTalk(true)))];
  else {
    const picks = choices(now), item = [...now.path].findLastIndex(p => typeof p === 'number' );
    if (now.kind !== 'add' && now.path.length > 2 && typeof now.path[1] === 'number') opened = new Set([key(now.path.slice(0, 2)), ...(item > 1 && now.kind !== 'line' ? [key(now.path.slice(0, item + 1))] : [])]);
    const box = h('textarea', { id: 'talk-words', 'aria-labelledby': 'talk-ask', 'aria-describedby': 'talk-found', value: written(now, at), hidden: !!picks });
    box.oninput = () => { stopListening(); status(); talk.spoke = now; fill(now, box.value); };
    view = [h('p', { className: 'hint' }, f.label), h('h2', { id: 'talk-ask', tabIndex: -1 }, now.ask), box, picks && h('div', { className: 'actions' }, picks.map(([value, words]) => button(words, () => choose(value)))), h('p', { className: 'hint', id: 'talk-found', role: 'status' }),
      h('div', { className: 'actions' }, h('button', { type: 'button', className: 'btn', id: 'talk-mic', onclick: () => { if (talk.listening) { stopListening(); status(); } else listenTo(); } }), button(picks ? 'Skip' : 'Next', () => step(1), !picks), talk.n > 0 && button('Back', () => step(-1))),
      h('p', { className: 'hint', id: 'talk-says', role: 'status' }), leave];
  }
  $('form').replaceChildren(h('div', { className: 'talk' }, view));
  if (agreed && now) { status(); found(now); }
  $('edit').scrollTop = 0;
  $('form').querySelector('h2').focus({ preventScroll: true });
  follow();
}
addEventListener('visibilitychange', () => { if (document.hidden && talk) { stopListening(); if (agreed && talk.steps[talk.n]) status(); } });

/* ---------- Finishing, opening and starting again ---------- */
const place = path => { const f = FIELDS[path[0]]; return typeof path[1] === 'number' ? `${f.label}: ${nameOf(at(path.slice(0, 2)), f)}` : f?.label || 'Your site'; };
function download() {
  const content = clean(draft), name = (content.person.name || 'my').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'my';
  const url = URL.createObjectURL(new Blob([JSON.stringify({ ...content, files: packed(content) }, null, 1)], { type: 'application/json' }));
  h('a', { href: url, download: `${name}-portfolio.json` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 9000);
}
function finish() {
  const left = check(clean(draft), files);
  $('done-h').textContent = left.length ? left.length === 1 ? 'One thing left' : `${left.length} things left` : 'Your site is ready';
  $('done-body').replaceChildren(...left.length ? [h('p', { className: 'soft' }, 'Select one to go straight to it.'), h('div', { className: 'left' }, left.map(m => h('button', { type: 'button', onclick: () => { $('done').close(); go(m.path); } }, m.says, h('small', {}, place(m.path)))))]
    : [h('p', { className: 'soft' }, 'Anyone will be able to see it, so check there’s nothing private in your words, pictures or CV.'), h('p', { className: 'soft' }, 'Then download your file, and send it to Cloud Club. You can open it here again to make changes.'),
      h('div', { className: 'actions' }, h('button', { type: 'button', className: 'btn main', onclick: download }, 'Download my file'))]);
  $('done').showModal();
}
let replacement;
function replaceWith(content, pictures) {
  replacement = () => { hush(); draft = content; files = unpack(pictures); section = 'person'; opened = new Set(); before = null; $('note').hidden = true; draw(); $('edit').scrollTop = 0; save(); preview(); };
  $('options').close();
  Object.values(clean(draft)).some(v => Object.keys(v).length) ? $('sure').showModal() : replacement();
}
$('finish').onclick = finish;
$('more').onclick = () => $('options').showModal();
$('open').onclick = () => $('file').click();
$('blank').onclick = () => replaceWith({}, {});
$('example').onclick = async () => { const { files: pictures, ...content } = await (await fetch('example.json')).json(); replaceWith(content, pictures); };
$('file').onchange = async () => {
  const [file] = $('file').files;
  try {
    if (file.size > 60_000_000) throw 0;
    const { files: pictures, ...content } = JSON.parse(await file.text());
    if (!content.person) throw 0;
    replaceWith(clean(content), pictures);
  } catch { $('options').close(); $('done-h').textContent = 'That file didn’t open'; $('done-body').replaceChildren(h('p', { className: 'soft' }, 'Please choose a portfolio file that you downloaded from here.')); $('done').showModal(); }
  $('file').value = '';
};
$('keep').onclick = download;
$('replace').onclick = () => { $('sure').close(); replacement(); };
for (const d of document.querySelectorAll('dialog')) d.addEventListener('click', e => { if (e.target === d) d.close(); });

const label = () => { $('swap').textContent = document.body.classList.contains('seeing') ? 'Back to editing' : 'See my site'; };
$('swap').onclick = () => { document.body.classList.toggle('seeing'); label(); };
for (const b of document.querySelectorAll('.sizes button')) b.onclick = () => { size = +b.dataset.size; for (const o of document.querySelectorAll('.sizes button')) o.setAttribute('aria-pressed', o === b); fit(); };
new ResizeObserver(fit).observe($('stage'));

/* ---------- Start ---------- */
const [got] = await Promise.all([store('readonly', s => s.get('mine')).catch(() => null), fetch('parts.json').then(r => r.json()).then(p => { parts = p; }),
  ...Object.keys(TOOLS).map(async id => { icons[id] = await asUrl(await (await fetch(iconFile(id))).blob()); })]);
if (got) { draft = got.draft; files = unpack(got.files); }
$('saved').textContent = got ? 'Saved in this browser' : '';
draw();
preview();
