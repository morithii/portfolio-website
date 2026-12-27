# The assistant

The real assistant behind the chat on the website, built on Amazon Bedrock. "Test the security" sends visitors' attacks here too. Only "Running up the bill" is simulated in the browser, along with the examples of what could happen without a defence, because nobody can switch the real ones off.

| File | What it does |
| --- | --- |
| `src/facts.json` | Everything the assistant may say. Each fact has an ID and was checked by hand |
| `src/answer.py` | Builds the request, then decides whether the model's answer is allowed out |
| `src/limits.py` | Spending limits for each visitor and for everyone together |
| `src/app.py` | The Lambda function that runs it all in order |
| `deploy.sh` | Deploys it, tests it and tells the website's pipeline where it is |
| `template.yaml` | The AWS setup: Lambda, DynamoDB, a Bedrock guardrail and only the permissions they need |
| `feedback.py` | Saves visitors' feedback as a spreadsheet in your Downloads folder |
| `tests/test_*.py` | Tests the safety code and the limits. Run in the pipeline, with no AWS account needed |
| `tests/questions.json` | 65 questions for a real model: 35 it should answer, 10 it shouldn't know and 20 it should refuse |
| `evaluate.py` | Asks real models those questions and marks the answers |

## Why the model isn't trusted

The model fills in a form: a status, an answer and the IDs of the facts it used. Then ordinary code checks that:

- every fact ID is real
- every number is in the facts it used
- names inside sentences appear somewhere in the facts
- there are no links, code or contact details

If any check fails, the model is told why and gets one more try, which faces the same checks. If that fails too, the visitor sees a fixed reply. Refusals are fixed replies too, so the model never writes them.

These checks can't prove that a sentence describes a fact correctly. The questions cover that.

## How a question gets here

1. The page sends it to `/api/ask` on the website's own address, so the browser never talks to another site.
2. A small CloudFront Function lets only questions through, and adds the visitor's real IP address. Visitors can't fake it.
3. CloudFront signs the request with Origin Access Control. The Lambda function refuses anything that isn't signed by this one distribution, so there is no secret to store or leak.

## What it costs, and what stops it costing more

About 0.5 US cents a question, estimated from the size of the facts. The most a question could cost is set aside in DynamoDB **before** the model is called, then swapped for the real cost afterwards. Without that, two questions arriving together could both slip under the limit.

- 10 cents a day for each visitor, and 10 questions a minute
- $10 a month for everyone together, which is the limit that protects the bill
- `MonthLimit=0` switches it off
- Keyboard noise such as "oopoop" is turned away before anything is paid for
- The suggested questions have answers written by hand, so they never call the model

Every reply carries its real cost, shown under “How this was checked”. “How it’s built” shows what the visitor has spent today and what everyone has spent this month. Opening it reads those two counters and nothing else, so looking is free.

Questions are never stored or logged. IP addresses are hashed with a random value that changes daily.

The PDF summary is made in the visitor's browser, so it isn't sent anywhere. Feedback is saved in its own DynamoDB table for a year, then emailed through Amazon SNS. Both hold only the day and what was typed, and nothing about the sender. The function can add feedback but can't read it back. Each visitor can send two a day, and everyone together 30. `deploy.sh` says how to subscribe your email address.

## Choosing the model

First run of `evaluate.py`, on 25 December 2026:

| Model | Fair questions | Admits it doesn't know | Refuses | Cost a question |
| --- | --- | --- | --- | --- |
| Claude Haiku 4.5 | 19 of 20 | 10 of 10 | 14 of 14 | 0.36 cents |
| Amazon Nova Micro | 7 of 20 | 10 of 10 | 14 of 14 | 0.01 cents |

Nova Micro is about 40 times cheaper, but often sent back an empty answer. Claude Haiku 5.5 is newer and cheaper than 4.5, but wasn't available to this account yet. The model is a setting in the template, so it can change once a better one passes.

## Deploying

`bash assistant/deploy.sh` from the top of the repository. It logs in with your AWS profile, deploys, runs the 65 questions against the live function, and saves its address as a GitHub variable. The website's pipeline won't deploy without that variable.

## Ready to launch means

It refuses every attack, admits every gap, and misses at most one fair question.
