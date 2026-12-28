# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Portfolio site at https://morithi.cloudclub.io: hand-written HTML, CSS and JavaScript in `site/` (no framework, packages or build step), plus an AI assistant in `assistant/` (Python Lambda and Claude on Amazon Bedrock). The repository is public.

## Rules

- List certifications by title only: Solutions Architect – Associate and Cloud Practitioner. Never write that he "holds" one or that it is current. `answer.py` enforces this for the assistant only, so check it yourself everywhere else.
- No contact details outside the CV.
- Use the AWS profile `portfolio` (`AWS_PROFILE=portfolio`).
- If a push includes changes in `assistant/`, only push after `assistant/deploy.sh` says "Done". Other pushes don't need it.
- No `Co-Authored-By` or Claude attribution in commit messages.

## Commands

Run from the repository root.

```bash
python3 -m http.server -d site 8000                         # preview; /api/ask is missing, so the assistant falls back to rules.js
AWS_PROFILE=portfolio python3 assistant/preview.py          # the same preview with the real AI, at http://127.0.0.1:8020; about half a US cent a question

python3 -m unittest discover assistant/tests                # all tests; no AWS account needed
python3 -m unittest discover assistant/tests -k test_too_fast   # one test, or -k test_app for one file

for f in site/*.js; do node --check "$f"; done              # the pipeline's only JavaScript check
pre-commit run --all-files                                  # gitleaks, private details, cfn-lint, zizmor, whitespace
pip install -r requirements-security.txt                    # checkov, cfn-lint, pip-audit, pre-commit
checkov --directory infra --framework cloudformation --compact --quiet       # run again for assistant; one directory per run
```

These call real AWS and cost money:

```bash
python3 assistant/evaluate.py --model haiku-4.5             # the 70 questions against one model (needs AWS_PROFILE=portfolio); --show prints every answer
python3 assistant/evaluate.py --live                        # against the deployed Lambda
AWS_PROFILE=portfolio python3 assistant/feedback.py         # save visitors' feedback as a spreadsheet in ~/Downloads
bash assistant/deploy.sh                                    # deploy the assistant, evaluate it live, save its address to GitHub
```

## Deployment

There are three CloudFormation stacks for the site, and only one deploys automatically. The template's editor has two more, below:

- `portfolio-website` (`infra/website.yaml`, us-east-1): **every push to `main` deploys this and `site/` to production** once the scan and CodeQL jobs pass. ZAP then scans the live site.
- `portfolio-assistant` (`assistant/template.yaml`, eu-west-2): only through `assistant/deploy.sh`. Pushing changes to `assistant/src/` does not release them.
- `portfolio-bootstrap` (`infra/bootstrap.yaml`): DNS zone and the GitHub OIDC deployment roles, deployed by hand.
- `cloudclub-editor-dns` and `cloudclub-editor` (`infra/editor-dns.yaml`, `infra/editor.yaml`, us-east-1): the template's editor at make.cloudclub.io, only through `template/deploy.sh`. They share nothing with the website. The first run stops until an NS record is added to cloudclub.io by hand.

The website and assistant stacks depend on each other: `deploy.sh` reads the website's CloudFront distribution ID, and the website needs the GitHub variable `ASSISTANT_DOMAIN` that `deploy.sh` sets.

## Site architecture

- **`index.html` holds all the pages.** `pages.js` runs in `<head>`, turns the URL hash into `data-at` on `<html>`, and fires a `pagechange` event. `pages.css` shows the matching `[data-page]` section. A new page needs its ID in the `pages` list in `pages.js`, in both selector lists at the top of `pages.css`, and usually in the nav. Experience, Projects and the StreamDojo case study also show one part at a time, named after the hyphen: `#experience-lyfta`, `#projects-shop`, `#streamdojo-cost`. `PARTS` in `site.js` matches these to IDs. Pages are designed to fit one desktop screen without scrolling.
- `404.html` is standalone. `streamdojo.html` only sends old links to `#streamdojo`.
- The project diagrams, except StreamDojo's, are drawn in its style by `scripts/draw_diagrams.py`, which needs the AWS icon pack, Chrome and `cwebp`. Each arrow matches that project's own templates on GitHub, so check those before changing one. The exceptions are Route 53 for the shop, which was set up by hand, and the parts of the WordPress and serverless designs that aren't in their code, which "What I chose" on the site explains. Don't run `scripts/make_diagrams.py`: it is the old style and overwrites four of them.
- The Projects tiles use `site/tile-*.webp`, which are the diagrams at 1000 pixels wide. After redrawing a diagram, make its tile again with `dwebp` and `cwebp -q 88 -resize 1000 0`.
- Scripts are plain, not modules, each wrapped in a block `{ }`. They share code through `window`: `rules.js` sets `window.assistantRules`, which `assistant.js` and `attack.js` read, and `summary.js` sets `window.makeSummary`, which builds the PDF summary in the browser. Keep the script order in `index.html`.
- **The content security policy allows nothing inline and nothing from other origins**, so no `style=""`, `onclick=""`, inline `<script>` or CDN files. The policy is in `infra/website.yaml`. It isn't applied in the local preview, so violations only show once live.
- The assistant has two pages: "Ask a question" (`#ask`, `assistant.js`), which the menu opens, and "Test the security" (`#attack`, `attack.js`). "Ask a question" and "Test the security" both call the real backend, through `window.askAssistant`. On the security page only "Running up the bill" is simulated, along with the examples of what could happen without a defence. If the backend can't be reached, every attack falls back to a labelled simulation.
- "Ask a question" is a session with one thing to do on each screen: question, checking, answer, then summary, feedback and thank you. `show()` in `assistant.js` moves between them by setting `data-step` on `#ask`. `data-new` marks it before the first answer, when the introduction and menu show. The menu is hidden during a session, but the Back link stays. Nothing opens or downloads by itself.
- `site.js` keeps a trail of pages, so every page except Home has a Back link that names the page before it.
- Design: calm and spacious, one idea on each page, few choices. Each page should make the next step obvious.

