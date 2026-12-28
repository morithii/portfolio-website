/* Which page to show. Runs before anything is drawn, so nothing flashes. Without JavaScript, every page shows, one after another */
{
  const root = document.documentElement;
  // A site built from the template (template/build.js) lists its own pages in data-pages
  const pages = root.dataset.pages?.split(' ') || ['home', 'ask', 'attack', 'projects', 'streamdojo', 'experience', 'certificates', 'skills', 'hobbies', 'contact'];
  const old = { about: 'contact', assistant: 'ask', job: 'ask', design: 'projects' };      // names that older links use
  const read = () => { const id = location.hash.slice(1).split('-')[0]; return [id, old[id]].find(p => pages.includes(p)) || 'home'; };
  root.dataset.at = read();
  addEventListener('hashchange', () => {
    if (location.hash === '#main') return;        // the skip link stays on this page
    root.dataset.at = read();
    scrollTo(0, 0);
    dispatchEvent(new Event('pagechange'));
  });
  let look = 'dark';
  try { if (localStorage.getItem('look-choice') === 'light') look = 'light'; } catch {}
  root.dataset.look = look;
}
