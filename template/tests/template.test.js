/* Checks the template:   node --test template/tests/*.test.js */
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { build, buildEditor, gather, kitFor } from '../build.js';
import { clean, complete } from '../draft.js';
import { COLOURS, FIELDS, TOOLS, check, inspect, mentioned, unpack } from '../fields.js';
import { colourStyles, flow, initials, page } from '../render.js';
import { answer, chosen, command, heard, listed, questions, toolsIn } from '../speech.js';
import { all, byId, byTag, plain, read } from './dom.js';

const HERE = join(import.meta.dirname, '..'), SITE = join(HERE, '..', 'site'), EXAMPLE = join(HERE, 'example', 'content.json');
const text = path => readFileSync(path, 'utf8'), mine = JSON.parse(text(join(HERE, 'morithi.json'))), example = () => JSON.parse(text(EXAMPLE));
const temp = mkdtempSync(join(tmpdir(), 'template-')), out = join(temp, 'site');
after(() => rmSync(temp, { recursive: true }));
const says = (c, files) => check(c, files).map(m => m.says).join('\n');
const draw = (c, files = new Map()) => page(c, kitFor(files));
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

/* ---------- The same design as my own site. If the design changes on one side only, this fails ---------- */
const live = read(text(join(SITE, 'index.html'))), made = read(page(mine, kitFor(gather(mine, SITE)), false));
for (const n of all(live, n => n.attrs.download === '')) n.attrs.download = n.attrs.href;      // the same file name, written out
const same = id => { assert.ok(byId(live, id), id); assert.deepEqual(plain(byId(made, id)), plain(byId(live, id)), id); };

test('my content gives exactly my live pages', () => ['jobs', 'certificates', 'skills', 'hobbies', 'contact', 'works'].forEach(same));
test('roles and choices match too', () => {
  const ids = all(live, n => ['article', 'dialog'].includes(n.tag) && /^(role|more|why)-/.test(n.attrs.id)).map(n => n.attrs.id);
  assert.equal(ids.length, 20);
  ids.forEach(same);
});
test('project pages differ only in their buttons', () => {
  for (const p of mine.projects) for (const tag of ['h2', 'p', 'img']) assert.deepEqual(plain(byTag(byId(made, 'work-' + p.id), tag)[0]), plain(byTag(byId(live, 'work-' + p.id), tag)[0]));
});

