/* Light and dark button for pages without the rest of the home page's code. Dark is the default,
   and the choice is shared with the home page */
{
  const button = document.getElementById('theme');
  let look = 'dark';
  try { if (localStorage.getItem('look-choice') === 'light') look = 'light'; } catch {}
  const paint = () => {
    document.documentElement.dataset.look = look;
    button.setAttribute('aria-label', look === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
  };
  button.onclick = () => {
    look = look === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('look-choice', look); } catch {}
    paint();
  };
  paint();
}
