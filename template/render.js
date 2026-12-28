/* Turns a member's content into pages, in the design of this website. The same code runs in the editor's preview and in the builder.
   Every word goes through e(), because the content comes from people I don't know.

   kit is how the pages reach files:  url(name), size(name), made(name, svg) keeps a picture drawn here and returns its address,
   iconData(id) is an icon as a data: address, and parts holds the icons, logo and 404 page taken from the live site */
import { COLOURS, NOT_AWS, TYPES } from './fields.js';

const CLUB = 'https://morithi.cloudclub.io';
// The commas stop a drawing looking like a phone number to the privacy check
const MARKS = {
  design: 'M50 32l22 12v24L50 80 28 68V44zM28 44l22 12 22-12M50 56v24', cloud: 'M34 70h32a13 13 0 0 0 2-26,19 19 0 0 0-36-3,15 15 0 0 0 2 29z',
  code: 'M36 42L24 56l12 14M64 42l12 14-12 14M56 38L44 74', study: 'M22 48l28-13 28 13-28 13zM34 54v14c8 7 24 7 32 0V54',
};
const e = words => String(words).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const cvName = p => (p.name.normalize('NFD').toLowerCase().replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'my') + '-cv.pdf';
const heading = words => e(words).replaceAll('e-commerce', '<span class="whole">e-commerce</span>');      // never split over two lines
const some = (list, draw) => (list || []).map(draw).join('');
const use = name => `<svg class="i" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const away = (link, words, kind, label) => `<a${kind ? ` class="${kind}"` : ''}${label ? ` aria-label="${e(label)}"` : ''} href="${e(link)}" target="_blank" rel="noopener">${e(words)}</a>`;
export const iconFile = id => `icons/${id}.${id === 'transcoder' ? 'png' : 'svg'}`;
const tool = (t, size, lazy) => `<span class="${NOT_AWS.has(t.icon) ? 'other' : 'aws'}"><img src="${iconFile(t.icon)}" alt="" width="${size}" height="${size}"${lazy ? ' loading="lazy"' : ''}></span>${e(t.name)}`;
const dialog = (kind, id, titleId, title, body) => `<dialog class="modal ${kind}" id="${id}" aria-labelledby="${titleId}"><form method="dialog"><button aria-label="Close">×</button></form><h3 id="${titleId}">${heading(title)}</h3>${body}</dialog>\n`;

/* ---------- Colours ---------- */
export const colours = c => COLOURS[c.look?.colours] || COLOURS.blue;
/* colours.css: every choice except blue, which is the design's own. data-colours on <html> picks one, and the editor also uses it on each sample */
export const colourStyles = () => '/* Made by render.js from COLOURS in fields.js */\n' + Object.entries(COLOURS).filter(([id]) => id !== 'blue').map(([id, { fill: [a, b], bright: [c, d] }]) => `[data-colours=${id}] {
  --blue: ${a}; --link: light-dark(${a}, ${c});
  --tint: light-dark(color-mix(in srgb, ${a} 9%, #fafafa), color-mix(in srgb, ${c} 12%, #1e1e21));
  --fill: linear-gradient(120deg, ${a}, ${b});
  --shine: linear-gradient(100deg, light-dark(${a}, ${c}), light-dark(${b}, ${d}));
  --glow: radial-gradient(34% 52% at 3% 96%, light-dark(${a}1c, ${c}24), transparent), radial-gradient(36% 58% at 97% 92%, light-dark(${b}22, ${d}1f), transparent);
}
[data-colours=${id}] .ring { box-shadow: 0 0 110px -10px light-dark(${a}4d, ${c}55); }
[data-colours=${id}] .when::after { background: linear-gradient(90deg, ${a}, ${b}, transparent); }
[data-colours=${id}] .brand stop:first-child { stop-color: light-dark(${a}, ${c}); }
[data-colours=${id}] .brand stop:last-child { stop-color: light-dark(${b}, ${d}); }
`).join('');
export const favicon = (svg, c) => { const [a, b] = colours(c).fill; return a === COLOURS.blue.fill[0] ? svg : svg.replace('#0f52dc', a).replace('#7c3aed', b).replace('#3f4ae4', a); };
const colourName = c => c.look?.colours ? ` data-colours="${e(c.look.colours)}"` : '';

/* ---------- Pictures for members who don't have one ---------- */
export const initials = (name, [a, b] = COLOURS.blue.fill) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800"><linearGradient id="g" x2="1" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient><path fill="url(#g)" d="M0 0h800v800H0z"/><text x="400" y="505" text-anchor="middle" font-family="system-ui,sans-serif" font-size="300" font-weight="700" fill="#fff">${e(name.trim().split(/\s+/).slice(0, 2).map(w => [...w][0]).join('').toUpperCase())}</text></svg>\n`;

/* A simple diagram, drawn from a list of tools in order. Visitors come first, unless nobody visits (a scheduled job) */
export function flow(tools, visitors, iconData) {
  const stops = visitors ? [null, ...tools] : tools, step = 1560 / stops.length, y = 340, size = Math.min(210, step * .58), n = Math.round;
  const parts = stops.map((t, i) => {
    const x = 20 + step * (i + .5), lines = [''];
    for (const w of (t ? t.name : 'Visitors').split(/\s+/)) lines.at(-1) && lines.at(-1).length + w.length > step / 21 ? lines.push(w) : lines[lines.length - 1] = `${lines.at(-1)} ${w}`.trim();
    return (t ? `<image x="${n(x - size / 2)}" y="${n(y - size / 2)}" width="${n(size)}" height="${n(size)}" href="${iconData(t.icon)}"/>` : `<g fill="none" stroke="#232f3e" stroke-width="7"><circle cx="${n(x)}" cy="${y - 42}" r="38"/><path d="M${n(x - 72)} ${y + 78}c0-96 144-96 144 0z"/></g>`)
      + (i ? `<path d="M${n(x - step + size / 2 + 16)} ${y}H${n(x - size / 2 - 18)}" stroke="#232f3e" stroke-width="4" marker-end="url(#a)"/>` : '')
      + some(lines, (line, j) => `<text x="${n(x)}" y="${n(y + size / 2 + 62 + 46 * j)}" text-anchor="middle">${e(line)}</text>`);
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 776" width="1600" height="776" font-family="Arial,sans-serif" font-size="40" font-weight="600" fill="#232f3e"><marker id="a" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0l10 5-10 5z"/></marker><path fill="#fff" d="M0 0h1600v776H0z"/>${parts.join('')}</svg>\n`;
}

/* ---------- The pages ---------- */
function home(c, kit) {
  const p = c.person, start = c.projects?.length ? ['projects', 'See my projects'] : c.experience?.length ? ['experience', 'See my experience'] : null;
  return `<div id="home" data-page>
<section class="hero">
  <div class="intro">
    ${p.available ? `<p class="live">${e(p.available)}</p>` : ''}
    <h1>Hi, I’m <span>${e(p.name)}</span></h1>
    <p class="role">${e(p.role)} in ${e(p.place)}</p>
    <p class="lead">${e(p.focus)}</p>
    <p class="actions">${start ? `<a class="btn main" href="#${start[0]}">${start[1]} ${use('arrow')}</a>` : '<a class="btn main" href="#contact">Get in touch</a>'}${p.cv ? `<a class="btn cv" href="${e(kit.url(p.cv))}" download="${cvName(c.person)}">${use('file')} Download CV</a>` : ''}</p>
    <p class="follow">${away(p.linkedin, 'LinkedIn')}${p.github ? away(p.github, 'GitHub') : ''}</p>
  </div>
  <figure>
    <div class="face"><div class="ring"><img src="${e(p.photo ? kit.url(p.photo) : kit.made('initials.svg', initials(p.name, colours(c).fill)))}" alt="${e(p.name)}" width="800" height="800"></div>
    ${some(p.highlights, (h, i) => `<p class="float ${'ab'[i]}">${use(['shield', 'cloud'][i])}<span><b>${e(h.title)}</b>${e(h.text)}</span></p>`)}</div>
  </figure>
</section>
</div>
`;
}

function projects(c, kit) {
  const all = c.projects, slug = words => words.toLowerCase().replace(/\W+/g, '-');
  const types = c.project_types || TYPES.filter(t => all.some(p => p.types?.includes(t)));
  const img = (src, [w, h], more) => `<img src="${e(src)}" width="${w}" height="${h}"${more}>`;
  const drawn = p => [kit.made(`diagram-${p.id}.svg`, flow(p.flow || [], p.visitors !== false, kit.iconData)), [1600, 776]];
  const picture = (p, name) => name ? [kit.url(name), kit.size(name)] : drawn(p);
  const tile = p => `<li data-kinds="${(p.types || []).map(slug).join(' ')}"><div class="tile"><a href="#projects-${p.id}" aria-label="${e(p.title + (p.title.includes(':') ? '. ' : ': ') + p.summary)}">${img(...picture(p, p.tile || p.diagram), ' alt=""')}</a>`
    + `<div class="peek">${p.topic || p.types?.[0] ? `<small>${e(p.topic || p.types[0])}</small>` : ''}<p>${e(p.summary)}</p><div><span class="pill" aria-hidden="true">Open project</span>${p.code ? away(p.code, 'GitHub', 'pill', `${p.title.split(':')[0]} on GitHub`) : ''}</div></div></div><h3>${heading(p.title)}</h3></li>\n`;
  const page = p => {
    const alt = p.alt || `Diagram: ${[...(p.visitors !== false ? ['visitors'] : []), ...(p.flow || []).map(t => t.name)].join(', then ')}`;
    const buttons = (p.choices?.length ? `<button class="btn" type="button" data-open="why-${p.id}">What I chose</button>` : '') + (p.code ? away(p.code, 'View on GitHub', 'btn') : '');
    return `<article class="job work" id="work-${p.id}" aria-labelledby="work-${p.id}-h" hidden><h2 id="work-${p.id}-h">${heading(p.title)}</h2><p class="says">${e(p.text)}</p>\n`
      + `<button type="button" class="plate" data-zoom aria-label="Enlarge the ${e(p.title)} diagram">${img(...picture(p, p.diagram), ` loading="lazy" alt="${e(alt)}"`)}</button>\n<p class="actions">${buttons.replace('class="btn"', 'class="btn main"')}</p></article>\n`;
  };
  const rows = [['stars', all.filter(p => p.main)], ['rest', all.filter(p => !p.main)]].filter(([, group]) => group.length);
  return `<section id="projects" data-page aria-labelledby="work-h">\n<div id="works"><h2 id="work-h">Projects</h2><p class="says">Personal projects.${all.every(p => p.code) ? ' The code is all public.' : ''}</p>`
    + (types.length ? `<div class="kinds" role="group" aria-label="Show projects by type"><button type="button" data-kind="" aria-pressed="true">All projects</button>${some(types, t => `<button type="button" data-kind="${slug(t)}" aria-pressed="false">${e(t)}</button>`)}</div>` : '')
    + some(rows, ([name, group]) => `<ul class="tiles ${name}">\n${some(group, tile)}</ul>\n`) + `</div>\n${some(all, page)}</section>\n`
    + some(all.filter(p => p.choices?.length), p => dialog('choice', `why-${p.id}`, `wt-${p.id}`, p.title, some(p.choices, x => `<h4>${e(x.title)}</h4><p>${e(x.text)}</p>`)));
}

function experience(c, kit) {
  const roles = c.experience, more = r => r.more?.length || r.tools?.length;
  const logo = (r, size) => `<i class="logo">${r.logo ? `<img src="${e(kit.url(r.logo))}" alt="" width="${size}" height="${size}">` : use('case')}</i>`;
  const tile = r => `<li><div class="tile role"><a href="#experience-${r.id}" aria-label="${e(`${r.company}, ${r.job}, ${r.dates}: ${r.summary}`)}">${logo(r, 58)}<b>${e(r.company)}</b><span>${e(r.job)}</span><small>${e(r.dates)}</small></a><div class="peek"><p>${e(r.summary)}</p><div><span class="pill" aria-hidden="true">See the role</span></div></div></div></li>\n`;
  const page = r => `<article class="job" id="role-${r.id}" aria-labelledby="role-${r.id}-h" hidden>${logo(r, 40)}<h2 id="role-${r.id}-h">${e(r.company)}</h2><p class="org">${e(r.job)} <span>${e(r.full_dates || r.dates)}</span></p>\n<p class="big">${e(r.result)}</p><p class="big-says">${e(r.result_text)}</p>\n`
    + `<ul class="points">${some(r.points, x => `<li>${e(x)}</li>`)}</ul>\n${more(r) ? `<button type="button" class="btn" data-open="more-${r.id}">More detail and tech stack</button>` : ''}${r.see_also ? `<p class="also"><a href="#experience-${r.see_also.id}">${e(r.see_also.text)}</a></p>` : ''}</article>\n`;
  const detail = r => dialog('more-job', `more-${r.id}`, `more-${r.id}-h`, r.company, (r.more?.length ? `<ul class="did">${some(r.more, x => `<li>${e(x)}</li>`)}</ul>` : '')
    + (r.tools?.length ? `<h4>${e(r.tools_title || 'Tech stack')}</h4><ul class="stack-icons${r.tools.length > 12 ? ' sevens' : r.tools.length > 10 ? ' two-rows' : ''}">${some(r.tools, t => `<li>${tool(t, 40, true)}</li>`)}</ul>` : ''));
  const group = (title, list) => list.length ? `<h3 class="when">${title}</h3>\n<ul class="tiles${list.length === 4 ? ' four' : list.length % 3 ? ' few' : ''}">\n${some(list, tile)}</ul>\n` : '';
  return `<section id="experience" data-page aria-labelledby="exp-h">\n<div id="jobs"><div class="top-of"><h2 id="exp-h">Experience</h2>${c.person.cv ? `<p><a class="btn cv" href="${e(kit.url(c.person.cv))}" download="${cvName(c.person)}">${use('file')} Download my CV</a></p>` : ''}</div>\n`
    + group('Now', roles.filter(r => r.now)) + group('Before', roles.filter(r => !r.now)) + (c.certificates?.length ? '<p class="also"><a href="#certificates">Certifications and training</a></p>' : '') + `</div>\n${some(roles, page)}</section>\n${some(roles.filter(more), detail)}`;
}

const certificates = c => `<section id="certificates" data-page aria-labelledby="cert-h">\n<div class="top-of"><h2 id="cert-h">Certifications and training</h2></div>\n<ul class="badges">`
  + some(c.certificates, x => `<li><svg viewBox="0 0 100 112" aria-hidden="true"><path d="M50 3l46 26v54L50 109 4 83V29z"/><path class="mark" d="${MARKS[x.badge].replaceAll(',', ' ')}"/></svg><div><h3>${e(x.title)}</h3>${x.text ? `<p>${e(x.text)}</p>` : ''}</div></li>`) + '</ul>'
  + (c.community ? `<div class="club"><div><h3>${e(c.community.title)}</h3><p>${e(c.community.text)}</p></div>${away(c.community.link, c.community.link_text, 'btn')}</div>` : '') + '\n</section>\n';

function skills(c) {
  const areas = c.skills.filter(a => a.tools?.length), first = areas[0].tools[0];
  return `<section id="skills" data-page aria-labelledby="skills-h">\n<h2 id="skills-h">Skills</h2>\n<div class="areas" role="tablist" aria-label="Areas">`
    + some(areas, (a, i) => `<button type="button" role="tab" id="area-${i}" aria-controls="kit-${i}" aria-selected="${!i}"${i ? ' tabindex=-1' : ''}>${e(a.area)}</button>`) + '</div>\n'
    + some(areas, (a, i) => `<div class="kit" role="tabpanel" id="kit-${i}" aria-labelledby="area-${i}"${i ? ' hidden' : ''}>${some(a.tools, (t, n) => `<button type="button" data-says="${e(t.says)}" data-where="${e(t.where)}" aria-pressed="${!n}">${tool(t, 64)}</button>`)}</div>\n`)
    + `<div id="proof" role="status"><h3>${e(first.name)}</h3><p>${e(first.says)}</p><p class="where">${e(first.where)}</p></div>\n</section>\n`;
}

const personal = (c, kit) => `<section id="hobbies" data-page aria-labelledby="fun-h">\n<h2 id="fun-h">Personal hobbies</h2>\n<ul class="tiles${c.personal.length % 3 ? ' few' : ''}">\n` + some(c.personal, x => {
  const [w, h] = x.picture ? kit.size(x.picture) : [800, 800], src = x.picture ? kit.url(x.picture) : kit.made('blank.svg', initials(x.title, colours(c).fill));
  return `<li${x.wide ? ' class="pic"' : ''}><div class="tile hobby shot${x.low ? ' low' : ''}" tabindex="0"><div class="face"><img src="${e(src)}" alt="${e(x.alt)}" width="${w}" height="${h}" loading="lazy"><h3>${e(x.title)}</h3>${x.photographer ? `<small>Photo: ${e(x.photographer)}</small>` : ''}</div><div class="peek"><p>${e(x.text)}</p></div></div></li>\n`;
}) + '</ul>\n</section>\n';

function contact(c, kit, made) {
  const p = c.person, x = c.contact, about = some(x.about, line => `<p>${e(line)}</p>`) + (x.facts?.length ? `<p class="facts">${x.facts.map(e).join('<br>')}</p>` : '');
  return `<section id="contact" data-page aria-labelledby="contact-h">\n<div><h2 id="contact-h">${e(x.title)}</h2><p>${e(x.text)}</p>\n<p class="actions">${away(p.linkedin, 'Message me on LinkedIn', 'btn main')}${p.cv ? `<a class="btn cv" href="${e(kit.url(p.cv))}" download="${cvName(c.person)}">Download CV</a>` : ''}</p>`
    + `<p class="follow">${p.github ? away(p.github, 'GitHub') : ''}${away(p.linkedin, 'LinkedIn')}</p>${made ? `<p class="made">${away(CLUB, 'Made with Cloud Club')}</p>` : ''}</div>\n${about ? `<div class="words">${about}</div>` : ''}\n</section>\n`;
}

/* The whole of index.html */
export function page(c, kit, made = true) {
  const p = c.person, title = c.title || `${p.name}, ${p.role} in ${p.place}`, about = c.description || `${p.role} in ${p.place}. ${p.focus}.`, address = c.address?.replace(/\/$/, '');
  const jobs = c.experience?.length, hasSkills = c.skills?.some(a => a.tools?.length);
  const parts = [['home', 'Home', home(c, kit)], c.projects?.length && ['projects', 'Projects', projects(c, kit)], jobs && ['experience', 'Experience', experience(c, kit)], c.certificates?.length && ['certificates', jobs ? '' : 'Certifications', certificates(c)],
    hasSkills && ['skills', 'Skills', skills(c)], c.personal?.length && ['hobbies', 'Personal', personal(c, kit)], ['contact', '', contact(c, kit, made)]].filter(Boolean);
  return `<!DOCTYPE html>
<html lang="en-GB" data-pages="${parts.map(x => x[0]).join(' ')}"${colourName(c)}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${e(title)}</title>
<meta name="description" content="${e(about)}">
<meta property="og:type" content="website">
<meta property="og:title" content="${e(p.name)}, ${e(p.role)}">
<meta property="og:description" content="${e(about)}">
${address ? `<link rel="canonical" href="${e(address)}/">\n<meta property="og:url" content="${e(address)}/">\n` : ''}${address && c.share_image ? `<meta property="og:image" content="${e(address)}/${e(c.share_image)}">\n<meta name="twitter:card" content="summary_large_image">\n` : ''}<link rel="preload" href="instrument-sans.woff2" as="font" type="font/woff2" crossorigin>
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<script src="pages.js"></script>
<link rel="stylesheet" href="styles.css">
<link rel="stylesheet" href="pages.css">
<link rel="stylesheet" href="member.css">
<link rel="stylesheet" href="colours.css">
</head>
<body>
<!-- The h- icons are from Phosphor (phosphoricons.com), MIT licence -->
${kit.parts.symbols}
<a class="skip" href="#main">Skip to content</a>

<header class="bar-top"><div class="wrap">
  <a class="brand" href="#home">${kit.parts.mark}<b>${e(p.name)}</b><span>${e(p.role)}</span></a>
  <nav id="nav" aria-label="Main">${some(parts.filter(x => x[1]), ([at, name]) => `<a href="#${at}">${name}</a>`)}<a class="phone" href="#contact">Get in touch</a></nav>
  <button class="icon" id="theme" type="button" aria-label="Switch between light and dark">${use('moon')}${use('sun')}</button>
  <a class="btn small-btn" href="#contact">Get in touch</a>
  <button class="icon" id="menu" type="button" aria-expanded="false" aria-controls="nav">${use('menu')}<span>Menu</span></button>
</div></header>

<main id="main">
<p class="back" id="back" hidden><a href="#home">Back to Home</a></p>
${parts.map(x => x[2]).join('')}</main>
<dialog class="modal zoom" id="zoom" aria-label="Architecture diagram"><form method="dialog"><button aria-label="Close">×</button></form><div class="views" id="views"></div><div class="diagram" tabindex="0"></div></dialog>
${hasSkills ? '<script src="skills.js"></script>' : ''}
<script src="site.js"></script>
</body>
</html>
`;
}
export const lost = (c, kit) => kit.parts.lost.replaceAll('Morithi Makgoba', () => e(c.person.name)).replaceAll('AWS Solutions Architect', () => e(c.person.role))
  .replace('<html lang="en-GB"', m => m + colourName(c)).replace('<link rel="stylesheet" href="/styles.css">', m => m + '\n<link rel="stylesheet" href="/colours.css">');
