/* Everything a member can fill in. The editor draws its forms from this list, and the builder checks every site against it */

export const TOOLS = {
  apigateway: 'API Gateway', athena: 'Athena', autoscaling: 'Auto Scaling', bedrock: 'Bedrock', budgets: 'Budgets', cloudformation: 'CloudFormation', cloudfront: 'CloudFront', cloudwatch: 'CloudWatch',
  codepipeline: 'CodePipeline', cognito: 'Cognito', dynamodb: 'DynamoDB', ec2: 'EC2', fargate: 'ECS Fargate', transcoder: 'Elastic Transcoder', eventbridge: 'EventBridge', glue: 'Glue', iam: 'IAM', lambda: 'Lambda',
  mediaconvert: 'MediaConvert', quicksight: 'QuickSight', rds: 'RDS', route53: 'Route 53', s3: 'S3', glacier: 'S3 Glacier', ses: 'SES', sns: 'SNS', sqs: 'SQS', stepfunctions: 'Step Functions', transcribe: 'Transcribe',
  translate: 'Translate', vpc: 'VPC', waf: 'WAF',
  airflow: 'Airflow', bigquery: 'BigQuery', docker: 'Docker', github: 'GitHub Actions', heroku: 'Heroku', kubernetes: 'Kubernetes', linux: 'Linux', nifi: 'NiFi', powershell: 'PowerShell', python: 'Python', rest: 'REST APIs',
  rails: 'Ruby on Rails', salesforce: 'Salesforce', scanning: 'Security scans', splunk: 'Splunk', sql: 'SQL', terraform: 'Terraform', twilio: 'Twilio', windows: 'Windows Server', other: 'Something else',
};
export const NOT_AWS = new Set('airflow bigquery docker github heroku kubernetes linux nifi powershell python rails rest salesforce scanning splunk sql terraform twilio windows other'.split(' '));
export const TYPES = ['AI', 'Serverless', 'Containers', 'Websites', 'Data', 'Security', 'Automation'];
export const BADGES = { cloud: 'Cloud', design: 'Architecture', code: 'Coding', study: 'Course' };
/* Each choice is a pair of colours for buttons, which have white words on them, then a brighter pair for words and links on a dark page.
   The tests check that every pair is easy to read. Blue is the design's own, from site/styles.css */
export const COLOURS = {
  blue: { name: 'Blue', fill: ['#0f52dc', '#7c3aed'], bright: ['#6ea0ff', '#b794ff'] },
  ocean: { name: 'Ocean', fill: ['#0369a1', '#0f766e'], bright: ['#5cc4f5', '#4fd6c0'] },
  forest: { name: 'Forest', fill: ['#166f37', '#4a720f'], bright: ['#6ee7a0', '#bde36b'] },
  sunset: { name: 'Sunset', fill: ['#b93815', '#be185d'], bright: ['#ffa07a', '#ff8fb8'] },
  berry: { name: 'Berry', fill: ['#be185d', '#7e22ce'], bright: ['#ff8fc0', '#cf9bff'] },
  slate: { name: 'Slate', fill: ['#475569', '#64748b'], bright: ['#e2e8f0', '#94a3b8'] },
};

/* ---------- Kinds of field. "need" means a site can't be published without it, and "ask" is the question when someone speaks their answers ---------- */
const text = (label, max, more) => ({ kind: 'text', label, max, ...more });
const need = (label, max, more) => text(label, max, { need: true, ...more });
const link = (label, more) => ({ kind: 'link', label, max: 300, ...more });
const picture = (label, more) => ({ kind: 'picture', label, ...more });
const yes = (label, more) => ({ kind: 'yes', label, ...more });
const lines = (label, max, more) => ({ kind: 'lines', label, max, most: 12, ...more });
const list = (label, one, fields, more) => ({ kind: 'list', label, one, fields, most: 40, ...more });
const id = { kind: 'id', need: true, hidden: true };
const tools = (label, more) => list(label, 'tool', { icon: { kind: 'tool', label: 'Tool', need: true }, name: need('Its name', 40) }, { rows: true, ...more });