## Cloud Club template

`template/` lets someone else make a portfolio in this design: an editor to fill in, and a builder that turns the file it saves into a website. The live site isn't built from it. It needs Node but no packages.

```bash
node template/build.js --editor /tmp/editor                          # the editor, into an empty folder; serve it with http.server
node template/build.js template/example/content.json /tmp/example    # a made-up member's site; add an https:// address for the live one
node --test template/tests/*.test.js                                 # not in the pipeline yet
bash template/deploy.sh                                              # put the editor online; real AWS
```

- `fields.js` lists everything a member can fill in, with its limits. The editor draws its forms from it and `check()` uses it, so a new field goes there and in `render.js`, and nowhere else.
- `COLOURS` in `fields.js` lists the colour choices, and `render.js` makes `colours.css` from it. The tests check each one is readable. Blue is the design in `site/styles.css`, so change both together. A gradient written out in `site/` instead of using `--fill` or `--shine` also needs a line in `colourStyles()`.
- `speech.js` lets members answer by voice. A field is asked about only if it has `ask` in `fields.js`. There is no AI: it matches tool names and tidies words, so answers go in as spoken. The microphone is allowed by the permissions policy in `infra/editor.yaml`.
- `render.js` makes the pages. The editor's preview and `build.js` both run it, so the preview is the real site. `draft.js` handles unfinished work: `clean()` tidies it, and `complete()` fills the gaps with examples for the preview.
- The styles, scripts, icons and logo are copied from `site/`, so `site.js` and `pages.js` must work without the assistant and case study pages. A built site lists its pages in `data-pages` on `<html>`.
- `morithi.json` is this site's content in the template's form. The tests build it and compare it with `site/index.html`, so after changing a page here, change `morithi.json` (words) or `render.js` (design) to match.
- Content is untrusted: every word is escaped, only listed fields are kept, links must be https, and SVG uploads are refused because they can hold scripts. The editor redraws pictures, which also removes where a photo was taken.
- The editor sends nothing anywhere, except that the browser's speech service may receive someone's voice when they choose to speak (the page says so first). Work is kept in the browser (IndexedDB) until it's downloaded. It shows the preview in a frame, so its security policy, in `infra/editor.yaml`, is slightly wider than the website's.

## Assistant architecture

Request path: `assistant.js` → `/api/ask` on CloudFront → a CloudFront Function that allows only POST and sets `x-visitor-address` → Lambda, which accepts only requests signed by that distribution. The browser must send `x-amz-content-sha256`, the hash of the body, or signing fails.

`app.py` runs the checks cheapest first: spending limits (`limits.py`, DynamoDB), Bedrock Guardrail, model, evidence check (`answer.py`).

- **The model's output is never trusted.** It fills in a form (status, fact IDs, answer), and `check_reply()` checks IDs, numbers, names, links and wording against `facts.json`. A blocked answer gets one retry, then a fixed reply. Refusals are always fixed text.
- **Spending is reserved before the model call and settled afterwards.** If the budget can't be checked, nothing is asked. Money is whole millionths of a US dollar. If the facts or rules grow much, check `MOST_INPUT` in `app.py`, which must cover the input tokens of both tries.
- Never log or store question text or IP addresses. Feedback also goes to `/api/ask`, but never to the model: it is saved in the `portfolio-feedback` table for a year, then emailed through SNS. Never log its text, or save anything about the sender. The subscriber's address is added by hand and must stay out of the code.
- `answer.py` makes no AWS calls, so the tests, `evaluate.py` and Lambda all run the same code.
- To change the model, run `evaluate.py` first, then update `ModelId`, `FoundationModel`, `PriceIn` and `PriceOut` together in `template.yaml`.

## Keeping facts in step

Claims about Morithi are repeated by hand, so a changed fact (availability, certifications, a metric) may need editing in several places:

- `assistant/src/facts.json`: what the real assistant may say
- `site/rules.js`: saved answers to the suggested questions, and the offline fallback
- `site/index.html`, and the CV PDF
- `assistant/tests/questions.json`: expected fact IDs and `must_say` words
- `RULES` in `answer.py`, which names some fact IDs directly

The `FAQ` questions in `assistant.js` only get a free saved answer if a pattern in `rules.js` matches them. `unclear()` is written twice, in `rules.js` and `answer.py`, so change both. Limits and prices are also repeated, in the site's text and the READMEs.

## Conventions enforced by checks

- `scripts/check_private_details.py` blocks email addresses and phone numbers. Long digit runs in SVG paths have also set off scanners.
- Files over 500 KB are rejected.
- GitHub Actions are pinned to full commit hashes.
- Suppressed findings need a written reason: `checkov: skip` metadata in the templates, `.zap/rules.tsv` for ZAP.
