/* Theme switch, menu, section highlight, way back, diagrams and pop-ups */
{
  const $ = id => document.getElementById(id);
  const root = document.documentElement, owner = document.querySelector('.brand b').textContent;

  // Dark is the default. If someone picks light, remember it for next time.
  // data-look is this page's own attribute, so an app showing the page can't undo the choice
  let look = 'dark';
  try { if (localStorage.getItem('look-choice') === 'light') look = 'light'; } catch {}
  const paint = () => {
    root.dataset.look = look;
    $('theme').setAttribute('aria-label', look === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
  };
  $('theme').onclick = () => {
    look = look === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('look-choice', look); } catch {}
    paint();
  };
  paint();

  // Menu on small screens. Selecting anywhere else closes it, and so does Escape
  const menu = open => { $('nav').classList.toggle('open', open); $('menu').setAttribute('aria-expanded', open); $('menu').lastElementChild.textContent = open ? 'Close' : 'Menu'; };
  addEventListener('click', e => { if (!e.target.closest('#nav, #menu')) menu(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && $('nav').classList.contains('open')) { menu(false); $('menu').focus(); } });
  $('menu').onclick = () => menu(!$('nav').classList.contains('open'));
  $('nav').onclick = e => { if (e.target.closest('a')) menu(false); };

  // Mark the current page in the menu, name it in the browser tab, and tell screen readers
  const links = [...$('nav').querySelectorAll('a')], name = document.title;
  const above = links.some(a => a.hash === '#experience') ? 'experience' : 'home';     // the page that leads to Certifications
  const arrive = moved => {
    const at = root.dataset.at, group = ['job', 'attack'].includes(at) ? 'ask' : at === 'certificates' && above !== 'home' ? above : at === 'streamdojo' ? 'projects' : at;   // some pages belong to another
    for (const a of links) {
      const here = a.hash === '#' + group;
      a.toggleAttribute('data-on', here);
      here ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
      if (here) document.title = at === 'home' ? name : `${a.textContent}, ${owner}`;
    }
    if (moved && !document.querySelector('dialog[open]')) { const page = $(at); page.tabIndex = -1; page.focus({ preventScroll: true }); }
  };
  // Some pages show one part at a time, named after the hyphen: #experience-lyfta, #projects-shop, #streamdojo-cost.
  // Experience and Projects start with a list. The case study starts with its first part
  const PARTS = { __proto__: null, experience: ['role-', 'jobs'], projects: ['work-', 'works'], streamdojo: ['case-'] };
  const parts = [...document.querySelectorAll('.job')];
  const showPart = () => {
    const [page, id] = location.hash.slice(1).split('-'), [start, list] = PARTS[page] || [];
    const part = start && (parts.find(o => o.id === start + id) || (list ? undefined : parts.find(o => o.id === start + 'problem')));
    parts.forEach(o => { o.hidden = o !== part; });
    for (const [, l] of Object.values(PARTS)) if (l && $(l)) $(l).hidden = !!part && l === list;
    for (const a of $('case-nav')?.children || []) part && a.hash === '#streamdojo-' + part.id.slice(5) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
    if (part) document.title = `${list ? part.querySelector('h2').textContent : $('case-h').textContent + ' case study'}, ${owner}`;
  };
  // The way back: every page except Home links to the page before it. Opened directly, it links to the page above it
  const trail = [], NAMES = { attack: 'Test the security', certificates: 'Certifications', streamdojo: 'Case study', contact: 'Get in touch' };
  const place = () => { const at = root.dataset.at, shown = PARTS[at]?.[1] && parts.find(o => !o.hidden); return shown ? at + '-' + shown.id.slice(PARTS[at][0].length) : at; };
  const called = p => p.includes('-') ? $(PARTS[p.split('-')[0]][0] + p.split('-')[1]).querySelector('h2').textContent.split(':')[0] : NAMES[p] || links.find(a => a.hash === '#' + p).textContent;
  let now;
  const wayBack = () => {
    const next = place();
    if (now && next !== now) trail.at(-1) === next ? trail.pop() : trail.push(now);
    now = next;
    const to = trail.at(-1) || (now === 'certificates' ? above : now === 'streamdojo' ? 'projects-streamdojo' : now.includes('-') ? now.split('-')[0] : now === 'attack' ? 'ask' : 'home');
    $('back').hidden = now === 'home';
    $('back').firstElementChild.hash = to;
    // Stands out when it leads back to a session that is still going
    $('back').classList.toggle('resume', to === 'ask' && now !== 'ask' && !$('ask')?.matches('[data-new], [data-step=done]'));
    $('back').firstElementChild.textContent = 'Back to ' + called(to);
  };
  const here = moved => { arrive(moved); showPart(); wayBack(); };
  addEventListener('pagechange', () => here(true));
  here(false);

  // Projects by type
  const kinds = [...document.querySelectorAll('.kinds button')];
  for (const b of kinds) b.onclick = () => {
    for (const k of kinds) k.setAttribute('aria-pressed', k === b);
    for (const t of document.querySelectorAll('#works li')) t.hidden = !!b.dataset.kind && !t.dataset.kinds.split(' ').includes(b.dataset.kind);
  };

  // Select a diagram to see it large. A project with several diagrams gets a button for each
  document.querySelectorAll('[data-zoom]').forEach(b => b.onclick = () => {
    const card = b.firstElementChild, holder = $('zoom').querySelector('.diagram');
    const views = b.dataset.zoom ? b.dataset.zoom.split(',').map(v => v.split('|')) : [];
    const show = (src, name, button) => {
      const img = new Image();
      img.src = src;
      img.alt = name ? `${name} diagram` : card.alt;
      holder.replaceChildren(img);
      for (const o of $('views').children) o.setAttribute('aria-pressed', o === button);
    };
    $('views').replaceChildren(...views.map(([src, name]) => {
      const o = document.createElement('button');
      o.type = 'button';
      o.textContent = name;
      o.onclick = () => show(src, name, o);
      return o;
    }));
    views.length ? show(...views[0], $('views').firstChild) : show(card.src);
    $('zoom').showModal();
  });

  // Closing a pop-up puts the focus back on the button that opened it. That helps on a keyboard, but with a mouse it leaves the button lit up
  let byMouse = false;
  addEventListener('click', e => { if (!document.querySelector('dialog[open]')) byMouse = e.detail > 0; }, true);
  document.querySelectorAll('dialog').forEach(d => d.addEventListener('close', () => { if (byMouse && !document.querySelector('dialog[open]')) document.activeElement?.blur(); }));

  // Project pop-ups. Clicking outside closes them
  document.querySelectorAll('[data-open]').forEach(b => b.onclick = () => $(b.dataset.open).showModal());
  document.querySelectorAll('.modal').forEach(d => d.addEventListener('click', e => { if (e.target === d || e.target.closest('.close-link, a[href^="#"]')) d.close(); }));

}
