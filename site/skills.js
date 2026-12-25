/* Skills: pick a skill to see the proof and where it was used, or pick a place to see every skill used there.
   The words live in the page itself, in data-says and data-used, so this file only moves them around. */
{
  const tools = document.querySelector('.tools');
  const skills = [...tools.querySelectorAll('button')];
  const places = [...document.querySelectorAll('.used button')];
  const proof = document.getElementById('proof');

  function choose(picked) {
    const isPlace = places.includes(picked);
    for (const b of [...skills, ...places]) b.setAttribute('aria-pressed', b === picked);
    tools.classList.toggle('by-place', isPlace);
    const at = b => b.dataset.used.split(' ');
    for (const b of skills) b.classList.toggle('lit', isPlace && at(b).includes(picked.dataset.place));
    for (const b of places) b.classList.toggle('lit', !isPlace && at(picked).includes(b.dataset.place));
    proof.firstElementChild.textContent = picked.textContent;
    proof.lastElementChild.textContent = picked.dataset.says;
    // On a small screen the proof may be out of view, so bring it back
    if (proof.getBoundingClientRect().top < 80) proof.parentElement.scrollIntoView({ block: 'start' });
  }
  for (const b of [...skills, ...places]) b.onclick = () => choose(b);
}
