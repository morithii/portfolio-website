/* Personal page: one topic open at a time */
{
  const acts = [...document.querySelectorAll('.act')];
  for (const a of acts) a.onclick = () => {
    for (const b of acts) { b.setAttribute('aria-expanded', b === a); b.nextElementSibling.hidden = b !== a; }
  };
}
