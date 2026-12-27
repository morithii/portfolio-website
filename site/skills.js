/* Skills: pick an area, then a skill, to see what I did with it and where. The words live in the page, in data-says and data-where */
{
  const tabs = [...document.querySelectorAll('.areas button')];
  const [name, says, where] = document.getElementById('proof').children;

  function skill(b) {
    for (const o of b.parentElement.children) o.setAttribute('aria-pressed', o === b);
    name.textContent = b.textContent;
    says.textContent = b.dataset.says;
    where.textContent = b.dataset.where;
  }
  function area(t) {
    for (const o of tabs) {
      const kit = document.getElementById(o.getAttribute('aria-controls'));
      o.setAttribute('aria-selected', o === t);
      o.tabIndex = o === t ? 0 : -1;
      kit.hidden = o !== t;
      if (o === t) skill(kit.firstElementChild);
    }
  }
  for (const b of document.querySelectorAll('.kit button')) b.onclick = () => skill(b);
  tabs.forEach((t, i) => {
    t.onclick = () => area(t);
    t.onkeydown = e => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (!step) return;
      const next = tabs[(i + step + tabs.length) % tabs.length];
      area(next); next.focus();
    };
  });
}