/* ---------- The made-up member's site ---------- */
build(EXAMPLE, out);
const html = text(join(out, 'index.html')), site = read(html);
test('nothing of mine is left', () => {
  for (const name of ['index.html', '404.html']) assert.doesNotMatch(text(join(out, name)), /morithi(?!\.cloudclub\.io" target)|makgoba|lyfta|gwepa|caretilt|cube19|streamdojo|dancegps/i, name);
  for (const name of ['photo.jpg', 'morithi-makgoba-cv.pdf', 'logos', 'rules.js', 'assistant.js']) assert.ok(!existsSync(join(out, name)), name);
});
test('every file is there', () => { for (const [, f] of html.matchAll(/(?:src|href)="([^"#:]+)"/g)) assert.ok(statSync(join(out, f)).isFile(), f); });
test('links and buttons lead somewhere', () => {
  const ids = all(site, n => n.attrs.id).map(n => n.attrs.id);
  assert.equal(ids.length, new Set(ids).size);
  for (const [, to] of html.matchAll(/data-open="([^"]+)"/g)) assert.ok(ids.includes(to), to);
  for (const [, page, id] of html.matchAll(/href="#(projects|experience)-([a-z0-9]+)"/g)) assert.ok(ids.includes((page === 'projects' ? 'work-' : 'role-') + id), id);
});
test('nothing the security policy would block', () => {
  for (const name of [join(out, 'index.html'), join(HERE, 'editor', 'index.html'), join(HERE, 'editor', 'preview.html')]) assert.doesNotMatch(text(name), /\sstyle="|\son\w+="|<style|<script(?![^>]* src=)|javascript:/);
});
test('a folder with files in it is never overwritten', () => assert.throws(() => build(EXAMPLE, out), /already has files/));

/* ---------- Colours ---------- */
const light = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0);
const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); };
const mix = (a, b, part) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * part + parseInt(b.slice(i, i + 2), 16) * (1 - part)).toString(16).padStart(2, '0')).join('');
test('every choice of colours is easy to read', () => {
  for (const { name, fill: [a, b], bright } of Object.values(COLOURS)) {
    for (const part of [0, .25, .5, .75, 1]) assert.ok(contrast(mix(a, b, part), '#ffffff') >= 4.5, `${name}: white words on a button`);
    for (const page of ['#fafafa', '#f4f4f6', '#ffffff', mix(a, '#fafafa', .09)]) assert.ok(contrast(a, page) >= 4.5, `${name}: links on a light page`);
    for (const c of bright) for (const page of ['#111111', '#1b1b1e', mix(bright[0], '#1e1e21', .12)]) assert.ok(contrast(c, page) >= 4.5, `${name}: words on a dark page`);
  }
});
test('blue is still the design in site/styles.css', () => {
  const css = text(join(SITE, 'styles.css')), { fill: [a, b], bright: [c, d] } = COLOURS.blue;
  assert.ok(css.includes(`--fill: linear-gradient(120deg, ${a}, ${b});`) && css.includes(`light-dark(${a}, ${c}), light-dark(${b}, ${d})`));
  assert.doesNotMatch(colourStyles(), /data-colours=blue/);
});
test('the chosen colours reach every part of a site', () => {
  const source = join(temp, 'forest.json'), to = join(temp, 'forest'), [a, b] = COLOURS.forest.fill;
  writeFileSync(source, JSON.stringify({ ...example(), look: { colours: 'forest' } }));
  build(source, to);
  for (const name of ['index.html', '404.html']) { assert.match(text(join(to, name)), /<html [^>]*data-colours="forest"/); assert.match(text(join(to, name)), /href="\/?colours\.css"/); }
  for (const name of ['favicon.svg', 'initials.svg']) { assert.ok(text(join(to, name)).includes(a) && text(join(to, name)).includes(b), name); assert.doesNotMatch(text(join(to, name)), /0f52dc|7c3aed|3f4ae4/); }
  assert.ok(text(join(to, 'colours.css')).includes('[data-colours=forest] {'));
});
test('only the listed colours are allowed', () => {
  for (const bad of ['pink', 'constructor', 'forest"><script>', 7]) {
    const c = { ...example(), look: { colours: bad } };
    assert.match(says(c), /colours: choose one/);
    assert.doesNotMatch(draw(complete(clean(c))), /data-colours/);
  }
});

/* ---------- Speaking instead of typing ---------- */
const look = o => path => path.reduce((v, k) => v?.[k], o);
test('spoken tools are recognised, in order', () => {
  assert.deepEqual(toolsIn('Cloud front, then API gateway, lambda and dynamo DB'), ['cloudfront', 'apigateway', 'lambda', 'dynamodb']);
  assert.deepEqual(toolsIn('route fifty three, S three, EC two and the rest'), ['route53', 's3', 'ec2']);
  for (const [id, name] of Object.entries(TOOLS)) if (id !== 'other') assert.deepEqual(toolsIn(name), [id], name);
});
test('spoken answers are tidied', () => {
  assert.equal(heard('my name is Alex Sample.', { max: 60 }), 'Alex Sample');
  assert.equal(heard("i'm a cloud engineer", { max: 60 }), 'Cloud engineer');
  assert.equal(heard('it finds recipes full stop', { max: 140 }), 'It finds recipes.');
  assert.deepEqual([command('Next.'), command('skip'), command('the next one'), chosen('Yes please', { kind: 'add' }), chosen('no', { kind: 'yes' }), chosen('maybe', { kind: 'yes' }), chosen('It was a course', { kind: 'badge' })], ['next', 'next', undefined, true, false, undefined, 'study']);
});
test('only what is empty is asked about', () => {
  assert.equal(questions(FIELDS.person.fields, ['person'], look({}))[0].ask, 'What’s your name?');
  assert.ok(!questions(FIELDS.person.fields, ['person'], look(example())).some(q => q.path.at(-1) === 'name'));
  assert.ok(questions(FIELDS.person.fields, ['person'], look(example()), true).some(q => q.path.at(-1) === 'name'));
  assert.deepEqual(listed(FIELDS.projects, ['projects'], look({})).map(q => q.kind), ['add']);
});
test('every spoken answer fits the form', () => {
  const kinds = new Set(['text', 'line', 'tools', 'tool', 'types', 'yes', 'badge', 'add']);
  for (const [k, f] of Object.entries(FIELDS)) if (f.fields) for (const q of questions(f.fields, f.kind === 'list' ? [k, 0] : [k], look({}))) assert.ok(kinds.has(q.kind), q.path.join('.'));
  assert.deepEqual(answer({ kind: 'tool', path: ['skills', 0, 'tools', 0, 'icon'] }, 'Jenkins'), [[['skills', 0, 'tools', 0, 'icon'], 'other'], [['skills', 0, 'tools', 0, 'name'], 'Jenkins']]);
  assert.deepEqual(answer({ kind: 'types', path: ['t'] }, 'serverless and security'), [[['t'], ['Serverless', 'Security']]]);
});

/* ---------- Content from people I don't know ---------- */
const nasty = '"><script>alert(1)</script>';
test('code becomes words', () => {
  const keep = new Set(['id', 'icon', 'badge']), fill = (v, k) => typeof v === 'string' ? keep.has(k) || k === 'types' ? v : nasty : Array.isArray(v) ? v.map(x => fill(x, k)) : typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([a, x]) => [a, fill(x, a)])) : v;
  const shape = c => all(read(draw(c)), n => n.tag !== 'span').map(n => n.tag);
  assert.deepEqual(shape(fill(example())), shape(example()));
  assert.doesNotMatch(initials('<script> x') + flow([{ icon: 's3', name: nasty }, { icon: 's3', name: nasty }], true, () => 'data:,'), /<script/);
});
test('unsafe links are refused, and left out of the preview', () => {
  for (const bad of ['javascript:alert(1)', 'http://example.com', 'https://a.com/" onclick="x', '//example.com', 'data:text/html,x', 'https://user@example.com']) {
    const c = example();
    c.person.linkedin = bad;
    assert.match(says(c), /LinkedIn/, bad);
    c.person.linkedin = bad.replace('http:', 'ftp:');
    assert.equal(complete(clean(c)).person.linkedin, FIELDS.person.fields.linkedin.example, bad);
  }
});
test('unsafe files are refused', () => {
  for (const bad of ['../secret.png', '/etc/passwd.png', 'nope.png', 'content.json', 'a.svg', '.hidden.png']) {
    const c = example();
    c.person.photo = bad;
    assert.match(says(c, gather(c, join(HERE, 'example'))), /photo/, bad);
  }
  writeFileSync(join(temp, 'a.png'), '<script>');
  symlinkSync(join(SITE, 'photo.jpg'), join(temp, 'b.jpg'));
  assert.equal(gather({ a: 'a.png', b: 'b.jpg' }, temp).size, 0);
  const url = 'data:image/png;base64,';
  assert.equal(unpack({ 'a.png': url + btoa('<script>'), '../b.png': url + PNG.toString('base64'), 'c.svg': 'data:image/svg+xml;base64,AAAA', 'd.png': 'https://example.com/x.png', 'e.png': url + '%%%' }).size, 0);
});
test('mistakes are listed in plain words', () => {
  const c = example();
  delete c.person.name; c.surprise = 1; c.projects[0].title = 'x'.repeat(61); c.projects[1].id = 'two words'; c.skills[0].tools[0].icon = 'constructor';
  assert.equal(check(c).length, 5);
  assert.match(says(c), /61 characters, and 60 is the most that fits/);
});
test('content of the wrong kind never breaks it', () => {
  for (const odd of [null, 7, [], 'x', { person: [] }, { person: { name: 5 }, projects: {} }, { projects: [null, 3], skills: [{ tools: 'x' }], contact: null }, JSON.parse('{"__proto__":{"a":1},"person":{"__proto__":{"name":"x"}}}')]) {
    assert.ok(check(odd).length);
    assert.match(draw(complete(clean(odd))), /Your name/);
  }
});

