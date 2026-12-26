/* The AI assistant: one question, one answer. Questions go to Claude on Amazon Bedrock, through /api/ask on this same address.
   If it can't be reached, simple rules answer instead, and the note under the bar says so. */
{
  const $ = id => document.getElementById('ai-' + id);  // every id here starts with ai-
  const { defences, read, outcomes, isAttack, makeGates } = window.assistantRules;
  const gates = makeGates($('gates'));           // the five defences, which light up as a question passes through
  const nameOf = id => defences.find(d => d[0] === id)[1].toLowerCase();
  let busy = false;
  let offline = false;                          // true once the real assistant can't be reached
  let left = null;                              // questions left today, from the real assistant

  // Where on this site to read more, from the name of the source
  const seeAlso = [[/StreamDojo|project/i, 'projects', 'See the projects'], [/How I design/, 'design', 'See how I design'], [/Outside work/, 'hobbies', 'See my hobbies'],
    [/Skills/, 'skills', 'See my skills'], [/CV|Lyfta|ONS|Caretilt|GWEPA|Training|Earlier|Leadership|Client|Certif/, 'experience', 'See my experience'], [/Contact|Availab|Quick/, 'contact', 'Get in touch']];

  // Adds one message. textContent only, so a message can never become page code.
  // more is one [page, words] link underneath, cost is what the answer cost, and again is a button to run next to it
  function add(who, text, more, cost, again) {
    const d = document.createElement('div');
    d.className = who;
    if (who === 'ai') text.split(' ').forEach((word, i) => {   // answers appear a word at a time
      const w = document.createElement('span');
      w.textContent = word;
      w.style.animationDelay = Math.min(i * 28, 1400) + 'ms';
      d.append(i ? ' ' : '', w);
    });
    else d.textContent = text;
    if (more || cost) {
      const s = document.createElement('small');
      if (more) { const a = document.createElement('a'); a.href = '#' + more[0]; a.textContent = more[1]; s.append(a); }
      if (cost) { const c = document.createElement('em'); c.textContent = cost; s.append(c); }
      if (again) { const b = document.createElement('button'); b.type = 'button'; b.className = 'plain'; b.textContent = again[0]; b.onclick = again[1]; s.append(b); }
      d.append(s);
    }
    $('log').append(d);
    if ($('log').children.length > 40) $('log').firstChild.remove();
    $('log').scrollTop = $('log').scrollHeight;
    return d;
  }
  const linkFor = source => seeAlso.find(([re]) => re.test(source))?.slice(1);

  // The meter: what this visitor has spent today, and what everyone has spent this month. Money arrives in millionths of a dollar
  const cents = n => (n / 10000).toFixed(n && n < 1000 ? 2 : 1).replace(/\.0$/, '');
  function meter(spending) {
    if (!spending) return;
    const { visitor: [mine, myLimit], month: [all, allLimit] } = spending;
    $('mine').textContent = `${cents(mine)} of ${cents(myLimit)} cents`;
    $('all').textContent = `$${(all / 1e6).toFixed(2)} of $${allLimit / 1e6}`;
    $('mine-bar').style.width = Math.min(100, 100 * mine / myLimit) + '%';
    $('all-bar').style.width = Math.min(100, 100 * all / allLimit) + '%';
  }
  // When the page is opened, the meter is filled with the real numbers. Looking is free
  let looked = false;
  async function look() {
    if (looked || document.documentElement.dataset.at !== 'assistant') return;
    looked = true;
    meter((await send({ spending: true }))?.spending);
  }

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

  // The stand-in, for when the real one is away
  async function byRules(guess) {
    if (guess.kind === 'fact') { await gates.walk({ pace: 260 }); return add('ai', guess.fact[1], linkFor(guess.fact[2])); }
    const plan = outcomes[guess.kind] || outcomes.unknown;
    const id = defences.map(d => d[0]).find(d => plan[d]);
    await gates.walk({ stopAt: id, pace: 260 });
    add('ai', plan[id][1], isAttack(guess.kind) ? ['attack', `Stopped by the ${nameOf(id)}. See how`] : null);
  }

  // useAI skips the saved answers
  async function run(text, useAI) {
    text = text.trim();
    if (busy || !text) return;
    // Long or many-line messages are pasted jobs, which have a page of their own
    if (text.length > 300 || text.split('\n').length > 3) return window.checkJob(text);
    $('box').classList.add('started');
    $('new').hidden = false;
    add('you', text);
    asked.add(text);
    const guess = read(text);
    gates.clear();
    if (guess.kind === 'hello') add('ai', 'Hello! Ask me anything about Morithi’s work.');
    else if (guess.kind === 'role' || guess.kind === 'values') add('ai', 'I can compare him with your job or your company’s values, and show the gaps as well as the strengths.', ['job', 'Check a job']);
    // The suggested questions have answers I wrote myself, so they need no AI and cost nothing
    else if (!useAI && guess.kind === 'fact' && suggestions.includes(text)) {
      add('ai', guess.fact[1], linkFor(guess.fact[2]), 'Saved answer: instant and free', offline ? null : ['Ask the AI instead', () => run(text, true)]);
    }
    else {
      busy = true; $('send').disabled = true;
      let reply = null;
      if (!offline) {
        // The first two checks are quick. The third is Claude reading the facts, so it stays lit until the reply comes back
        const began = performance.now();
        let seconds = 0;
        const asking = send({ question: text }).finally(() => { seconds = (performance.now() - began) / 1000; });
        await gates.walk({ to: 2, pace: 260 });
        gates.now('access');
        reply = await asking;
        offline = !reply;
        if (reply) reply.seconds = seconds;
      }
      if (!reply) await byRules(guess);
      else {
        const stopAt = reply.stopped_by || null;
        if (stopAt === 'limit' || stopAt === 'question') await gates.walk({ stopAt, pace: 120 });
        else await gates.walk({ from: 2, stopAt, pace: 160 });
        if (typeof reply.questions_left === 'number') left = reply.questions_left;
        add('ai', reply.text, reply.status === 'answer' ? linkFor(reply.sources?.join(', ') || '')
          : reply.stopped_by === 'question' ? ['attack', 'Stopped by the input screening. See how'] : null,
        typeof reply.cost === 'number' ? `Cost ${(reply.cost / 10000).toFixed(2)} cents, took ${reply.seconds.toFixed(1)} seconds` : null);
        meter(reply.spending);
      }
      busy = false; $('send').disabled = false;
      about();
    }
    showOptions();
  }

  // Three suggestions. Ones already asked drop out, so there are always fresh ones
  const suggestions = ['Quick facts', 'What’s his biggest achievement?', 'When could he start?', 'What’s his weakness?', 'What is StreamDojo?', 'How has he cut costs?',
    'What is he working on now?', 'Has he handled an incident?', 'Has he used Kubernetes?', 'How does he deploy safely?', 'A trade-off he made?', 'Has he handled sudden traffic?',
    'What role is he looking for?', 'How has he improved security?', 'Has he led people?', 'Does he have security clearance?', 'What certifications does he have?', 'Has he used Oracle Cloud?',
    'Tell me about something that went wrong', 'What has he done with video?', 'How does he win over senior people?'];
  const asked = new Set();
  function showOptions() {
    let list = suggestions.filter(q => !asked.has(q));
    if (list.length < 3) { asked.clear(); list = suggestions; }
    $('asks').replaceChildren(...list.slice(0, 3).map(q => { const b = document.createElement('button'); b.type = 'button'; b.textContent = q; b.onclick = () => run(q); return b; }));
  }

  // Always says honestly what is answering
  function about() {
    $('about').textContent = offline ? 'The AI can’t be reached right now, so simple rules are answering.'
      : 'Claude on Amazon Bedrock. It can make mistakes. Questions aren’t saved.' + (left !== null && left < 4 ? ` ${left} left today.` : '');
  }

  // The bar grows with the text. Enter sends, and Shift with Enter starts a new line
  const grow = () => { $('q').style.height = 'auto'; $('q').style.height = Math.min($('q').scrollHeight, 200) + 'px'; };
  $('q').oninput = grow;
  $('q').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('form').requestSubmit(); } };
  $('form').onsubmit = e => { e.preventDefault(); if (busy) return; const t = $('q').value; $('q').value = ''; grow(); run(t); };
  $('new').onclick = () => {
    if (busy) return;
    $('log').replaceChildren();
    gates.clear();
    asked.clear();
    $('box').classList.remove('started');
    $('new').hidden = true;
    showOptions();
    $('q').focus({ preventScroll: true });
  };
  $('why').onclick = () => $('costs').showModal();
  $('costs').addEventListener('click', e => { if (e.target === $('costs')) $('costs').close(); });
  addEventListener('pagechange', look);
  look();
  showOptions();
  about();
}
