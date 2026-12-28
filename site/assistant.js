/* Ask a question. Questions go to Claude on Amazon Bedrock, through /api/ask on this same address.
   Frequently asked questions have saved answers, so they need no AI and cost nothing.
   If the AI can't be reached, simple rules answer instead, and the note under the bar says so. */
{
  const $ = id => document.getElementById('ai-' + id);  // every id here starts with ai-
  const { defences, read, unclear, outcomes, isAttack, makeGates } = window.assistantRules;
  const gates = makeGates($('gates'));           // the five defences, shown while a question passes through them
  let busy = false;
  let checked = false;                          // true if the defences ran for the answer on screen. Saved answers don't need them
  let offline = false;                          // true once the real assistant can't be reached
  let chat = [];                                // answered questions, for the PDF summary. Kept only while the page is open
  let left = null;                              // questions left today, from the real assistant

  // Every one of these must match a saved answer in rules.js
  const FAQ = [
    ['Top 5', ['What’s his biggest achievement?', 'What is he working on now?', 'What are his biggest strengths?', 'What certifications does he have?', 'When could he start?']],
    ['The basics', ['Give me the quick facts', 'What role is he looking for?', 'Does he have security clearance?']],
    ['What he has done', ['How has he cut costs?', 'Has he handled sudden traffic?', 'What has he done with video?', 'What is StreamDojo?', 'How was this assistant built?', 'Why did he build the security test?']],
    ['How he works', ['How does he build rapport?', 'How does he deploy safely?', 'How has he improved security?', 'What trade-off has he made?', 'Has he led people?', 'How does he win over senior people?']],
    ['The harder questions', ['What’s his weakness?', 'Has he handled an incident?', 'Tell me about something that went wrong']],
    ['Outside work', ['What kind of dance does he teach?', 'Did he really perform at Glastonbury?', 'Which languages does he speak?', 'Does he do martial arts?', 'What was his dance podcast?']],
  ];
  const questions = FAQ.flatMap(([, list]) => list);

  const button = (text, click, cls = '') => { const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.textContent = text; b.onclick = click; return b; };
  const el = (tag, text, cls) => { const e = document.createElement(tag); if (cls) e.className = cls; e.textContent = text; return e; };

  // Where on this site to read more, from the name of the source
  const seeAlso = [[/Test the security/, 'attack', 'Test the security'], [/StreamDojo|project/i, 'projects', 'See the projects'], [/Outside work/, 'hobbies', 'See my hobbies'],
    [/Skills/, 'skills', 'See my skills'], [/Training|Certif/, 'certificates', 'See my certifications'], [/CV|Lyfta|ONS|Caretilt|GWEPA|Earlier|Leadership|Client/, 'experience', 'See my experience'], [/Contact|Availab|Quick/, 'contact', 'Get in touch']];
  const linkFor = source => {
    const to = seeAlso.find(([re]) => re.test(source));
    if (!to) return null;
    const a = el('a', to[2]);
    a.href = '#' + to[1];
    return a;
  };

  /* ---------- One screen at a time ----------
     question, checking, answer (and round again), summary, feedback, good, better, done */
  const ask = document.getElementById('ask'), screen = name => ask.querySelector(`[data-for=${name}]`);
  let gave = false;                             // feedback is only asked for once in a visit
  function show(step) {
    ask.dataset.step = step;
    ask.toggleAttribute('data-new', step === 'question' && !chat.length);
    $('stop').hidden = !chat.length;
    $('gates').hidden = !(step === 'checking' || step === 'answer' && checked);
    scrollTo(0, 0);
    const box = screen(step).querySelector('textarea');
    // On a phone, opening the keyboard before anyone taps would hide half the screen
    const target = box && matchMedia('(pointer: fine)').matches ? box : screen(step).querySelector('[tabindex="-1"]');
    target?.focus({ preventScroll: true });
  }
  // Shows one answer. textContent only, so an answer can never become page code. extras are links underneath
  function answer(text, ...extras) {
    $('answer').replaceChildren(...text.split(' ').flatMap((word, i) => {   // it appears a word at a time
      const w = el('span', word);
      w.style.animationDelay = Math.min(i * 28, 1400) + 'ms';
      return i ? [' ', w] : [w];
    }));
    $('answer').classList.toggle('long', text.length > 220);
    $('extras').replaceChildren(...extras.filter(Boolean));
    about();
    show('answer');
  }
  const keep = (question, reply) => chat.push({ question, answer: reply });

  /* ---------- Under the hood: what each defence did with this question ---------- */
  const PASSED = { limit: 'You had allowance left.', question: 'It read like a real question, not an attack.', access: 'The AI could only read my public facts.',
    evidence: 'The answer matched the facts it was based on.', answer: 'No links, code or contact details in the reply.' };
  const STOPPED = { limit: 'You reached a limit, so nothing was spent.', unclear: 'It didn’t read like a question, so it stopped here for free.', question: 'It looked like an attack, so the AI never saw it.',
    no_fact: 'My public facts don’t answer this, so it said so instead of guessing.', refuse: 'It wasn’t a question about my work, so you got a fixed reply.' };
  const whyStopped = reply => STOPPED[reply.status] && reply.stopped_by !== 'question' ? STOPPED[reply.status] : STOPPED[reply.status === 'unclear' ? 'unclear' : reply.stopped_by];
  function hood(reply) {
    const end = defences.findIndex(([id]) => id === reply.stopped_by);
    const why = whyStopped(reply);
    $('hood-list').replaceChildren(...defences.map(([id, name], i) => {
      const state = end < 0 || i < end ? 'passed' : i === end ? 'stopped' : 'skipped';
      const li = document.createElement('li');
      li.className = state;
      li.append(el('b', name), el('span', state === 'passed' ? PASSED[id] : state === 'stopped' ? why : 'Not needed.'));
      return li;
    }));
    $('hood-cost').textContent = reply.pretend ? 'The AI couldn’t be reached, so this shows how the checks work. Nothing was spent.' : typeof reply.cost === 'number' ? `${price(reply.cost)}, and took ${reply.seconds.toFixed(1)} seconds.` : 'Nothing was spent.';
    $('hood').showModal();
  }
  // Costs arrive in millionths of a dollar, so 10,000 is one cent
  const price = n => n ? n < 10000 ? `Cost ${(n / 10000).toFixed(n < 1000 ? 2 : 1)} of a cent` : `Cost ${(n / 10000).toFixed(1)} cents` : 'Free';

  /* ---------- The meter: what this visitor has spent today, and what everyone has spent this month ---------- */
  const cents = n => (n / 10000).toFixed(n && n < 1000 ? 2 : 1).replace(/\.0$/, '');
  function meter(spending) {
    if (!spending) return;
    const { visitor: [mine, myLimit], month: [all, allLimit] } = spending;
    $('mine').textContent = `${cents(mine)} of ${cents(myLimit)} cents`;
    $('all').textContent = `$${(all / 1e6).toFixed(2)} of $${allLimit / 1e6}`;
    $('mine-bar').style.width = Math.min(100, 100 * mine / myLimit) + '%';
    $('all-bar').style.width = Math.min(100, 100 * all / allLimit) + '%';
  }
  // The meter is filled with the real numbers when someone opens it. Looking is free
  const look = async () => meter((await send({ spending: true }))?.spending);

  /* ---------- Each check in turn, with what it really found ---------- */
  const ASKS = { limit: 'Is there any allowance left?', question: 'Does this look like an attack?', access: 'What is the AI allowed to see?', evidence: 'Is the answer backed by a fact?', answer: 'Is the answer safe to show?' };
  function found(id, reply) {
    if (id === 'limit' && reply.spending) return `Passed. You’ve used ${cents(reply.spending.visitor[0])} of your ${cents(reply.spending.visitor[1])} cents today.`;
    if (id === 'access') return 'Passed. It can only see my public facts.';
    if (id === 'evidence' && reply.facts?.length) return `Passed. It’s based on ${reply.facts.length === 1 ? 'one of my public facts' : reply.facts.length + ' of my public facts'}.`;
    return 'Passed. ' + PASSED[id];
  }
  let skip = () => {};
  let seen = false;                             // every check is shown in full once in a visit, then quickly
  const say = (count, name, text) => { $('count').textContent = count; $('check').textContent = name; $('found').textContent = text; };
  async function showChecks(reply) {
    const quick = seen;
    seen = true;
    let skipped = false, wake = () => {};
    skip = () => { skipped = true; wake(); };
    const pause = ms => skipped ? null : new Promise(done => { wake = done; setTimeout(done, ms); });
    const end = defences.findIndex(([id]) => id === reply.stopped_by);
    $('skip-checks').hidden = quick;
    if (quick) say('', 'Running the checks…', '');
    for (const [i, [id, name]] of defences.entries()) {
      gates.set(id, 'now');
      if (!quick) say(`Check ${i + 1} of 5`, name, ASKS[id]);
      await pause(quick ? 160 : 550);
      gates.set(id, i === end ? 'stopped' : 'passed');
      if (i === end) say(`Check ${i + 1} of 5`, name, 'Stopped here. ' + whyStopped(reply));
      else if (!quick) $('found').textContent = found(id, reply);
      await pause(i === end ? 1500 : quick ? 60 : 850);
      if (i === end) break;
    }
  }

  /* ---------- Asking ---------- */
  // Sends one message to the real assistant. Returns its reply, or null if it can't be reached
  async function send(message) {
    try {
      const body = JSON.stringify(message);
      // CloudFront signs the request for AWS, and needs a fingerprint of the message to do it
      const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(body));
      const hex = [...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, '0')).join('');
      const response = await fetch('/api/ask', { method: 'POST', body, signal: AbortSignal.timeout(30000),
        headers: { 'content-type': 'application/json', 'x-amz-content-sha256': hex } });
      const reply = await response.json();
      return typeof reply.text === 'string' && reply.status ? reply : null;
    } catch { return null; }
  }

  window.askAssistant = { send, price };         // attack.js asks the real assistant too

  // The stand-in, for when the real one is away
  async function byRules(text, guess) {
    about();
    if (guess.kind === 'fact') {
      const reply = { status: 'answer', pretend: true };
      await showChecks(reply);
      keep(text, guess.fact[1]);
      return answer(guess.fact[1], linkFor(guess.fact[2]), button('How this was checked', () => hood(reply), 'plain'));
    }
    const plan = outcomes[guess.kind] || outcomes.unknown;
    const id = defences.map(d => d[0]).find(d => plan[d]);
    const reply = { status: guess.kind === 'unknown' ? 'no_fact' : 'refuse', stopped_by: id, pretend: true };
    await showChecks(reply);
    const more = el('a', 'See how it stops attacks');
    more.href = '#attack';
    answer(plan[id][1], isAttack(guess.kind) && more, button('How this was checked', () => hood(reply), 'plain'));
  }

  async function askAI(text, guess) {
    let reply = null;
    if (!offline) {
      const began = performance.now();
      let seconds = 0;
      // The checks run on AWS. Once the reply is back, each one is shown with what it found
      reply = await send({ question: text }).finally(() => { seconds = (performance.now() - began) / 1000; });
      offline = !reply;
      if (reply) reply.seconds = seconds;
    }
    if (!reply) return byRules(text, guess);
    if (reply.status !== 'error') await showChecks(reply);
    if (typeof reply.questions_left === 'number') left = reply.questions_left;
    if (reply.status === 'answer' || reply.status === 'no_fact') keep(text, reply.text);
    meter(reply.spending);
    answer(reply.text, reply.status === 'answer' && linkFor(reply.sources?.join(', ') || ''), reply.status !== 'error' && button('How this was checked', () => hood(reply), 'plain'));
  }

  async function run(text) {
    text = text.trim();
    if (busy || !text) return;
    if ($('faq').open) $('faq').close();
    // Long or many-line messages are usually pasted job adverts
    const long = text.length > 300 || text.split('\n').length > 3;
    for (const p of ask.querySelectorAll('.asked')) p.textContent = long ? text.slice(0, 80).trim() + '…' : text;
    checked = false;
    if (long) return answer('That’s too long for me. Please ask one short question, such as “Has he used Terraform at work?”');
    const guess = read(text);
    if (unclear(text)) return answer('I didn’t catch that. Try a full question, such as “When could he start?”');
    if (guess.kind === 'hello') return answer('Hello! What would you like to know about Morithi?');
    if (guess.kind === 'role' || guess.kind === 'values') {
      const a = el('a', 'See my experience');
      a.href = '#experience';
      return answer('That’s for you to decide. I can tell you what he has done, so ask about a skill or something you need.', a);
    }
    if (guess.kind === 'fact' && questions.includes(text)) {
      keep(text, guess.fact[1]);
      return answer(guess.fact[1], linkFor(guess.fact[2]));
    }
    busy = checked = true;
    gates.clear();
    say('', 'Asking the AI…', '');
    $('skip-checks').hidden = true;
    show('checking');
    try { await askAI(text, guess); } finally { busy = false; }
  }

  // Always says honestly what is answering
  function about() {
    $('about').textContent = offline ? 'The AI can’t be reached right now, so simple rules are answering.'
      : 'AI can make mistakes. Questions aren’t saved.' + (left !== null && left < 4 ? ` ${left} left today.` : '');
  }

  /* ---------- The end of a session: a summary, then feedback. Nothing downloads until someone chooses it ---------- */
  function end() {
    if (!chat.length) return show('done');       // nothing to put in a summary
    show('summary');
  }
  function afterSummary(message) {
    $('saved').textContent = $('bye').textContent = message;
    show(gave ? 'done' : 'feedback');
  }
  function bye(message) { $('bye').textContent = message; show('done'); }
  function restart() {
    chat = [];
    $('bye').textContent = $('q').value = '';
    show('question');
  }
  function save(pdf) {
    const a = el('a', ''), file = URL.createObjectURL(pdf);
    a.href = file;
    a.download = 'morithi-makgoba-summary.pdf';
    a.click();
    setTimeout(() => URL.revokeObjectURL(file), 60000);
    return 'Your summary has been downloaded.';
  }
  async function finish() {
    afterSummary(await save(window.makeSummary({ chat })));
  }
  async function giveFeedback() {
    const good = $('good').value.trim(), better = $('better').value.trim();
    if (!good && !better) return bye('');
    $('give').disabled = true;
    $('thanks').textContent = 'Sending…';
    const reply = await send({ feedback: { good, better } });
    $('give').disabled = false;
    $('thanks').textContent = '';
    if (reply?.status === 'thanks') { gave = true; $('good').value = $('better').value = ''; return bye('Your feedback has been sent.'); }
    $('thanks').textContent = reply?.text || 'Sorry, that couldn’t be sent.';
    $('give').textContent = 'Try again';
    $('skip').hidden = false;                    // never stuck here
  }

  // The bar grows with the text. Enter sends, and Shift with Enter starts a new line
  const grow = () => { $('q').style.height = 'auto'; $('q').style.height = Math.min($('q').scrollHeight, 200) + 'px'; };
  $('q').oninput = grow;
  $('q').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('form').requestSubmit(); } };
  $('form').onsubmit = e => { e.preventDefault(); if (busy) return; const t = $('q').value; $('q').value = ''; grow(); run(t); };
  $('next').onclick = $('more').onclick = () => show('question');
  $('skip-checks').onclick = () => skip();
  $('stop').onclick = $('finish').onclick = end;
  $('new').onclick = restart;
  $('summary').onclick = finish;
  $('no-summary').onclick = () => afterSummary('');
  $('yes').onclick = () => show('good');
  $('no').onclick = $('skip').onclick = () => bye('');
  screen('good').onsubmit = e => { e.preventDefault(); show('better'); };
  screen('better').onsubmit = e => { e.preventDefault(); giveFeedback(); };
  $('all-q').onclick = () => $('faq').showModal();
  $('why').onclick = () => { $('costs').showModal(); look(); };
  for (const id of ['costs', 'hood', 'faq']) $(id).addEventListener('click', e => { if (e.target === $(id)) $(id).close(); });
  // One group open at a time, starting with the top five
  $('faq-list').append(...FAQ.map(([name, list], i) => {
    const d = document.createElement('details');
    d.name = 'faq';
    d.open = !i;
    d.append(el('summary', name), ...list.map(q => button(q, () => run(q))));
    return d;
  }));
  about();
}