export const FIELDS = {
  address: link('Address of the site', { hidden: true }), title: text('Title', 80, { hidden: true }), description: text('Description', 200, { hidden: true }), share_image: picture('Picture for shared links', { hidden: true }),
  person: { kind: 'group', label: 'Home', need: true, fields: {
    photo: picture('Your photo', { square: true, hint: 'No photo? Your initials are used.' }),
    name: need('Your name', 60, { ask: 'What’s your name?', example: 'Your name' }), role: need('Your job title', 60, { ask: 'What’s your job title, or the job you want next?', example: 'Your job title', hint: 'The job you do, or the one you want next.' }),
    place: need('Where you’re based', 60, { ask: 'Which city are you based in?', example: 'your city' }), focus: need('What you focus on', 120, { ask: 'What do you focus on?', example: 'What you focus on' }), available: text('When you’re available', 60, { ask: 'When are you available?', hint: 'For example, “Available now”. Leave it empty to hide it.' }),
    linkedin: link('LinkedIn', { need: true, example: 'https://www.linkedin.com/', starts: 'https://www.linkedin.com/in/' }), github: link('GitHub', { starts: 'https://github.com/' }),
    cv: { kind: 'document', label: 'Your CV', hint: 'A PDF. Anyone can download it, so check it for your address and phone number.' },
    highlights: list('Highlights', 'highlight', { title: need('Big words', 20, { ask: 'What’s the highlight, in one to three words?', example: 'Highlight' }), text: need('Small words', 40, { ask: 'And a few words to go under it?', example: 'one short line' }) }, { ask: 'Do you want to add a highlight, shown over your photo?', most: 2, hint: 'Up to two, shown over your photo.' }),
  } },
  project_types: lines('Order of the project types', 20, { hidden: true }),
  projects: list('Projects', 'project', {
    id, title: need('Project name', 60, { ask: 'What’s the project called?', example: 'Your project' }), summary: need('What’s good about it', 80, { ask: 'What’s good about it, in a few words?', example: 'What’s good about it', hint: 'A few words. They show when someone points at the project.' }),
    text: need('What it does', 140, { ask: 'What does it do, in one sentence?', example: 'One sentence about what it does.' }), topic: text('What it’s an example of', 50, { ask: 'What is it an example of?', hint: 'For example, “High availability”.' }), types: { kind: 'types', label: 'Type', ask: 'What type is it? AI, serverless, containers, websites, data, security or automation?' },
    flow: tools('How it works', { ask: 'Which tools does it use, in order?', most: 6, either: true, hint: 'Add the tools in order, and a diagram is drawn for you.' }), visitors: yes('It starts with a visitor', { ask: 'Does it start with someone visiting it?', normally: true }),
    diagram: picture('Or use your own diagram'), alt: text('Describe your diagram', 700, { hint: 'For people who can’t see it.', when: 'diagram' }), tile: picture('Smaller diagram', { hidden: true }), code: link('Link to the code', { starts: 'https://github.com/' }),
    choices: list('What you chose', 'decision', { title: need('Heading', 60, { ask: 'What did you choose?', example: 'What I chose' }), text: need('Why', 300, { ask: 'Why did you choose it?', example: 'Why you chose it.' }) }, { ask: 'Do you want to add a decision you made?', hint: 'A decision you made, and why. Interviewers love these.' }),
    main: yes('Show it larger, at the top'),
  }, { ask: 'Do you want to add a project?', hint: 'Two or three good ones are enough.' }),
  experience: list('Experience', 'job', {
    id, company: need('Company', 60, { ask: 'Which company was it?', example: 'Company' }), job: need('Your role', 60, { ask: 'What was your role?', example: 'Your role' }), dates: need('Dates', 40, { ask: 'When did you start and finish?', example: '2025 to 2026' }), now: yes('I still work here', { ask: 'Do you still work there?' }),
    result: need('Your best result', 40, { ask: 'What was your best result, in a few words?', example: 'Your best result', hint: 'A few big words, such as “4 hours saved”.' }), result_text: need('The rest of that sentence', 140, { ask: 'Finish that sentence. What did it lead to?', example: 'and the rest of the sentence.' }),
    summary: need('The job in one line', 90, { ask: 'How would you describe the job in one line?', example: 'The job in one line' }), points: lines('Other things you did', 140, { ask: 'What else did you do there?', need: true, example: 'Something you did' }), logo: picture('Company logo'),
    more: lines('More detail', 220, { ask: 'Is there more detail you’d share if someone asked?', hint: 'Shown when someone asks for more.' }), tools: tools('Tools you used', { ask: 'Which tools did you use?', most: 16 }), full_dates: text('Exact dates', 60, { hidden: true }), tools_title: text('Heading for the tools', 40, { hidden: true }),
    see_also: { kind: 'group', label: 'Related job', hidden: true, fields: { id, text: need('Words', 60) } },
  }, { ask: 'Do you want to add a job?', hint: 'Newest first. Jobs outside tech count too.' }),
  skills: list('Skills', 'group of skills', { area: need('Group name', 40, { ask: 'What’s this group of skills called? For example, Serverless.', example: 'Skills' }),
    tools: list('Skills', 'skill', { icon: { kind: 'tool', label: 'Tool', need: true, ask: 'Which tool or skill?' }, name: need('Its name', 40), says: need('How you’ve used it', 200, { ask: 'How have you used it?', example: 'How you’ve used it.' }), where: need('Where you used it', 120, { ask: 'Where did you use it?', example: 'Used in my own projects' }) }, { ask: 'Do you want to add a skill to this group?', need: true, most: 8 }) },
  { ask: 'Do you want to add a group of skills?', most: 6, hint: 'Group them, such as “Serverless” or “Security”.' }),
  certificates: list('Certificates', 'certificate', { title: need('Name', 60, { ask: 'What’s the certificate or course called?', example: 'Certificate' }), text: text('Where and when', 80, { ask: 'Where and when did you get it?' }), badge: { kind: 'badge', label: 'Picture', need: true, ask: 'What kind is it?' } }, { ask: 'Do you want to add a certificate?', hint: 'Certifications, courses and training.' }),
  community: { kind: 'group', label: 'Community', hidden: true, fields: { title: need('Name', 60), text: need('About it', 300), link: link('Link', { need: true }), link_text: need('Words on the button', 60) } },
  personal: list('Personal', 'hobby', { title: need('Hobby', 40, { ask: 'What’s the hobby?', example: 'Hobby' }), text: need('About it', 300, { ask: 'Tell me about it, in a sentence or two.', example: 'A sentence or two about it.' }), picture: picture('Picture', { need: true }),
    alt: need('Describe the picture', 200, { example: 'A picture of my hobby', hint: 'For people who can’t see it.' }), photographer: text('Photographer', 60), wide: yes('Wide picture', { hidden: true }), low: yes('Lower the picture', { hidden: true }) }, { ask: 'Do you want to add a hobby?', most: 9, hint: 'What you enjoy outside work. Leave this empty to hide the page.' }),
  contact: { kind: 'group', label: 'Get in touch', need: true, fields: {
    title: need('Heading', 60, { ask: 'What should the heading say? For example, Looking for a cloud engineer?', example: 'Looking for someone like me?' }), text: need('Your message', 140, { ask: 'What would you like people to do? For example, send you a message.', example: 'Send me a message.' }), about: lines('About you', 400, { ask: 'Tell people a bit about yourself.', hint: 'One paragraph on each line.' }),
    facts: lines('Good to know', 140, { ask: 'What’s good to know? For example, remote or office, or your languages.', hint: 'One on each line: remote or office, languages, right to work.' }),
  } },
  look: { kind: 'group', label: 'Colours', fields: { colours: { kind: 'colours', label: 'Choose your colours', hint: 'Every choice works in light and dark, and is easy to read.' } } },
};

