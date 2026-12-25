/* Theme switch, menu, section highlight, project viewer, pop-ups and shortcuts to the assistant */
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

  // Underline the section being read
  const links = [...$('nav').querySelectorAll('a')];
  const spy = new IntersectionObserver(entries => {
    for (const e of entries) if (e.isIntersecting) links.forEach(a => a.toggleAttribute('data-on', a.hash === '#' + e.target.id));
  }, { rootMargin: '-45% 0px -50% 0px' });
  links.forEach(a => spy.observe(document.querySelector(a.hash)));

  // Projects: one at a time. Arrow keys move through the list
  const picks = [...document.querySelectorAll('.picks button')];
  const pick = b => picks.forEach(o => {
    o.setAttribute('aria-selected', o === b);
    o.tabIndex = o === b ? 0 : -1;
    $(o.getAttribute('aria-controls')).hidden = o !== b;
  });
  picks.forEach((b, i) => {
    b.onclick = () => {
      pick(b);
      if (innerWidth <= 860) $(b.getAttribute('aria-controls')).scrollIntoView({ block: 'start' });
    };
    b.onkeydown = e => {
      const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      const next = picks[(i + step + picks.length) % picks.length];
      pick(next); next.focus();
    };
  });

  // Project pop-ups. Clicking outside closes them
  document.querySelectorAll('[data-open]').forEach(b => b.onclick = () => $(b.dataset.open).showModal());
  document.querySelectorAll('.modal').forEach(d => d.addEventListener('click', e => { if (e.target === d || e.target.closest('.close-link')) d.close(); }));

  // "Check my fit" goes straight to the right tab
  $('to-fit').addEventListener('click', () => $('ai-mode-fit').click());

  // The three cards above the assistant open its tabs
  document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => {
    $('ai-mode-' + b.dataset.tab).click();
    $('ai-box').scrollIntoView({ block: 'start' });
    $(b.dataset.tab === 'fit' ? 'ai-role' : 'ai-q').focus({ preventScroll: true });
  });
}
