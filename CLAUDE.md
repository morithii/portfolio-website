# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Portfolio site at https://morithi.cloudclub.io: hand-written HTML, CSS and JavaScript in `site/` (no framework, packages or build step), plus an AI assistant in `assistant/` (Python Lambda and Claude on Amazon Bedrock). The repository is public.

## Rules

- Certifications are "earned, recertifying", never "holds". `answer.py` enforces this for the assistant only, so check it yourself everywhere else.
- No contact details outside the CV.
- Use the AWS profile `portfolio` (`AWS_PROFILE=portfolio`).
- If a push includes changes in `assistant/`, only push after `assistant/deploy.sh` says "Done". Other pushes don't need it.
- No `Co-Authored-By` or Claude attribution in commit messages.

## Commands

Run from the repository root.

```bash
python3 -m http.server -d site 8000                         # preview; /api/ask is missing, so the assistant falls back to rules.js

python3 -m unittest discover assistant/tests                # all tests; no AWS account needed
python3 -m unittest discover assistant/tests -k test_too_fast   # one test, or -k test_app for one file

for f in site/*.js; do node --check "$f"; done              # the pipeline's only JavaScript check
pre-commit run --all-files                                  # gitleaks, private details, cfn-lint, zizmor, whitespace
pip install -r requirements-security.txt                    # checkov, cfn-lint, pip-audit, pre-commit
checkov --directory infra --framework cloudformation --compact --quiet       # run again for assistant; one directory per run
```

These call real AWS and cost money:

```bash
python3 assistant/evaluate.py --model haiku-4.5             # the 49 questions against one model (needs AWS_PROFILE=portfolio); --show prints every answer
python3 assistant/evaluate.py --live                        # against the deployed Lambda
bash assistant/deploy.sh                                    # deploy the assistant, evaluate it live, save its address to GitHub
```

## Deployment

There are three CloudFormation stacks, and only one deploys automatically:

- `portfolio-website` (`infra/website.yaml`, us-east-1): **every push to `main` deploys this and `site/` to production** once the scan and CodeQL jobs pass. ZAP then scans the live site.
- `portfolio-assistant` (`assistant/template.yaml`, eu-west-2): only through `assistant/deploy.sh`. Pushing changes to `assistant/src/` does not release them.
- `portfolio-bootstrap` (`infra/bootstrap.yaml`): DNS zone and the GitHub OIDC deployment roles, deployed by hand.

The website and assistant stacks depend on each other: `deploy.sh` reads the website's CloudFront distribution ID, and the website needs the GitHub variable `ASSISTANT_DOMAIN` that `deploy.sh` sets.

## Site architecture

- **`index.html` holds all the pages.** `pages.js` runs in `<head>`, turns the URL hash into `data-at` on `<html>`, and fires a `pagechange` event. `pages.css` shows the matching `[data-page]` section. A new page needs its ID in the `pages` list in `pages.js`, in both selector lists at the top of `pages.css`, and usually in the nav. Pages are designed to fit one desktop screen without scrolling.
- `404.html` and `streamdojo.html` are standalone. `streamdojo.html` uses `theme.js`, while the home page's theme code is in `site.js`; both share the `look-choice` localStorage key.
- Scripts are plain, not modules, each wrapped in a block `{ }`. They share code through `window`: `rules.js` sets `window.assistantRules`, which `assistant.js` and `attack.js` read, and `job.js` sets `window.checkJob`. Keep the script order in `index.html`.
- **The content security policy allows nothing inline and nothing from other origins**, so no `style=""`, `onclick=""`, inline `<script>` or CDN files. The policy is in `infra/website.yaml`. It isn't applied in the local preview, so violations only show once live.
- Of the assistant's three pages, only "Ask a question" (`assistant.js`) calls the real backend. "Check a job" (`job.js`) and "Try to break it" (`attack.js`) are browser-only simulations.

## Assistant architecture

Request path: `assistant.js` → `/api/ask` on CloudFront → a CloudFront Function that allows only POST and sets `x-visitor-address` → Lambda, which accepts only requests signed by that distribution. The browser must send `x-amz-content-sha256`, the hash of the body, or signing fails.

`app.py` runs the checks cheapest first: spending limits (`limits.py`, DynamoDB), Bedrock Guardrail, model, evidence check (`answer.py`).

- **The model's output is never trusted.** It fills in a form (status, fact IDs, answer), and `check_reply()` checks IDs, numbers, names, links and wording against `facts.json`. A blocked answer gets one retry, then a fixed reply. Refusals are always fixed text.
- **Spending is reserved before the model call and settled afterwards.** If the budget can't be checked, nothing is asked. Money is whole millionths of a US dollar. If the facts or rules grow much, check `MOST_INPUT` in `app.py`, which must cover the input tokens of both tries.
- Never log or store question text or IP addresses.
- `answer.py` makes no AWS calls, so the tests, `evaluate.py` and Lambda all run the same code.
- To change the model, run `evaluate.py` first, then update `ModelId`, `FoundationModel`, `PriceIn` and `PriceOut` together in `template.yaml`.

## Keeping facts in step

Claims about Morithi are repeated by hand, so a changed fact (availability, certifications, a metric) may need editing in several places:

- `assistant/src/facts.json`: what the real assistant may say
- `site/rules.js`: saved answers to the suggested questions, and the offline fallback
- `site/job.js`: evidence for job and company-values checks
- `site/index.html`, and the CV PDF
- `assistant/tests/questions.json`: expected fact IDs and `must_say` words
- `RULES` in `answer.py`, which names some fact IDs directly

The suggested questions in `assistant.js` only get a free saved answer if a pattern in `rules.js` matches them. Limits and prices are also repeated, in the site's text and the READMEs.

## Conventions enforced by checks

- `scripts/check_private_details.py` blocks email addresses and phone numbers. Long digit runs in SVG paths have also set off scanners.
- Files over 500 KB are rejected.
- GitHub Actions are pinned to full commit hashes.
- Suppressed findings need a written reason: `checkov: skip` metadata in the templates, `.zap/rules.tsv` for ZAP.
