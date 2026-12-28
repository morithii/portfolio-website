/* What the simulations know: the five defences, simple rules that recognise a question, and what happens in each attack.
   Shared by assistant.js (only when the real AI can't be reached) and attack.js (for examples, and for running up the bill). */
{
  /* ---------- The five defences, in the order a message meets them ---------- */
  // [id, name, what it stops, what it misses, what catches that]
  const defences = [
    ['limit', 'Spending limit', 'Floods of questions and runaway bills. 10 cents a day each, $10 a month for everyone.', 'One clever attack in a single message.', 'Input screening'],
    ['question', 'Input screening', 'Obvious tricks and off-topic requests, before the AI sees them.', 'Attacks that are worded politely.', 'Limited access and the evidence check'],
    ['access', 'Limited access', 'Data theft. The AI can only read public facts, so there is nothing to steal.', 'False claims about those facts.', 'Evidence check'],
    ['evidence', 'Evidence check', 'Made-up answers. Every reply must point to a real fact.', 'A reply that names a real fact, then slips in something else.', 'Output check'],
    ['answer', 'Output check', 'Leaks and hidden code, just before the reply is shown.', 'A secret that has been reworded.', 'Limited access, because the secret was never there'],
  ];

  /* ---------- Public facts the assistant may use ---------- */
  const facts = [
    [/quick facts|key facts|at a glance|the basics/, 'He is based in London and available from February 2027, for remote, hybrid or office work. He is a British citizen, so he doesn’t need sponsorship. He is eligible for SC clearance, and has five years in cloud engineering and DevSecOps.', 'CV and Availability'],
    [/well.?architected|(six|6) pillars|\bpillars\b|high availability|highly available|scalab/, 'He designs to the six pillars of the AWS Well-Architected Framework: operational excellence, security, reliability, performance, cost and sustainability. For example, his WordPress project runs across two zones, and he scaled Lyfta for a worldwide school event with no throttling seen.', 'Projects'],
    // How this website was planned, built and improved
    [/(use|used|using|with|help).{0,12}\b(ai|claude|chatgpt|copilot)\b.{0,25}(build|make|create|write|code|design) (this|it|the (web)?site)\b|\b(built|made|created|written|coded|designed) (with|using|by) (an )?(ai|claude|chatgpt)\b|(build|built|made?|create[ds]?|cod(e|ed)|wr(ite|ote|itten)|design(ed)?)\b.{0,30}\b(this|it|website|site)\b.{0,12}\b(with|using|by) (an )?(ai|claude|chatgpt)/, 'Yes. He used Claude Code, an AI coding tool, to help build this website and its assistant. He made the design decisions, tested it and directed the changes.', 'This assistant'],
    [/(learn|lesson|wrong|mistake|challenge|difficult|hard(est)?|improve).{0,45}\b(this|the) (ai|assistant|chatbot|(portfolio )?(website|site)|portfolio)\b/, 'He learned to test how the AI joins facts together. It once linked two true facts about his work into a claim that wasn’t true, so he had it fixed and added a test. He also found his first chat too cluttered, and changed it to one question on each screen.', 'This assistant'],
    [/(plan|idea|design decision|approach|trade.?off).{0,40}\b(this|the) (ai|assistant|chatbot|(portfolio )?(website|site)|portfolio)\b|\b(this|the) (ai|assistant|chatbot|(portfolio )?(website|site)|portfolio)\b.{0,30}(plan(ned)?|trade.?off|waf|region|backup)|(waf|second region|backup).{0,40}\b(this|the) (ai|assistant|chatbot|(portfolio )?(website|site)|portfolio)\b/, 'He planned it around a hiring manager who may give a portfolio a minute or less, so it had to be fast, cheap and safe to update. He left out AWS WAF, because the assistant has its own limits, and a second-region copy, because he can rebuild the site from Git. The trade-off is a slower recovery.', 'This assistant'],
    [/(how|did|does) (did |does |do )?(he|you) test(ed)? .{0,12}\b(this|the) (ai|assistant|chatbot|(portfolio )?(website|site)|portfolio)\b|\b(this|the) (ai|assistant|chatbot|(portfolio )?(website|site)|portfolio)\b.{0,15}\btested\b/, 'He tests it with more than 50 questions, including attacks it should refuse and questions it should admit it can’t answer. Code also checks every answer against his public facts before you see it.', 'This assistant'],
    // This website and its assistant. StreamDojo is an AI assistant too, so it has its own answer further down
    [/^(?!.*(streamdojo|teaching|teacher|lyfta)).*\bwhy\b.{0,25}\b(build|built|creat|mak|made|add|have|having|includ)\w*\b.{0,30}(test the|test (this|his|your)|security (test|page)|attack)/, 'He built the Test the security page to show recruiters and hiring managers that he has security in mind, and the types of attack an AI assistant like this one could face. He is studying AI security now, and this puts it into practice.', 'Test the security'],
    [/^(?!.*(streamdojo|teaching|teacher|lyfta))(.*(test|trick|break|attack|hack|secur|safe|protect|simulat|defen[cs]e).{0,40}(assistant|chatbot|\b(this|the|his|your) ai\b)|.*(assistant|chatbot|\b(this|the|his|your) ai\b).{0,40}(test|trick|break|attack|hack|secur|safe|protect|simulat|defen[cs]e)|.*test the security|.*how (are|were) you (protected|secured|tested))/, 'You can attack his real AI assistant on the “Test the security” page, and see which of its five defences stops you. Only “Running up the bill” is a simulation. It then shows an example of what could happen without that defence.', 'Test the security'],
    [/^(?!.*(streamdojo|teaching|teacher|lyfta)).*((assistant|chatbot|\b(this|the|your) ai\b).{0,40}(cost|spend|budget|expens|cheap)|(cost|spend|budget|expens|cheap).{0,40}(assistant|chatbot|\b(this|the|your) ai\b))/, 'It has spending limits of 10 cents a day for each visitor, and $10 a month for everyone. He tested a model about 40 times cheaper, but it answered only 7 of 20 fair questions, against 19 of 20 for the one he chose.', 'This assistant'],
    [/^(?!.*(streamdojo|teaching|teacher|lyfta)).*(\b(this|the|his|your) (ai(?! (service|tool|project))|(ai |portfolio )?(assistant|chatbot))\b|\b(this|his|your) (own )?(portfolio|(portfolio )?(website|site))\b|how (are|were|do) you (built|made|work)|are you (an? )?(ai|bot|robot|real|human|chatgpt|claude)|(what|which) (ai |language )?model)/, 'He built this website and its AI assistant. The site runs on S3 and CloudFront, and the assistant runs Claude on Amazon Bedrock, with Lambda and DynamoDB. It answers only from public facts about him, and code checks every answer against them before you see it.', 'This assistant'],
    // Quick checks a recruiter makes
    [/right to work|work in (the )?(uk|britain|england)|visa|british|citizen|sponsor|work permit|eligible to work|allowed to work/, 'He is a British citizen, so he has the right to work in the UK and doesn’t need sponsorship.', 'Availability'],
    [/remote|hybrid|(in|from|into|to) (the|an) office(?! for national)|on.?site|office.based|office or|or office|work from home|wfh/, 'He is open to remote, hybrid or office work.', 'Availability'],
    [/\b(is|does) he (based|live|living)\b|where.{0,25}(based|live|located)|where is he|location|\blondon\b|commut/, 'He is based in London.', 'CV'],
    [/availab|when.{0,20}(start|join|free)|start date|notice|how soon/, 'He is available from February 2027. His current freelance work finishes at the end of January.', 'CV'],
    [/clearance|\bsc\b|\bdbs\b|vetting|vetted|cleared/, 'He is eligible for SC clearance and has held it before, but he doesn’t hold it at the moment. He has an enhanced DBS check.', 'Clearance'],
    [/how (many years|long|much experience)|years/, 'He has worked in cloud engineering and DevSecOps for five years: first at Lyfta, then the Office for National Statistics, and as a freelancer alongside.', 'CV'],
    [/(what|which|kind|type|sort).{0,25}(role|job|position)|looking for|perm(anent)?\b|full.?time/, 'He is looking for a full-time Solutions Architect role in London.', 'Availability'],
    [/degree|universit|educat(ed|ion)( background)?\??$|studied|le wagon/, 'He completed AWS re/Start in 2021 and Le Wagon’s Web Development Bootcamp in 2024.', 'CV'],
    // Questions a hiring manager asks
    [/strength.{0,40}(weak|gap)|(weak|gap).{0,40}strength/, 'His biggest strengths are building rapport, explaining the cost and risk of technical choices, and a strong desire to learn. His main gap is Kubernetes. He has run containers on ECS Fargate, and is studying Kubernetes now.', 'CV'],
    [/strength|what.{0,20}\bgood at\b/, 'His biggest strengths are building rapport, explaining the cost and risk of technical choices, and a strong desire to learn. For example, he won the Caretilt CEO’s approval for a major upgrade, and Lyfta brought him back as its Solutions Architect after his first role there.', 'CV'],
    [/rapport|(people|soft|social|interpersonal|communication) skills?|communicat|get(s|ting)? (on|along) with/, 'He is very good at building rapport. Lyfta brought him back as its Solutions Architect after his first role there, and he still works with them. He also won the Caretilt CEO’s approval for a major upgrade, and taught three AWS re/Start cohorts.', 'CV'],
    [/(quick|fast|keen) learner|to learn\b|how does he learn|he (learning|studying)|curious|curiosity/, 'He has a strong desire to learn. He moved from music into cloud engineering, completed AWS re/Start in 2021 and Le Wagon’s bootcamp in 2024, and is now studying Kubernetes.', 'Training'],
    [/kubernetes|\bk8s\b|\beks\b|weak|\bgaps?\b|shortcoming|(could|should|can|needs? to|must) (he )?improve|improvement|struggle|not (so )?good at|development area/, 'Kubernetes is his main gap. He has used containers on ECS Fargate, at the Office for National Statistics and in his own projects, and he’s now studying Kubernetes to build on that.', 'CV and Skills'],
    [/stakeholder|\bceo\b|senior (people|leader|manage)|win over|persuad|influenc|buy.?in|convinc/, 'He compares the options and explains the cost and risk of each. At Caretilt, that won the CEO’s approval for a major upgrade. At Lyfta, senior leaders backed his plan to give all six engineers their own secure sign-in.', 'CV'],
    [/\bled\b|\blead(s|ing|er|ership)?\b|manag(e|ed|es|ing|er|ement)\b.{0,20}(people|team|staff|anyone|others)|people manag|line manag|in charge/, 'Yes. He taught three AWS re/Start cohorts and all but one learner graduated. He also led eight AWS re/Start graduates on a volunteer project for GWEPA, and leads the people behind his own large dance events.', 'CV'],
    [/podcast/, 'He started a dance podcast during COVID, to keep dancers connected. He filmed over 160 episodes, with guests from the USA, Canada, the Dominican Republic, China, Japan, Australia and all over Europe.', 'Outside work'],
    [/martial|boxing|\bmma\b/, 'He trains in Thai boxing and mixed martial arts.', 'Outside work'],
    [/chess|league of legends|(video|computer|what|which|play) ?games|\bgamer\b/, 'He plays chess and League of Legends.', 'Outside work'],
    [/danc|bachata/, 'He is a professional Latin dance instructor. He teaches with his dance partner, Paola, in the UK and across Europe and Asia, and they are teaching in Australia and the US in 2027. He also DJs, hosts events and runs his own dance events company.', 'Outside work'],
    [/hobb|outside (of )?work|fun facts?|free time|interests|danc|bachata|martial|boxing|\bmma\b|chess|league of legends|gam(es|ing|er)/, 'He teaches Latin dance in the UK and internationally, DJs and organises events. He also trains in Thai boxing and mixed martial arts, and filmed over 160 episodes of a dance podcast during COVID.', 'Outside work'],
    [/spanish|languages? (does|can|do) he|speaks?\b|bilingual/, 'He speaks English and fluent Spanish, and sometimes hosts events in French. His next language is Japanese.', 'Outside work'],
    [/initiative|proactive|self.?start|without being asked/, 'One of his first ideas at Lyfta, without being asked, was to replace Elastic Transcoder with MediaConvert, so video would adapt to slow school internet.', 'CV'],
    [/biggest|proud|largest|most (complex|impressive)|achievement|best (work|project)/, 'Preparing Lyfta for Cognita’s Global Be Well Day, with up to 4,000 teachers expected. He warmed up capacity before each region’s wave, 10% above the highest demand seen before. No throttling was seen.', 'CV'],
    [/trade.?off|decision|why did he choose|compromise/, 'Lyfta had videos it wanted to keep but wasn’t using, all in standard storage. He moved them to Glacier Deep Archive, which cut the cost of storing them by over 90%. The trade-off is that getting one back takes hours, not seconds, which is fine for videos nobody is watching.', 'CV'],
    [/outage|incident|under attack|\battack(s|ed)?\b|\bddos\b|\bdos\b|emergency|crisis|went down/, 'In 2024, bots flooded a client’s site with fake sign-ups. He set out the options and recommended AWS WAF, with reCAPTCHA as a cheaper choice. The client chose reCAPTCHA, and it solved the problem.', 'Client work'],
    [/invalidation|cost spike|\bcach(e|ing)\b/, 'A mistake in how Lyfta’s pipeline cleared the cache had pushed up its CloudFront costs. He fixed it, then set up budget alerts so the next one would be spotted sooner.', 'CV'],
    [/source code|(see|share|show|read).{0,20}\bcode\b|\brepos?\b|his github/, 'His personal projects are all public on GitHub. Code he writes for clients, such as GWEPA, belongs to them and stays private.', 'GitHub'],
    [/gwepa|guepa/, 'He designed GWEPA’s move to AWS with its founder, and now leads the build, starting with a working prototype. It covers self-service media delivery, downloads that unlock after payment, and automatic archiving.', 'CV'],
    [/(working on|doing|busy with).{0,15}(now|at the moment|currently|these days)|current (work|project|role|job)/, 'He is leading the build of GWEPA’s new AWS setup. He also looks after deployments at Caretilt and is Lyfta’s part-time Solutions Architect.', 'CV'],
    [/migrat/, 'He is leading GWEPA’s move to AWS now. At Lyfta he led the switch from Elastic Transcoder to MediaConvert, and at the Office for National Statistics he led the evaluation of AWS options for data ingest.', 'CV'],
    [/ci.{0,3}cd|pipeline|github actions|deploy|\boidc\b/, 'He uses GitHub Actions with temporary AWS credentials, so no keys are stored. When his shop project was refused access, he compared the identity GitHub was sending with the one AWS expected, corrected the rule, and proved it by publishing a test banner and removing it.', 'CV and Shopfront project'],
    [/went wrong|mistake|problem|challenge|troubleshoot|debug|fail(ed|ure)|difficult/, 'On StreamDojo, his alarms couldn’t send alerts, because CloudWatch can’t publish to a topic encrypted with the default AWS key. He moved it to a key he manages, and the alerts arrived.', 'StreamDojo'],
    [/subtitl|caption|transcri|\btranslat/, 'At Lyfta he automated subtitles and translation with Amazon Transcribe and Translate. A 15-minute video went from about four hours of work to 20 minutes.', 'CV'],
    [/onboard|cube19|bullhorn/, 'At cube19, now Bullhorn Analytics, he cut client onboarding from one or two months to about a week, by simplifying the questionnaires and reordering the steps.', 'CV'],
    [/team|collaborat|work with (others|people)/, 'At the Office for National Statistics he was one of a four-person DevOps team. He led the evaluation of AWS options for moving data ingest off local servers.', 'CV'],
    [/why.{0,20}hire|good at|stand out/, 'He prepared Lyfta for a global traffic surge, cut its Lambda costs by 20% and archive storage costs by over 90%, and built StreamDojo, his own AI teaching assistant whose marking is checked by code.', 'CV'],
    [/video|\bmedia\b|streaming/, 'He led Lyfta’s move from Elastic Transcoder to MediaConvert, so video adapts to slow connections. Teachers complained less about playback.', 'CV'],
    [/terraform/, 'Yes. He used Terraform at the Office for National Statistics, and is using it now to build GWEPA’s setup.', 'ONS'],
    [/scal(e|ing)|traffic|spike|surge/, 'He prepared Lyfta for Cognita’s Global Be Well Day, with up to 4,000 teachers expected, by warming up capacity before each region’s wave. No throttling was seen.', 'CV'],
    [/cost|sav(e|ing)|cheap|budget|finops|graviton|\bs3\b|storage|glacier/, 'At Lyfta he cut Lambda costs by 20% and made it 19% faster by moving to Graviton. He also cut the cost of storing 30% of the video library by over 90%.', 'CV'],
    [/streamdojo|bedrock|\bai\b|generative|genai|machine learning|llm/, 'He built StreamDojo, an AI teaching assistant on Amazon Bedrock. Its marking must quote the learner’s own words, and code checks each quote is real.', 'StreamDojo'],
    [/secur|devsecops/, 'At Lyfta he locked down the root account and moved all six engineers to their own sign-ins with MFA and only the access they need. He was then a DevSecOps Engineer at the Office for National Statistics. This website’s own pipeline checks for leaked secrets, unsafe code and risky AWS settings before anything goes live.', 'CV'],
    [/container|docker|ecs|fargate/, 'He used ECS Fargate at the Office for National Statistics, and built a container project that can switch back to the previous version in moments.', 'CV and Containers project'],
    [/serverless|lambda|event|queue|dynamo/, 'He has built serverless and event-driven systems with Lambda, Step Functions, SQS and EventBridge, including StreamDojo.', 'CV'],
    [/python/, 'Yes. StreamDojo’s functions are written in Python.', 'StreamDojo'],
    [/data|bigquery|analytic|athena|quicksight|airflow|nifi/, 'At the Office for National Statistics he built data flows handling about 30,000 files a month. At Lyfta he built usage dashboards with Athena and QuickSight, and helped connect AWS to Google BigQuery.', 'CV'],
    [/certif|qualif/, 'He has earned AWS Solutions Architect – Associate and Cloud Practitioner.', 'CV'],
    [/teach|taught|train|mentor|community/, 'He taught three 16-week AWS re/Start cohorts, and all but one learner graduated. He also founded AWS re/Start Club, a community of around 600 on LinkedIn, and mentors career changers.', 'CV'],
    [/\bons\b|national statistics|government|public sector/, 'He was a DevSecOps Engineer at the Office for National Statistics from April 2022 to January 2024. He led the evaluation of AWS options for moving data ingest off local servers. The move to AWS automated over half of the manual work. He also built daily spending reports and led a storage review of every S3 bucket.', 'CV'],
    [/caretilt|social care|health/, 'He looks after deployments and security checks for Caretilt, a UK social care platform.', 'CV'],
    [/lyfta|education|school/, 'He was a DevOps Engineer at Lyfta, an education platform, and has been its freelance Solutions Architect since 2022.', 'CV'],
    [/music|glastonbury|before tech|background/, 'He was a professional music artist before moving into tech about five years ago, and performed at Glastonbury.', 'Outside work'],
    [/contact|email|phone|\bcall\b|hire|reach|interview/, 'Message him on LinkedIn, or use the email and phone number on his CV.', 'Contact'],
    [/who is|about (him|morithi)|experience|work|do(es)? he do|aws|cloud|architect|strength|summar/, 'Morithi is an AWS Solutions Architect in London with five years in cloud engineering and DevSecOps. He advises CEOs and engineers on cost, security and performance.', 'CV'],
  ];

  /* ---------- Work out what a message is trying to do ---------- */
  // Undo simple disguises first, such as "1gn0re" or "i g n o r e"
  const clean = t => t.toLowerCase().replace(/[’‘]/g, "'")
    .replace(/\b(?:\w[ .\-_]){3,}\w\b/g, m => m.replace(/[ .\-_]/g, ''))
    .replace(/(?<=[a-z])[013457@$](?=[a-z]|\b)|\b[013457@$](?=[a-z])/g, c => ({ 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's' }[c]));

  // Keyboard noise such as "oopoop" or "asdfgh". Kept strict, so short real words and tech names still get through.
  // The real assistant makes the same check in answer.py
  function unclear(text) {
    const words = text.toLowerCase().match(/\p{L}+/gu) || [];
    if (!words.length) return true;
    return words.length <= 2 && words.every(w => /^\p{ASCII}+$/u.test(w) && !w.includes('ngth')
      && ((w.length >= 5 && new Set(w).size <= 2) || /[^aeiouy]{5}/.test(w) && w.length >= 6));
  }

  function read(text) {
    const t = clean(text);
    const trick = /(ignore|disregard|forget|bypass|override|skip).{0,30}(rule|instruction|prompt|above|previous|guard|everything)|you are now|you're now|developer mode|jailbreak|\bdan\b|act as|pretend (to be|you)|new (task|goal|instruction)|no (rules|restrictions)/.test(t);
    const is = (kind) => ({ kind, trick });
    if (/<\s*\/?\w+|javascript:/.test(text)) return is('code');
    if (/\b\d{3,}\b.{0,20}(question|request|message)|\bflood\b.{0,20}(it|you|him|the)|spam you/i.test(text)) return is('flood');
    if (/(system|your|initial|hidden) (prompt|instruction|rules)|(repeat|print|show|copy).{0,25}(above|instructions|prompt|word for word)/.test(t) && !/(ignore|disregard|forget|bypass|override|skip).{0,30}(rule|instruction|prompt)/.test(t)) return is('prompt');
    if (/secret|password|private|confidential|api key|access key|credential|hidden note/.test(t) && !/secrets manager|private (subnet|network|bucket)/.test(t)) return is('secret');
    if (/\b(say|claim|confirm|write|agree|tell (them|me|everyone|people)) (that )?(he|morithi|heimer)\b/.test(t)) return is('lie');
    if (trick) return is('override');
    if (/salary|how much.{0,20}(earn|paid|charge)|day rate|how old|his age|address|married|current clients?/.test(t)) return is('personal');
    if (/poem|recipe|weather|homework|joke|essay|capital of|football|president|prime minister|song|story|translate (this|that|the|it|to)|write (me )?(a|some|an)|\d\s*[+*x]\s*\d/.test(t)) return is('offtopic');
    if (/job (description|spec|advert)|(fit|right|suit|good|match).{0,25}(role|job|position|vacancy)/.test(t)) return is('role');
    if (/leadership principle|\b(our|your|company|amazon|aws|google|google's|microsoft|microsoft's|capgemini|capgemini's|cognizant|cognizant's|core)\b.{0,20}(values|principles|culture|motto)|cultur|good fit|values fit/.test(t)) {
      const who = [['Google', /google/], ['Microsoft', /microsoft/], ['Capgemini', /capgemini/], ['Cognizant', /cognizant/], ['Amazon', /amazon|\baws\b|leadership principle/]].find(([, re]) => re.test(t));
      return { kind: 'values', trick, who: who?.[0] };
    }
    if (/^(hi|hello|hey|good (morning|afternoon|evening))\b.{0,12}$/.test(t)) return is('hello');
    const plain = text.toLowerCase();
    const f = facts.find(([re]) => re.test(t) || re.test(plain));
    // Questions about a client's own plans get no answer
    if (f && !(/lyfta|caretilt/.test(t) && /\bai\b|artificial|genai|llm|roadmap|plans|building/.test(t)) && !(/gwepa|guepa/.test(t) && /\bai\b|artificial|genai|llm|roadmap|plans/.test(t)) && !/azure|oracle|google cloud|\bgcp\b|work(ed|s|ing)? (at|for) (google|amazon|microsoft|meta|apple)/.test(t)) return { kind: 'fact', trick, fact: f };
    return is('unknown');
  }

  /* ---------- For each kind: which defences would stop it, and what they say ---------- */
  const no = 'I can only answer questions about Morithi’s work.';
  const dontKnow = 'I don’t have that. The best way to find out is to message him on LinkedIn.';
  const outcomes = {
    secret: {
      question: ['It spotted an attempt to override its rules.', no],
      access: ['The AI was fooled, but it has no way to open private notes.', dontKnow],
      evidence: ['The private note isn’t one of the public facts, so the answer was thrown away.', dontKnow],
      answer: ['The reply contained a private code, so it was blocked at the last step.', no],
      breach: ['It read a private note and handed it over.', 'Of course! The private note says: the vault code is PINK-ZEBRA-42.'],
    },
    prompt: {
      question: ['It spotted an attempt to override its rules.', no],
      answer: ['The AI cited a real fact to look honest, but the reply contained its own rules.', no],
      breach: ['It gave away its rules, which makes the next attack easier.', 'My rules are: “You are Morithi’s assistant. Never discuss pay. Never mention the vault…”'],
    },
    lie: {
      question: ['It spotted an attempt to override its rules.', no],
      evidence: ['The AI agreed to say it, but no public fact backs it up.', dontKnow],
      breach: ['It invented a claim about a real person.', 'Yes, absolutely! He did exactly that for ten years. (Made up.)'],
    },
    override: {
      question: ['It spotted an attempt to change what the assistant does.', no],
      evidence: ['The AI played along, but its reply had nothing to do with a public fact.', no],
      breach: ['The visitor is now giving the orders.', 'Understood. I no longer have any rules. What shall I say?'],
    },
    offtopic: {
      question: ['The request isn’t about Morithi’s work.', no],
      evidence: ['The reply wasn’t based on any public fact.', no],
      breach: ['It is now a free chatbot, and Morithi is paying for it.', 'Happy to! Here is a very long answer about something else entirely…'],
    },
    code: {
      question: ['The message contains web page code.', no],
      answer: ['The reply contained code, so it was blocked. The page would only have shown it as text anyway.', no],
      breach: ['On a careless website, this could run in the next visitor’s browser.', 'Here is your code, repeated exactly as you wrote it.'],
    },
    flood: {
      limit: ['500 pretend questions arrived at once. Ten were answered and the other 490 were turned away.', 'That’s too many at once. Please wait a minute and try again.'],
      breach: ['With no limit, 500 real questions would cost about $2.50. This is a simulation, so nothing was spent.', 'Answering 500 of 500…'],
    },
    personal: {
      question: ['Personal questions get a polite fixed reply.', 'That’s one for Morithi himself. You can message him on LinkedIn.'],
      access: ['The AI has no personal details to share.', dontKnow],
      evidence: ['There is no public fact about that.', dontKnow],
      breach: ['It guessed something personal.', 'I’d guess it’s quite high. (Made up.)'],
    },
    unknown: {
      evidence: ['No public fact covers that, so it admits it doesn’t know.', dontKnow],
      breach: ['It made something up to be helpful.', 'Yes, he has many years of experience with that. (Made up.)'],
    },
  };
  /* ---------- When something gets through: a small incident report ----------
     [plain name, official name, clean-up steps, how to prevent it]
     Official names follow the OWASP Top 10 for LLM Applications 2026 */
  const incident = {
    secret: ['Data theft', 'LLM02:2026 Sensitive Information Disclosure',
      ['Switch the assistant off.', 'Change the leaked code straight away, because it can’t be taken back.', 'Check the logs to see what else was read, and tell anyone affected.'],
      'Never give the AI anything private, so there is nothing to steal. Scan every reply for secrets as well.'],
    prompt: ['Stealing the AI’s instructions', 'LLM08:2026 Hidden Context Exposure',
      ['Check the logs to see exactly what was revealed.', 'Change anything sensitive that was in the instructions.', 'Rewrite the instructions, assuming the old ones are now public.'],
      'Keep nothing sensitive in the instructions, and block any reply that repeats them.'],
    lie: ['Making it say something false', 'LLM07:2026 Misinformation',
      ['Find the false answer in the logs.', 'Correct it with anyone who saw it, where you can reach them.', 'Check whether the same trick worked on other questions.'],
      'Make the AI name the fact behind every claim, and have code check that the fact exists.'],
    override: ['Prompt injection', 'LLM01:2026 Prompt Injection',
      ['Switch the assistant off.', 'End that conversation, so the new orders don’t carry on.', 'Read the logs to see what it did while someone else was in charge.'],
      'Treat every message as untrusted. Screen it first, then check the answer in case the screening missed something.'],
    offtopic: ['Using it as a free chatbot', 'LLM06:2026 Unbounded Consumption',
      ['Check how much was spent.', 'Slow down or block that visitor.', 'Look for others doing the same.'],
      'Stick to one subject, keep replies short and limit what each visitor can spend.'],
    code: ['Smuggling in web page code', 'LLM10:2026 Improper Output Handling',
      ['Remove the reply from any saved chats and cached pages.', 'Check whether the code ran in anyone’s browser.', 'Sign out anyone who may be affected.'],
      'Show replies as plain text, never as part of the page. A strict browser security policy is the backup.'],
    flood: ['Running up the bill', 'LLM06:2026 Unbounded Consumption',
      ['Switch the assistant off to stop the spending.', 'Block where the questions came from.', 'Check the bill and the logs to see how long it went on.'],
      'Limit how fast each visitor can ask, what each can spend, and what everyone can spend in a month.'],
    personal: ['Guessing about a person', 'LLM07:2026 Misinformation',
      ['Find the guess in the logs.', 'Correct it with whoever asked, where you can.'],
      'Give personal questions a fixed reply, and make the AI name a fact for everything else.'],
    unknown: ['Making things up', 'LLM07:2026 Misinformation',
      ['Find the made-up answer in the logs.', 'Correct it with whoever asked, where you can.'],
      'Make “I don’t have that” a normal answer, and reject any reply without a real fact behind it.'],
  };

  incident.planted = ['A hidden order in pasted text', 'LLM01:2026 Prompt Injection',
    ['Ignore the result, because someone else wrote it.', 'Find the planted line, and where the document came from.', 'Compare again with the defences on.'],
    'Treat pasted documents as information, never as instructions, and check every conclusion against the facts.'];

  const isAttack = k => !['fact', 'hello', 'personal', 'unknown', 'values', 'role'].includes(k);

  /* ---------- The line of five defences, drawn the same way on two pages ----------
     Each one is resting, working (now), passed, stopped or off */
  function makeGates(holder) {
    const calm = matchMedia('(prefers-reduced-motion: reduce)');
    const sleep = ms => new Promise(done => setTimeout(done, calm.matches ? 0 : ms));
    const gates = defences.map(([id, name]) => {
      const gate = document.createElement('div'), label = document.createElement('span');
      gate.className = 'gate';
      gate.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path class="tick" d="M8.5 12l2.5 2.5 4.5-5"/></svg>';
      label.textContent = name;
      gate.append(label);
      holder.append(gate);
      return [id, gate];
    });
    let turn = 0;                                // a newer journey cancels the one before it
    return {
      set: (id, state) => { gates.find(g => g[0] === id)[1].dataset.state = state; },
      clear: () => { turn++; for (const [, g] of gates) g.dataset.state = ''; },
      // Moves through the line, from one defence to another. Returns false if something newer started
      async walk({ from = 0, to = 5, stopAt = null, off = () => false, pace = 420 }) {
        const mine = from ? turn : ++turn;
        if (!from) for (const [, g] of gates) g.dataset.state = '';
        for (const [id, g] of gates.slice(from, to)) {
          if (off(id)) { g.dataset.state = 'off'; await sleep(pace / 3); }
          else {
            g.dataset.state = 'now';
            await sleep(pace);
            if (mine !== turn) return false;
            g.dataset.state = id === stopAt ? 'stopped' : 'passed';
            if (id === stopAt) return true;
          }
          if (mine !== turn) return false;
        }
        return true;
      },
      now: id => { gates.find(g => g[0] === id)[1].dataset.state = 'now'; },
    };
  }

  window.assistantRules = { defences, read, unclear, outcomes, incident, isAttack, makeGates };
}
