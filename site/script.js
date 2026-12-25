/* Small working demos: the server map in the hero, StreamDojo's marking, the
   order queue and the blue/green release. The diagrams share one engine. */
{
  const $ = id => document.getElementById(id);
  const NS = 'http://www.w3.org/2000/svg';
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- Engine: moves dots along paths while a diagram is on screen ---------- */
  const scenes = [];
  let frame = 0, last = 0;

  function scene(svg, every, spawn) {
    const s = { svg, every, spawn, wait: 0, visible: false, dots: [], layer: svg.querySelector('.packets') };
    // Send one dot along a path, then call done(). ok() can cancel it halfway.
    s.send = (d, done = () => {}, ok = () => true) => {
      if (calm.matches) return done();              // no movement, same outcome
      const path = document.createElementNS(NS, 'path');
      path.setAttribute('d', d);
      const dot = document.createElementNS(NS, 'circle');
      dot.setAttribute('class', 'packet');
      dot.setAttribute('r', 6.5);
      dot.setAttribute('cx', -20);
      s.layer.append(dot);
      s.dots.push({ dot, path, length: path.getTotalLength(), at: 0, done, ok });
    };
    scenes.push(s);
    watcher.observe(svg);
    return s;
  }

  function tick(now) {
    const dt = Math.min(now - last, 50);
    last = now;
    for (const s of scenes.filter(s => s.visible)) {
      if ((s.wait -= dt) <= 0) { s.wait = s.every; s.spawn(); }
      for (const k of [...s.dots]) {
        k.at += .14 * dt;                           // speed in map units per millisecond
        if (!k.ok() || k.at >= k.length) {
          k.dot.remove();
          s.dots.splice(s.dots.indexOf(k), 1);
          if (k.ok()) k.done();
          continue;
        }
        const p = k.path.getPointAtLength(k.at);
        k.dot.setAttribute('cx', p.x);
        k.dot.setAttribute('cy', p.y);
      }
    }
    frame = scenes.some(s => s.visible) ? requestAnimationFrame(tick) : 0;
  }

  const watcher = new IntersectionObserver(entries => {
    for (const e of entries) scenes.find(s => s.svg === e.target).visible = e.isIntersecting;
    if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); }
  });

  // A 45-degree turn between two vertical runs, like a transit map
  const bend = (from, to, y) => {
    const d = Math.min(24, Math.abs(to - from) / 2), s = Math.sign(to - from);
    return `L${from} ${y - d} L${from + s * d} ${y} L${to - s * d} ${y} L${to} ${y + d}`;
  };
  const track = (d, extra = '') => `<path class="track" ${extra} d="${d}"/>`;
  const stop = (x, y, label) =>
    `<circle class="stop" cx="${x}" cy="${y}" r="12"/><text x="${x + 24}" y="${y + 6}">${label}</text>`;
  const stopBelow = (x, y, label) =>
    `<circle class="stop" cx="${x}" cy="${y}" r="12"/><text x="${x}" y="${y + 40}" text-anchor="middle">${label}</text>`;

  /* ---------- 1. Server map: click a server to take it offline ---------- */
  {
    const svg = $('map'), status = $('status');
    const REPLACE_AFTER = 6000; // milliseconds until a replacement is ready
    const servers = [{ n: 1, x: 65, up: true }, { n: 2, x: 190, up: true }, { n: 3, x: 330, up: true }];
    const stores = [120, 310];  // x positions of the database and shared files
    const top = 'M220 30 L220 205';
    const toServer = s => `M220 205 ${bend(220, s.x, 254)} L${s.x} 328`;
    const toStore = (s, x) => `M${s.x} 328 ${bend(s.x, x, 428)} L${x} 490`;

    svg.innerHTML = `
      <rect class="zone" x="14" y="286" width="232" height="86" rx="14"/>
      <rect class="zone" x="280" y="286" width="146" height="86" rx="14"/>
      <text class="zone-label" x="127" y="334" text-anchor="middle">Zone A</text>
      <text class="zone-label" x="390" y="334" text-anchor="middle">Zone B</text>
      ${track(top)}
      ${servers.map(s => `<g id="tracks${s.n}">${track(toServer(s))}${stores.map(x => track(toStore(s, x))).join('')}</g>`).join('')}
      <g class="packets"></g>
      ${stop(220, 30, 'Visitors')}${stop(220, 117, 'CloudFront')}${stop(220, 205, 'Load balancer')}
      ${stopBelow(120, 490, 'Database')}${stopBelow(310, 490, 'Shared files')}
      ${servers.map(s => `<g class="server" id="server${s.n}" role="button" tabindex="0">
        <circle class="hit" cx="${s.x}" cy="328" r="31"/><circle class="stop" cx="${s.x}" cy="328" r="21"/>
        <text x="${s.x}" y="335">${s.n}</text></g>`).join('')}`;

    // Update colours, screen-reader labels and the sentence under the map
    function show(message) {
      for (const s of servers) {
        const g = $('server' + s.n);
        g.classList.toggle('down', !s.up);
        g.setAttribute('aria-label', s.up ? `Take server ${s.n} offline` : `Server ${s.n} is offline, replacement starting`);
        g.setAttribute('aria-disabled', !s.up);
        $('tracks' + s.n).querySelectorAll('.track').forEach(t => t.classList.toggle('off', !s.up));
      }
      status.textContent = message;
    }

    function takeDown(s) {
      if (!s.up) return;
      s.up = false;
      const left = servers.filter(o => o.up).map(o => o.n);
      show(left.length
        ? `Server ${s.n} is offline. Visitors now use server${left.length > 1 ? 's' : ''} ${left.join(' and ')} while a replacement starts.`
        : 'All three are offline, so the site is down until a replacement starts.');
      setTimeout(() => {
        s.up = true;
        show(servers.every(o => o.up)
          ? 'The replacement is ready. All three servers are sharing the traffic again.'
          : `Server ${s.n} has been replaced and is taking visitors again.`);
      }, REPLACE_AFTER);
    }

    for (const s of servers) {
      const g = $('server' + s.n);
      g.addEventListener('click', () => takeDown(s));
      g.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); takeDown(s); }
      });
    }
    show(status.textContent);

    let turn = 0;
    const map = scene(svg, 420, () => map.send(top, () => {
      const ready = servers.filter(s => s.up);      // the load balancer's health check
      if (!ready.length) return;
      const s = ready[turn++ % ready.length], up = () => s.up;
      map.send(toServer(s), () => map.send(toStore(s, stores[Math.random() < .6 ? 0 : 1]), undefined, up), up);
    }));
  }

  /* ---------- 2. Order queue: break the processor, watch orders wait ---------- */
  {
    const svg = $('queue'), button = $('queue-button'), status = $('queue-status');
    const SLOTS = 8, listeners = [[70, 'Fulfilment'], [220, 'Email'], [370, 'Event log']];
    const intake = 'M220 26 L220 100', work = 'M220 150 L220 222';
    const fan = x => x === 220 ? 'M220 222 L220 318' : `M220 222 ${bend(220, x, 270)} L${x} 318`;
    let waiting = 0, broken = false, catchingUp = false, sinceWork = 0;

    svg.innerHTML = `
      ${track(intake)}${track(work, 'id="work-track"')}${listeners.map(([x]) => track(fan(x))).join('')}
      <g class="packets"></g>
      ${stop(220, 26, 'New orders')}
      <rect x="52" y="92" width="336" height="60" rx="16" fill="#2340d6"/>
      ${Array.from({ length: SLOTS }, (_, i) => `<rect class="slot" x="${66 + i * 39.5}" y="106" width="32" height="32" rx="7"/>`).join('')}
      <text x="52" y="82">Queue</text><text id="queue-more" x="388" y="82" text-anchor="end"></text>
      <circle class="stop" id="processor" cx="220" cy="222" r="14"/><text id="processor-label" x="246" y="229">Processing</text>
      ${listeners.map(([x, l]) => stopBelow(x, 318, l)).join('')}`;
    const slots = svg.querySelectorAll('.slot');

    function draw() {
      slots.forEach((s, i) => s.classList.toggle('full', i < waiting));
      $('queue-more').textContent = waiting ? `${waiting} waiting` : '';
    }

    button.addEventListener('click', () => {
      broken = !broken;
      catchingUp = !broken;
      $('processor').classList.toggle('broken', broken);
      $('work-track').classList.toggle('off', broken);
      $('processor-label').textContent = broken ? 'Offline' : 'Processing';
      button.textContent = broken ? 'Fix it' : 'Break the processing step';
      status.textContent = broken
        ? 'Processing is down, but new orders are still accepted and wait in the queue.'
        : 'Processing is back and working through the backlog. Nothing was lost.';
    });

    let beat = 0;
    const q = scene(svg, 300, () => {
      if (beat++ % 4 === 0) q.send(intake, () => { waiting++; draw(); });
      if (broken || !waiting || (!catchingUp && ++sinceWork % 2)) return;
      waiting--;
      draw();
      if (catchingUp && !waiting) {
        catchingUp = false;
        status.textContent = 'All caught up. Orders are processed as they arrive.';
      }
      q.send(work, () => listeners.forEach(([x]) => q.send(fan(x)))); // one event, three listeners
    });
  }

  /* ---------- 3. Blue/green release: switch traffic, then switch back ---------- */
  {
    const svg = $('release'), button = $('release-button'), status = $('release-status');
    const CHECK_FOR = 2600; // milliseconds spent checking the new version
    const top = 'M220 26 L220 120';
    const to = { blue: `M220 120 ${bend(220, 110, 175)} L110 236`, green: `M220 120 ${bend(220, 330, 175)} L330 236` };
    const box = (id, x, colour, name, n) => `<g class="version" id="${id}">
      <rect x="${x - 88}" y="232" width="176" height="112" rx="20" fill="${colour}"/>
      <text x="${x}" y="282" style="font-size:25px">${name}</text><text x="${x}" y="312">Version ${n}</text></g>`;
    let live = 'blue';

    svg.innerHTML = `
      ${track(top)}${track(to.blue, 'id="track-blue"')}${track(to.green, 'id="track-green"')}
      <g class="packets"></g>
      ${stop(220, 26, 'Customers')}${stop(220, 120, 'Load balancer')}
      ${box('blue', 110, '#2340d6', 'Blue', 1)}${box('green', 330, '#08775a', 'Green', 2)}`;

    function show(greenRunning) {
      for (const v of ['blue', 'green']) $('track-' + v).classList.toggle('off', live !== v);
      $('green').classList.toggle('idle', !greenRunning);
    }
    show(false);

    button.addEventListener('click', () => {
      if (live === 'green') {                       // rolling back needs no rebuild
        live = 'blue';
        show(false);
        button.textContent = 'Release version 2';
        status.textContent = 'Rolled back. Customers are on version 1 again.';
        return;
      }
      show(true);
      button.disabled = true;
      status.textContent = 'Version 2 is running and being checked. Customers are still on version 1.';
      setTimeout(() => {
        live = 'green';
        show(true);
        button.disabled = false;
        button.textContent = 'Roll back';
        status.textContent = 'Checks passed. Customers are on version 2, and version 1 is on standby.';
      }, CHECK_FOR);
    });

    const r = scene(svg, 480, () => r.send(top, () => r.send(to[live])));
  }

  /* ---------- 4. StreamDojo: how an answer is marked (sample answers) ---------- */
  {
    // Text inside [ ] is the learner's own words, quoted as evidence
    const samples = {
      full: { text: 'If [one zone has a power cut, those servers go down]. The load balancer then [sends visitors to the servers in the other zone], so the site stays up.',
        covered: [true, true], verdict: 'Both ideas covered. The question comes back later, just as it starts to fade.' },
      half: { text: 'Because [a whole zone can fail], so it is safer to have two of them.',
        covered: [true, false], verdict: 'One idea is missing, so the learner is sent to the right moment in the video.' },
      words: { text: 'Zones, failover, load balancer, high availability.',
        covered: [false, false], verdict: 'No credit. The right words without an explanation don’t show understanding.' },
    };
    const ideas = ['A whole zone can fail', 'Traffic moves to the healthy zone'];
    const icon = ok => `<svg viewBox="0 0 26 26" aria-hidden="true"><circle cx="13" cy="13" r="11" fill="${ok ? '#fff' : 'none'}" stroke="#fff" stroke-width="2.5"/>${
      ok ? '<path d="M8 13.5l3.5 3.5L18 9.5" fill="none" stroke="#2340d6" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>' : ''}</svg>`;
    const buttons = document.querySelectorAll('[data-answer]');

    function mark(name) {
      const s = samples[name];
      buttons.forEach(b => b.setAttribute('aria-pressed', b.dataset.answer === name));
      $('answer').innerHTML = s.text.replace(/\[(.+?)\]/g, '<mark>$1</mark>');
      $('ideas').innerHTML = ideas.map((idea, i) => `<li>${icon(s.covered[i])}${idea}<span>${s.covered[i] ? 'Covered' : 'Missing'}</span></li>`).join('');
      $('verdict').textContent = s.verdict;
    }
    buttons.forEach(b => b.addEventListener('click', () => mark(b.dataset.answer)));
    mark('full');
  }
}
