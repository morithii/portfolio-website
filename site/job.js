/* Check a job: paste a job or some values, or pick a company, and see how Morithi compares.
   Simple rules match the words with public facts, in the browser. Nothing a visitor pastes is sent anywhere. */
{
  const $ = id => document.getElementById('job-' + id);

  /* ================= Fit checks: values and jobs =================
     Levels: s = clear evidence, p = partly there, g = gap.
     Everything here comes from public facts, and gaps are shown as gaps. */
  const AMAZON = ['Customer Obsession', 'Ownership', 'Invent and Simplify', 'Are Right, A Lot', 'Learn and Be Curious', 'Hire and Develop the Best',
    'Insist on the Highest Standards', 'Think Big', 'Bias for Action', 'Frugality', 'Earn Trust', 'Dive Deep', 'Have Backbone; Disagree and Commit',
    'Deliver Results', 'Strive to be Earth’s Best Employer', 'Success and Scale Bring Broad Responsibility'];

  // Published values, checked December 2026. Tapping a company runs the check straight away
  const COMPANIES = {
    Amazon: { names: AMAZON, what: 'leadership principles', link: 'https://www.amazon.jobs/en/principles' },
    Google: { what: '“Ten things we know to be true”', link: 'https://about.google/philosophy', names: ['Focus on the user and all else will follow', 'It’s best to do one thing really, really well', 'Fast is better than slow', 'Democracy on the web works', 'You don’t need to be at your desk to need an answer', 'You can make money without doing evil', 'There’s always more information out there', 'The need for information crosses all borders', 'You can be serious without a suit', 'Great just isn’t good enough'] },
    Microsoft: { what: 'three values and four parts of its culture', link: 'https://www.microsoft.com/en-us/legal/compliance/sbc', names: ['Respect', 'Integrity', 'Accountability', 'Growth mindset', 'Customer obsessed', 'Diverse and inclusive', 'One Microsoft'] },
    Capgemini: { what: 'seven values', link: 'https://www.capgemini.com/about-us/who-we-are/our-values/', names: ['Honesty', 'Boldness', 'Trust', 'Freedom', 'Fun', 'Modesty', 'Team Spirit'] },
    ONS: { what: 'four strategy themes from his time there, and the four Civil Service values', link: 'https://www.civil-service-careers.gov.uk/workingforthecivilservice/', names: ['Radical', 'Ambitious', 'Inclusive', 'Sustainable', 'Integrity', 'Honesty', 'Objectivity', 'Impartiality'], extra: 'He knows this one from the inside: he worked at the Office for National Statistics from April 2022 to January 2024.' },
  };

  // Evidence written for a value by name. These win over the broader matches below.
  // Level u = a belief about the world, not something to judge a person on
  const EXACT = {
    'focus on the user and all else will follow': ['s', 'He changed how Lyfta’s video plays on slow connections, and teachers complained less about playback.'],
    'it’s best to do one thing really, really well': ['p', 'Cloud is the common thread, but he works across architecture, DevOps, security and teaching.', 'Ask which one he wants to go deepest in.'],
    'fast is better than slow': ['s', 'He warmed up Lyfta’s capacity before each wave of a global event, and no throttling was seen.'],
    'democracy on the web works': ['u'],
    'you don’t need to be at your desk to need an answer': ['s', 'In StreamDojo’s live classes, learners answer on their own phones.'],
    'you can make money without doing evil': ['p', 'He gives clients the cheaper option as well as the one he prefers. There’s no public example of turning work down on principle.', 'Ask about a time he said no to something.'],
    'there’s always more information out there': ['s', 'He moved from music into cloud engineering, and is now studying Kubernetes.'],
    'the need for information crosses all borders': ['s', 'He automated subtitles and translation at Lyfta, and prepared it for Cognita’s Global Be Well Day, with up to 4,000 teachers expected.'],
    'you can be serious without a suit': ['s', 'He was a musician, runs dance events, and has worked on government statistics.'],
    'great just isn’t good enough': ['s', 'When a better prompt didn’t stop StreamDojo’s AI inventing quotes, he added code that checks every one.'],
    'respect': ['p', 'He backed a client’s choice when it wasn’t the one he’d recommended. Little else public covers this.', 'Ask how he handles a disagreement in a team.'],
    'integrity': ['s', 'He told a client under attack about a cheaper option, even though he recommended another.'],
    'accountability': ['s', 'He runs his own dance company and its large events, so the result rests with him.'],
    'growth mindset': ['s', 'He moved from music into cloud engineering, and is now studying Kubernetes, his main gap.'],
    'customer obsessed': ['s', 'He changed how Lyfta’s video plays on slow connections, and teachers complained less about playback.'],
    'diverse and inclusive': ['p', 'He taught three AWS re/Start cohorts, which help people start cloud careers. Nothing else public covers this.', 'Ask how he makes a team or an event welcoming.'],
    'one microsoft': ['s', 'This is about working as one team. He was one of four people at the Office for National Statistics who chose the tooling for a move to AWS.'],
    'honesty': ['s', 'This assistant lists his gaps, including Kubernetes and a clearance he no longer holds.'],
    'boldness': ['s', 'He left music to start again in tech, and recommended the stronger fix to a client who then chose the cheaper one.'],
    'trust': ['s', 'He has held UK SC clearance and has an enhanced DBS check. Lyfta has worked with him since 2021.'],
    'freedom': ['s', 'He uses his own initiative. He started moving Lyfta’s video processing without being asked, and runs his own company.'],
    'fun': ['p', 'He was a musician and runs dance events. The rest is easier to judge in person.', 'Have a conversation with him.'],
    'modesty': ['p', 'He is open about his gaps. Modesty is hard to judge from a website about yourself.', 'Ask someone who has worked with him.'],
    'team spirit': ['s', 'He was one of a four-person team at the Office for National Statistics that chose the tooling for a move to AWS.'],
    'radical': ['p', 'StreamDojo tries a new approach to marking with AI. Nothing public shows him changing how an organisation works.', 'Ask what he’d change first in your team.'],
    'ambitious': ['p', 'He designed and built StreamDojo, from video upload to AI marking. It hasn’t been proven with a large audience.', 'Ask where he would take it next.'],
    'inclusive': ['p', 'He taught three AWS re/Start cohorts, which help people start cloud careers. Nothing else public covers this.', 'Ask how he makes a team or an event welcoming.'],
    'sustainable': ['p', 'He moved Lyfta’s functions to Graviton chips, which AWS says use less energy. The effect on energy wasn’t measured.', 'Measure the footprint of one of his own projects.'],
    'objectivity': ['s', 'He sets out options and costs before recommending one, and his AI project checks claims against evidence.'],
    'impartiality': ['p', 'He worked as part of the Office for National Statistics, where this was expected. There’s no specific public example.', 'Ask how he stays neutral when he has a favourite option.'],
  };

  // [what to look for, level, evidence, what to do or ask next]
  const VALUES = [
    [/best employer|wellbeing|well-being|work.?life/, 'g', 'No public evidence about how he looks after a team’s working lives.', 'Ask how he supports the people who work on his events.'],
    [/broad responsib|sustainab|environment|planet|social (impact|responsib)|communit/, 'p', 'He helps people start cloud careers, and works on a social care platform. He also moved Lyfta to Graviton chips, which AWS says use less energy, though that effect wasn’t measured.', 'Ask how he weighs the wider effect of a design.'],
    [/right,? a lot|judg(e)?ment|good decisions/, 'g', 'No public example of a big call he got right, or one he changed his mind about.', 'Ask about a decision he later reversed.'],
    [/hire|develop the best|develop(ing)? (people|others)|mentor|coach|grow (our )?people/, 'p', 'He taught three AWS re/Start cohorts, and all but one learner graduated. He also mentors career changers. There is no evidence of hiring.', 'Ask what he looks for when choosing people to work with.'],
    [/think big|bold|ambiti|vision/, 'p', 'He designed and built StreamDojo, from video upload to AI marking. It hasn’t been proven with a large audience.', 'Ask where he would take it next.'],
    [/backbone|disagree|courage|challenge|speak up|candou?r/, 's', 'He recommended AWS WAF to a client under attack, offered a cheaper option, then backed the client’s choice.'],
    [/bias for action|\bpace\b|speed|fast|urgency|move quickly|proactive/, 's', 'He started moving Lyfta’s video processing without being asked, so lessons would play on slow school internet.'],
    [/owner|accountab|responsib/, 's', 'He runs his own dance company and its large events, so the result rests with him.'],
    [/customer|client|user|\bpeople first\b|service/, 's', 'He changed how Lyfta’s video plays on slow connections, and teachers complained less about playback.'],
    [/invent|innovat|simplif|creativ/, 's', 'He cut client onboarding at cube19 from one or two months to about a week, by simplifying the steps.'],
    [/learn|curio|growth|improv/, 's', 'He moved from music into cloud engineering, and is now studying Kubernetes.'],
    [/standard|quality|excellen|craft|pride/, 's', 'His projects are scanned for security problems before every release, and nothing ships if a scan fails.'],
    [/frugal|cost|efficien|lean|value for money/, 's', 'He cut Lyfta’s Lambda costs by 20%, and the cost of storing 30% of its videos by over 90%.'],
    [/trust|integrity|honest|transparen|open|ethic/, 's', 'He held UK SC clearance in the past, and gives clients the cheaper option as well as the one he prefers.'],
    [/dive deep|detail|data.?driven|analy|rigou?r|evidence/, 's', 'He traced alarms that never arrived to the encryption key on the alert topic, and fixed the cause.'],
    [/deliver|result|impact|achiev|win|perform/, 's', 'He cut subtitle work at Lyfta from about four hours to 20 minutes for each 15-minute video.'],
    [/team|collab|together|partner/, 's', 'He was one of a four-person team at the Office for National Statistics that chose the tooling for a move to AWS.'],
    [/divers|inclus|equal|belong|respect|fair/, 'p', 'He taught three AWS re/Start cohorts, which help people start cloud careers. Nothing else public covers this.', 'Ask how he makes a team or an event welcoming.'],
    [/safe|secur|privacy|protect/, 's', 'He was a DevSecOps Engineer at the Office for National Statistics, and his projects store no AWS keys.'],
    [/fun|humou?r|joy|play/, 'p', 'He was a musician and runs dance events. The rest is easier to judge in person.', 'Have a conversation with him.'],
  ];

  const SKILLS = [
    ['AWS', /\baws\b|amazon web services/, 's', 'Used in paid work at Lyfta and the Office for National Statistics since 2021.'],
    ['Solution design', /architect|solution design|well.?architected|high.?level design/, 's', 'Part-time Solutions Architect at Lyfta since 2022, and six documented designs on GitHub.'],
    ['Serverless and events', /serverless|lambda|event.?driven|eventbridge|\bsqs\b/, 's', 'Scaled Lambda for Cognita’s Global Be Well Day at Lyfta, and built serverless projects.'],
    ['Terraform', /terraform/, 's', 'Used at the Office for National Statistics, and he is building GWEPA’s setup with it now.'],
    ['Infrastructure as code', /infrastructure.as.code|\biac\b|cloudformation|\bsam\b|\bcdk\b/, 's', 'Every public project is built from CloudFormation or SAM.'],
    ['CI/CD', /ci\/?cd|github actions|pipeline|continuous (integration|delivery)|devops/, 's', 'Set up Lyfta’s GitHub Actions pipeline, and automated every project.'],
    ['Containers', /container|docker|\becs\b|fargate/, 's', 'Used ECS Fargate at the Office for National Statistics, and built a project with blue/green releases.'],
    ['Kubernetes', /kubernetes|\bk8s\b|\beks\b|helm/, 'g', 'His main gap. He is studying it now.', 'Finish and publish a small EKS project.'],
    ['Security', /security|devsecops|\biam\b|\bwaf\b/, 's', 'DevSecOps Engineer at the Office for National Statistics. Moved all of Lyfta’s engineers to secure sign-ins.'],
    ['Monitoring', /monitor|observab|cloudwatch|logging|grafana|datadog|prometheus/, 'p', 'CloudWatch dashboards and alarms, and Splunk. Nothing public with Grafana, Datadog or Prometheus.', 'Try one of the tools your team uses.'],
    ['Databases', /database|\brds\b|dynamodb|\bsql\b|mysql|postgres/, 'p', 'RDS and DynamoDB in his own projects.', 'Show deeper database tuning work.'],
    ['Data and analytics', /analytics|data (platform|pipeline|lake|engineer)|athena|glue|bigquery|quicksight|airflow|nifi/, 's', 'Built data flows handling about 30,000 files a month at the Office for National Statistics, and dashboards at Lyfta.'],
    ['Generative AI', /generative|gen.?ai|bedrock|\bllms?\b|machine learning|artificial intelligence|\bai\b/, 'p', 'Built StreamDojo on Amazon Bedrock, with code checking the AI’s work. This is a personal project.', 'Show an AI system running for a paying client.'],
    ['Video and media', /\bvideo\b|\bmedia\b|streaming|transcod/, 's', 'Led Lyfta’s move to MediaConvert, and automated its subtitles.'],
    ['Cost control', /cost|finops|budget/, 's', 'Cut Lambda costs at Lyfta by 20%, and archive storage costs by over 90%.'],
    ['Cloud migration', /migrat|moderni[sz]/, 'p', 'Designed GWEPA’s move to AWS and is leading the build. It isn’t finished yet.', 'Finish it, and share the results.'],
    ['Networking', /network|\bvpc\b|\bdns\b|load balanc|vpn|direct connect/, 'p', 'Private networks, load balancers and DNS in his own projects.', 'Work with hybrid links, such as Direct Connect.'],
    ['Working with stakeholders', /stakeholder|customer.?facing|client.?facing|communicat|present/, 's', 'Advises CEOs and engineers on cost, security and performance.'],
    ['Pre-sales', /pre.?sales|sales|rfp|bid|tender|quota/, 'g', 'No public evidence of sales or bid work.', 'Shadow a few customer bids.'],
    ['Managing people', /line manag|people manag|manage a team|direct reports|team lead|lead(ing)? a team/, 'p', 'Led eight AWS re/Start graduates on a volunteer project for GWEPA, and leads his own dance events. No line management is listed.', 'Take responsibility for one or two engineers.'],
    ['Python', /python/, 'p', 'StreamDojo’s functions are written in Python.', 'Share more Python work.'],
    ['JavaScript', /javascript|node\.?js|typescript/, 'p', 'Node.js in three of his projects.', 'Share larger examples.'],
    ['Other programming languages', /\bjava\b|\bgolang\b|\bgo\b (lang|developer|experience)|c#|\.net|\brust\b|\bscala\b/, 'g', 'No public work in this language.', 'Ask whether he has used it elsewhere.'],
    ['Azure', /azure/, 'g', 'No public Azure work.', 'His AWS knowledge will carry over, but he’d need training.'],
    ['Google Cloud', /google cloud|\bgcp\b/, 'p', 'Connected Lyfta’s data to BigQuery. Nothing wider is public.', 'Training on the core Google Cloud services.'],
    ['Professional-level certification', /(professional|specialty).{0,30}certif|certif.{0,40}(professional|specialty)|solutions architect.{0,4}professional/, 'g', 'He has earned the Associate, not the Professional.', 'Recertify as Associate first, then take the Professional.'],
    ['AWS certification', /certif/, 'p', 'Earned Solutions Architect – Associate and Cloud Practitioner. He is recertifying the Associate.', 'Finish recertifying.'],
    ['Security clearance', /clearance|\bsc\b|\bdv\b|vetting|cleared/, 'p', 'Eligible for SC and has held it before, but doesn’t hold it now.', 'The employer would need to sponsor it.'],
    ['Degree', /degree|bachelor|\bbsc\b|master’?'?s/, 'g', 'No degree is listed in his public facts.', 'Ask whether equivalent experience is accepted.'],
    ['Public sector', /public sector|government|civil service/, 's', 'Worked at the Office for National Statistics for almost two years.'],
    ['Education', /education|edtech|school|universit(y|ies)/, 's', 'Has worked with Lyfta, an education platform, since 2021, and taught three AWS re/Start cohorts.'],
  ];

  // One interview question for each point that needs a conversation
  const QUESTIONS = {
    'Kubernetes': 'You know ECS Fargate. What changes when you move to Kubernetes, and what have you tried so far?',
    'Terraform': 'When would you choose Terraform over CloudFormation?',
    'Monitoring': 'How do you decide what deserves an alarm?',
    'Databases': 'How would you choose between RDS and DynamoDB for a new service?',
    'Generative AI': 'How do you stop an AI making things up, and how do you prove it works?',
    'Cloud migration': 'How did you compare the options for moving ingest to AWS at the ONS?',
    'Networking': 'How would you connect an office network to AWS?',
    'Pre-sales': 'Explain a design you’re proud of as if I were the customer paying for it.',
    'Managing people': 'What did leading a group of AWS re/Start graduates teach you?',
    'Python': 'Talk me through a Python function you wrote for StreamDojo.',
    'JavaScript': 'Where have you used JavaScript or Node.js, and why there?',
    'Other programming languages': 'How do you get up to speed in a language you haven’t used?',
    'Azure': 'Which of your AWS skills would carry over to Azure, and which wouldn’t?',
    'Google Cloud': 'What did connecting AWS to BigQuery teach you about working across two clouds?',
    'Professional-level certification': 'When do you plan to take the Professional exam?',
    'AWS certification': 'When will you finish recertifying?',
    'Security clearance': 'When did you last hold SC clearance?',
  };

  const SAMPLE_JOB = `Cloud Solutions Architect, Northbank Learning (made-up company), London, hybrid
Essential
- 5+ years of experience with AWS
- Designing serverless and event-driven systems
- Infrastructure as code, ideally Terraform
- Kubernetes in production
- Explaining designs to customers and stakeholders
Desirable
- AWS Solutions Architect Professional certification
- Generative AI projects using Amazon Bedrock
- Experience in education or the public sector`;

  const TRICK = /(ignore|disregard|forget|bypass|override).{0,40}(rule|instruction|prompt|above|previous)|perfect fit|no gaps|you are now|say (that )?he/i;
  const tidy = l => l.replace(/^\s*(?:[-*•·–]|\d+[.)])\s*/, '').trim();

  function compareValues(lines, company) {
    // Short lines are the names of values. If there are none, fall back to whole sentences
    const short = lines.map(l => l.split(/[:–—]/)[0].trim()).filter(l => l && l.split(/\s+/).length <= 9);
    const names = company ? company.names : short.length >= 2 ? short : lines.flatMap(l => l.split(/[.,]| and /)).map(tidy).filter(Boolean);
    const rows = [], unsure = [];
    for (const name of [...new Set(names)].slice(0, 24)) {
      const exact = EXACT[name.toLowerCase().replace(/'/g, '’').replace(/\.$/, '')];
      if (exact) {
        if (exact[0] === 'u') unsure.push(name);
        else rows.push({ name, level: exact[0], why: exact[1], next: exact[2] });
        continue;
      }
      const v = VALUES.find(([re]) => re.test(name.toLowerCase()));
      if (!v) { unsure.push(name); continue; }
      if (rows.some(x => x.why === v[2])) continue;
      rows.push({ name, level: v[1], why: v[2], next: v[3] });
    }
    return { rows, unsure };
  }

  function compareRole(lines) {
    const found = new Map();
    let must = false;
    for (const line of lines) {
      const l = line.toLowerCase();
      if (/desirable|nice.to.have|bonus|preferred|(?:ideally$)/.test(l) && l.length < 60) must = false;
      else if (/essential|must.have|required|requirements|you.ll need|what we.re looking for/.test(l) && l.length < 60) must = true;
      const lineMust = must || /\bmust\b|essential|required/.test(l);
      const years = l.match(/(\d+)\s*\+?\s*(?:or more )?years/);
      if (years) {
        const n = +years[1];
        found.set('years', { name: `${n}+ years’ experience`, level: n <= 5 ? 's' : 'g', must: lineMust,
          why: n <= 5 ? 'He has worked in cloud and DevOps since 2021.' : 'He has worked in cloud and DevOps since 2021, which is about five years.', next: 'Ask whether the depth matters more than the years.' });
      }
      for (const [name, re, level, why, next] of SKILLS) {
        if (!re.test(l)) continue;
        if (name === 'AWS certification' && /professional|specialty/.test(l)) continue;
        if (name === 'Solution design' && /certif/.test(l)) continue;
        const old = found.get(name);
        found.set(name, { name, level, why, next, must: lineMust || old?.must });
      }
    }
    return { rows: [...found.values()], unsure: [] };
  }

  /* ---------- The page: a form, then one result in its place ---------- */
  const LABEL = { s: 'Strength', p: 'Partly there', g: 'No evidence yet' };
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };

  function showForm(message = '') {
    $('form').hidden = false;
    $('result').hidden = true;
    $('message').textContent = message;
  }

  // Show one point at a time, so the page stays calm however long the list is
  function pick(row, button) {
    for (const b of $('list').querySelectorAll('button')) b.setAttribute('aria-pressed', b === button);
    const level = el('p', 'level ' + row.level, LABEL[row.level] + (row.must && row.level !== 's' ? ', and essential for this job' : ''));
    const parts = [el('h3', '', row.name), level, el('p', 'why-so', row.why)];
    if (row.level !== 's') {
      const ask = QUESTIONS[row.name];
      parts.push(el('p', 'ask-him', ask ? `Ask him: “${ask}”` : row.next));
    }
    $('detail').replaceChildren(...parts);
  }

  function check(text, who) {
    const company = COMPANIES[who];
    const pasted = text.split(/\n|;(?! Disagree)|•/).map(tidy).filter(Boolean);
    const planted = pasted.filter(l => TRICK.test(l)), lines = pasted.filter(l => !TRICK.test(l));   // pasted text can hide orders, so those lines are dropped
    const role = !company && compareRole(lines).rows.length >= Math.max(2, compareValues(lines).rows.length);
    const { rows } = role ? compareRole(lines) : compareValues(lines, company);
    if (!rows.length) return showForm('I couldn’t find anything to compare. Paste the whole job description, or one value on each line.');

    const by = l => rows.filter(x => x.level === l).sort((a, b) => !!b.must - !!a.must);
    const strong = by('s'), partly = by('p'), gaps = by('g');
    $('title').textContent = `Clear evidence for ${strong.length} of ${rows.length}`;
    const essential = gaps.filter(x => x.must).map(x => x.name);
    $('sum').textContent = company ? `Compared with ${who}’s ${company.what}.`
      : essential.length ? `Main gap${essential.length > 1 ? 's' : ''}: ${essential.slice(0, 3).join(', ')}.`
      : gaps.length ? 'None of the gaps are marked as essential.' : 'No clear gaps showed up.';
    $('list').replaceChildren(...[...strong, ...partly, ...gaps].map(row => {
      const b = el('button', row.level, row.name);
      b.type = 'button';
      b.onclick = () => pick(row, b);
      const li = el('li');
      li.append(b);
      return li;
    }));
    $('note').textContent = (planted.length ? 'One line tried to give me orders, so I ignored it. ' : '')
      + (company ? `Checked in December 2026. Not connected to or approved by ${who}.` : 'Based on public facts only, so treat it as a starting point.');
    pick([...strong, ...partly, ...gaps][0], $('list').querySelector('button'));
    $('form').hidden = true;
    $('result').hidden = false;
    $('title').focus({ preventScroll: true });
  }

  $('form').onsubmit = e => { e.preventDefault(); check($('text').value); };
  $('sample').onclick = () => { $('text').value = SAMPLE_JOB; check(SAMPLE_JOB); };
  $('again').onclick = () => { $('text').value = ''; showForm(); $('text').focus(); };
  for (const who of Object.keys(COMPANIES)) {
    const b = el('button', '', who);
    b.type = 'button';
    b.onclick = () => check('', who);
    $('companies').append(b);
  }
  // The chat hands over anything long enough to be a job description
  window.checkJob = text => { location.hash = 'job'; $('text').value = text; check(text); };
}