/* ---------- The editor ---------- */
test('an empty form shows an example site, and says what is missing', () => {
  assert.match(draw(complete(clean({}))), /Hi, I’m <span>Your name/);
  assert.deepEqual(check(clean({})).map(m => m.path.join('.')), ['person.name', 'person.role', 'person.place', 'person.focus', 'person.linkedin', 'contact.title', 'contact.text']);
});
test('a new item in every list can be previewed straight away', () => {
  const empty = Object.fromEntries(Object.entries(FIELDS).filter(([, f]) => f.kind === 'list').map(([k]) => [k, [{}, {}]]));
  const got = draw(complete(clean({ ...empty, skills: [{ tools: [{}] }] })));
  assert.doesNotMatch(got, /undefined|null|NaN|\[object/);
});
test('tidying never changes a finished site', () => {
  for (const c of [example(), mine]) assert.deepEqual(clean(c), c);
});
test('addresses are made from titles, and stay different', () => {
  assert.deepEqual(clean({ projects: [{ title: 'Café Finder!' }, { title: 'Cafe finder' }, { title: '株式' }, { id: 'kept', title: 'New name' }] }).projects.map(p => p.id), ['cafefinder', 'cafefinder2', 'project', 'kept']);
});
test('the start of a link is filled in', () => {
  assert.equal(clean({ person: { github: 'github.com/me' } }).person.github, 'https://github.com/me');
  assert.equal(clean({ person: { github: ' http://github.com/me ' } }).person.github, 'https://github.com/me');
});
test('a downloaded file builds a site, with its pictures', () => {
  const c = example(), source = join(temp, 'mine.json'), to = join(temp, 'theirs');
  c.person.photo = 'person-photo-1a2b3c.png';
  writeFileSync(source, JSON.stringify({ ...c, files: { 'person-photo-1a2b3c.png': 'data:image/png;base64,' + PNG.toString('base64') } }));
  build(source, to, 'https://alex.example.com');
  assert.deepEqual(readFileSync(join(to, 'person-photo-1a2b3c.png')), PNG);
  assert.match(text(join(to, 'index.html')), /person-photo-1a2b3c\.png" alt="Alex Sample"[\s\S]*/);
  assert.match(text(join(to, 'index.html')), /canonical" href="https:\/\/alex\.example\.com\/"/);
});
test('picture sizes are read correctly', () => {
  assert.deepEqual([inspect('a.png', PNG).width, inspect('a.png', PNG).height], [1, 1]);
  const size = name => { const f = inspect(name.split('/').at(-1), readFileSync(join(SITE, name))); return [f.width, f.height]; };
  for (const n of byTag(live, 'img').filter(n => /\.(webp|jpg)$/.test(n.attrs.src) && !n.attrs.src.startsWith('logos/'))) assert.deepEqual(size(n.attrs.src), [+n.attrs.width, +n.attrs.height], n.attrs.src);
});
test('the editor has everything it needs', () => {
  const to = join(temp, 'editor');
  buildEditor(to);
  for (const name of ['index.html', 'editor.js', 'draft.js', 'speech.js', 'mic.svg', 'fields.js', 'render.js', 'preview.html', 'example.json', 'parts.json', 'member.css', 'colours.css', 'pages.js', ...Object.keys(TOOLS).map(id => `icons/${id}.${id === 'transcoder' ? 'png' : 'svg'}`)]) assert.ok(existsSync(join(to, name)), name);
  assert.equal(mentioned(example()).length, 0);
});
