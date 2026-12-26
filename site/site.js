/* Theme switch, menu, section highlight, project viewer and pop-ups */
{
  const $ = id => document.getElementById(id);
  const root = document.documentElement;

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

  // Menu on small screens
  const menu = open => { $('nav').classList.toggle('open', open); $('menu').setAttribute('aria-expanded', open); };
  $('menu').onclick = () => menu(!$('nav').classList.contains('open'));
  $('nav').onclick = e => { if (e.target.closest('a')) menu(false); };

  // Mark the current page in the menu, name it in the browser tab, and tell screen readers
  const links = [...$('nav').querySelectorAll('a')], name = document.title;
  const arrive = moved => {
    const at = root.dataset.at, group = at === 'job' || at === 'attack' ? 'assistant' : at;   // the assistant has three pages
    for (const a of links) {
      const here = a.hash === '#' + group;
      a.toggleAttribute('data-on', here);
      here ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
      if (here) document.title = at === 'home' ? name : a.textContent + ', Morithi Makgoba';
    }
    if (moved && !document.querySelector('dialog[open]')) { const page = $(at); page.tabIndex = -1; page.focus({ preventScroll: true }); }
  };
  addEventListener('pagechange', () => arrive(true));
  arrive(false);

  // Projects and jobs: one at a time. Arrow keys move through the list
  for (const list of document.querySelectorAll('.picks')) {
    const picks = [...list.querySelectorAll('button')];
    const pick = b => picks.forEach(o => {
      o.setAttribute('aria-selected', o === b);
      o.tabIndex = o === b ? 0 : -1;
      $(o.getAttribute('aria-controls')).hidden = o !== b;
    });
    picks.forEach((b, i) => {
      b.onclick = () => {
        pick(b);
        if (innerWidth <= 860) $(b.getAttribute('aria-controls')).scrollIntoView({ block: 'nearest' });
      };
      b.onkeydown = e => {
        const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
        if (!step) return;
        e.preventDefault();
        const next = picks[(i + step + picks.length) % picks.length];
        pick(next); next.focus();
      };
    });
  }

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

  // Project pop-ups. Clicking outside closes them
  document.querySelectorAll('[data-open]').forEach(b => b.onclick = () => $(b.dataset.open).showModal());
  document.querySelectorAll('.modal').forEach(d => d.addEventListener('click', e => { if (e.target === d || e.target.closest('.close-link')) d.close(); }));

}
