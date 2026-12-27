/* Which page to show. Runs before anything is drawn, so nothing flashes. Without JavaScript, every page shows, one after another */
{
  const pages = ['home', 'ask', 'attack', 'projects', 'streamdojo', 'experience', 'certificates', 'skills', 'hobbies', 'contact'];
  const root = document.documentElement;
  const read = () => { const id = location.hash.slice(1).split('-')[0]; return pages.includes(id) ? id : id === 'about' ? 'contact' : ['assistant', 'job'].includes(id) ? 'ask' : id === 'design' ? 'projects' : 'home'; };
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