/* ---------- Checking ---------- */
const FILE = /^[A-Za-z0-9][\w-]*(\/[A-Za-z0-9][\w-]*)*\.(webp|png|jpg|pdf)$/;
const HIDDEN = /[\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]/;
export const LINK = /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+(\/[\w./%?=&#~-]*)?$/;
export const isFile = name => typeof name === 'string' && FILE.test(name);
export const kindOf = name => name.split('.').at(-1);
const has = (o, k) => Object.hasOwn(o, k);
const plain = o => typeof o === 'object' && o !== null && !Array.isArray(o);

/* Returns every mistake, as { path, says }. files is a Map of the pictures and documents that really exist */
export function check(content, files = new Map()) {
  const found = [], say = (path, says) => found.push({ path, says });
  const words = (v, path, max, name) => {
    if (typeof v !== 'string' || !v.trim()) return say(path, `${name} is empty`), false;
    if (HIDDEN.test(v)) return say(path, `${name} has a hidden character in it`), false;
    if (v.length > max) return say(path, `${name} is ${v.length} characters, and ${max} is the most that fits`), false;
    return true;
  };
  const group = (value, fields, path, name) => {
    if (!plain(value)) return say(path, `${name} should be a group of answers`);
    for (const k of Object.keys(value)) if (!has(fields, k)) say([...path, k], `“${k.slice(0, 40)}” isn’t something the template uses`);
    for (const [k, f] of Object.entries(fields)) {
      if (has(value, k)) one(value[k], f, [...path, k], f.label || k);
      else if (f.need) say([...path, k], `${f.label || k} is missing`);
    }
  };
  const one = (v, f, path, name) => {
    if (f.kind === 'group') return group(v, f.fields, path, name);
    if (['list', 'lines', 'types'].includes(f.kind)) {
      if (!Array.isArray(v) || v.length > (f.most || 7)) return say(path, `${name} should be a list of up to ${f.most || 7}`);
      if (f.need && !v.length) return say(path, `${name} needs at least one`);
      return v.forEach((o, i) => f.kind === 'list' ? group(o, f.fields, [...path, i], `${name} ${i + 1}`) : f.kind === 'types' ? TYPES.includes(o) || say(path, `${name} isn’t one of the choices`) : words(o, path, f.max, `${name}, line ${i + 1},`));
    }
    if (f.kind === 'yes') return typeof v === 'boolean' || say(path, `${name} should be true or false`);
    if (f.kind === 'tool') return typeof v === 'string' && has(TOOLS, v) || say(path, `${name}: choose one from the list`);
    if (f.kind === 'badge') return typeof v === 'string' && has(BADGES, v) || say(path, `${name}: choose one from the list`);
    if (f.kind === 'colours') return typeof v === 'string' && has(COLOURS, v) || say(path, `${name}: choose one from the list`);
    if (f.kind === 'id') return typeof v === 'string' && /^[a-z0-9]{1,30}$/.test(v) || say(path, `${name} should be one short word, in small letters or numbers`);
    if (f.kind === 'picture' || f.kind === 'document') {
      if (!isFile(v) || (kindOf(v) === 'pdf') !== (f.kind === 'document')) return say(path, `${name} should be a ${f.kind === 'document' ? 'PDF' : 'WebP, PNG or JPG picture'} with a simple file name`);
      return files.has(v) || say(path, `${name}: can’t find a proper file called “${v}”`);
    }
    if (words(v, path, f.max, name) && f.kind === 'link' && !LINK.test(v)) say(path, `${name} should be a link that starts with https://`);
  };
  group(content, FIELDS, [], 'The content');
  if (found.length) return found;

  const { projects = [], experience = [] } = content;
  for (const [key, all] of [['projects', projects], ['experience', experience]]) all.forEach((o, i) => { if (all.findIndex(x => x.id === o.id) !== i) say([key, i, 'id'], `Two in ${key} have the same id, “${o.id}”`); });
  projects.forEach((p, i) => {
    if (!p.diagram && (p.flow?.length || 0) < 2) say(['projects', i, 'flow'], `${p.title} needs at least two tools, or your own diagram`);
    if (p.diagram && !p.alt) say(['projects', i, 'alt'], `Describe the diagram for ${p.title}`);
  });
  experience.forEach((r, i) => { if (r.see_also && !experience.some(x => x.id === r.see_also.id)) say(['experience', i, 'see_also'], `${r.company} points to a job that isn’t there`); });
  return found;
}

/* ---------- Pictures and documents, as data: addresses inside the content file ---------- */
const STARTS = { webp: 'RIFF', png: '\x89PNG', jpg: '\xff\xd8\xff', pdf: '%PDF' };
const MIME = { webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', pdf: 'application/pdf' };
export const BIGGEST = 2_000_000;

/* Checks that a file is what its name says, and finds the size of a picture so the page doesn't jump while it loads */
export function inspect(name, bytes) {
  if (!isFile(name) || bytes.length > BIGGEST || [...STARTS[kindOf(name)]].some((c, i) => bytes[i] !== c.charCodeAt(0))) return null;
  const at = (i, n) => bytes.slice(i, i + n).reduce((sum, b) => sum * 256 + b, 0), low = (i, n) => [...bytes.slice(i, i + n)].reverse().reduce((sum, b) => sum * 256 + b, 0);
  const tag = String.fromCharCode(...bytes.slice(12, 16));
  let size = [800, 800];
  if (kindOf(name) === 'png') size = [at(16, 4), at(20, 4)];
  else if (tag === 'VP8X') size = [low(24, 3) + 1, low(27, 3) + 1];
  else if (tag === 'VP8L') size = [(low(21, 4) & 0x3fff) + 1, (low(21, 4) >>> 14 & 0x3fff) + 1];
  else if (tag === 'VP8 ') size = [low(26, 2) & 0x3fff, low(28, 2) & 0x3fff];
  else if (kindOf(name) === 'jpg') for (let i = 2; i + 9 < bytes.length; i += 2 + at(i + 2, 2)) if ([0xc0, 0xc1, 0xc2].includes(bytes[i + 1])) { size = [at(i + 7, 2), at(i + 5, 2)]; break; }
  return { bytes, width: size[0], height: size[1] };
}
export function unpack(packed) {
  const files = new Map();
  for (const [name, data] of Object.entries(plain(packed) ? packed : {})) {
    const start = isFile(name) && `data:${MIME[kindOf(name)]};base64,`;
    if (!start || typeof data !== 'string' || !data.startsWith(start) || data.length > BIGGEST * 1.4) continue;
    try {
      const file = inspect(name, Uint8Array.from(atob(data.slice(start.length)), c => c.charCodeAt(0)));
      if (file) files.set(name, { ...file, url: data });
    } catch {}                                          // not real base64, so it isn't a file
  }
  return files;
}
export const mentioned = v => typeof v === 'string' ? (isFile(v) ? [v] : []) : typeof v === 'object' && v ? Object.values(v).flatMap(mentioned) : [];
