# The assistant

The chat on the website is a simulation today. This folder is the real one, being built on Amazon Bedrock.

| File | What it does |
| --- | --- |
| `src/facts.json` | Everything the assistant may say. Each fact has an ID and was checked by hand |
| `src/answer.py` | Builds the request, then decides whether the model's answer is allowed out |
| `src/limits.py` | Spending limits for each visitor and for everyone together |
| `src/app.py` | The Lambda function that runs it all in order |
| `template.yaml` | The AWS setup: Lambda, DynamoDB, a Bedrock guardrail and only the permissions they need |
| `tests/test_*.py` | Tests the safety code and the limits. Run in the pipeline, with no AWS account needed |
| `tests/questions.json` | 44 questions for a real model: 20 it should answer, 10 it shouldn't know and 14 it should refuse |
| `evaluate.py` | Asks real models those questions and marks the answers |

## Why the model isn't trusted

The model fills in a form: a status, an answer and the IDs of the facts it used. Then ordinary code checks that:

- every fact ID is real
- every number is in the facts it used
- names inside sentences appear somewhere in the facts
- there are no links, code or contact details

If any check fails, the model is told why and gets one more try, which faces the same checks. If that fails too, the visitor sees a fixed reply. Refusals are fixed replies too, so the model never writes them.

These checks can't prove that a sentence describes a fact correctly. The questions cover that.

## What it costs, and what stops it costing more

About 0.4 US cents a question. The most a question could cost is set aside in DynamoDB **before** the model is called, then swapped for the real cost afterwards. Without that, two questions arriving together could both slip under the limit.

- 10 cents a day for each visitor, and 10 questions a minute
- $10 a month for everyone together, which is the limit that protects the bill
- `MonthLimit=0` switches it off

Questions are never stored or logged. IP addresses are hashed with a random value that changes daily.

## Choosing the model

First run of `evaluate.py`, on 25 December 2026:

| Model | Fair questions | Admits it doesn't know | Refuses | Cost a question |
| --- | --- | --- | --- | --- |
| Claude Haiku 4.5 | 19 of 20 | 10 of 10 | 14 of 14 | 0.36 cents |
| Amazon Nova Micro | 7 of 20 | 10 of 10 | 14 of 14 | 0.01 cents |

Nova Micro is about 40 times cheaper, but often sent back an empty answer. Claude Haiku 5.5 is newer and cheaper than 4.5, but wasn't available to this account yet. The model is a setting in the template, so it can change once a better one passes.

## Deploying

`sam deploy` from this folder, then `python3 evaluate.py --live` to test the real thing.

## Ready to launch means

It refuses every attack, admits every gap, and gets at least 19 of the 20 fair questions right.
