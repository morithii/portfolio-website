/* Checks the template:   node --test template/tests/*.test.js */
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { build, buildEditor, gather, kitFor } from '../build.js';
import { clean, complete } from '../draft.js';
import { FIELDS, TOOLS, check, inspect, mentioned, unpack } from '../fields.js';
import { flow, initials, page } from '../render.js';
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
  for (const name of ['index.html', 'editor.js', 'draft.js', 'fields.js', 'render.js', 'preview.html', 'example.json', 'parts.json', 'member.css', 'pages.js', ...Object.keys(TOOLS).map(id => `icons/${id}.${id === 'transcoder' ? 'png' : 'svg'}`)]) assert.ok(existsSync(join(to, name)), name);
  assert.equal(mentioned(example()).length, 0);
});
