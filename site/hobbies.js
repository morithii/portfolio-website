/* Personal page: one topic open at a time, and a button that takes its question to the AI assistant */
{
  const acts = [...document.querySelectorAll('.act')];
  for (const a of acts) a.onclick = () => {
    for (const b of acts) { b.setAttribute('aria-expanded', b === a); b.nextElementSibling.hidden = b !== a; }
  };
  for (const b of document.querySelectorAll('[data-ask]')) b.onclick = () => {
    location.hash = 'assistant';
    document.getElementById('ai-q').value = b.dataset.ask;
    document.getElementById('ai-form').requestSubmit();
  };
}
