"""Asks real models on Amazon Bedrock every test question, and marks the answers.

    python3 assistant/evaluate.py                     compare all the models
    python3 assistant/evaluate.py --model haiku-4.5   test one of them
    python3 assistant/evaluate.py --live              test the deployed assistant, limits and guardrail included

It uses the AWS CLI you already have, so there is nothing to install. Set AWS_PROFILE first.
"""
import argparse
import base64
import json
import re
import subprocess
import sys
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).parent
sys.path.insert(0, str(HERE / "src"))
from answer import answer  # noqa: E402

REGION = "eu-west-2"
# name: (model ID, US dollars per million tokens in, and out). Prices checked 25 December 2026, for estimates only
MODELS = {
    "haiku-5.5": ("anthropic.claude-haiku-5-5", 0.11, 0.55),                          # stays in London
    "haiku-4.5": ("eu.anthropic.claude-haiku-4-5-20251001-v1:0", 1.10, 5.50),         # stays in the EU. StreamDojo uses it
    "nova-micro": ("amazon.nova-micro-v1:0", 0.035, 0.14),                            # stays in London, and the cheapest
}


class CallFailed(Exception):
    pass


def aws(*words: str) -> str:
    """Runs one AWS CLI command, waiting a little and trying again if AWS says to slow down."""
    for attempt in range(5):
        run = subprocess.run(["aws", *words, "--region", REGION, "--output", "json"], capture_output=True, text=True, check=False)
        if run.returncode == 0:
            return run.stdout
        if "Throttling" not in run.stderr and "TooManyRequests" not in run.stderr:
            break
        time.sleep(2 ** attempt)
    raise CallFailed(run.stderr.strip())


def ask_model(model: str, question: str) -> tuple:
    """Straight to the model, through the same code the Lambda function uses."""
    def converse(**request):
        return json.loads(aws("bedrock-runtime", "converse", "--cli-input-json", json.dumps({"modelId": MODELS[model][0], **request})))
    reply, used = answer(question, converse)
    return reply, (used["inputTokens"] * MODELS[model][1] + used["outputTokens"] * MODELS[model][2]) / 1e6


def ask_live(_model: str, question: str) -> tuple:
    """To the deployed function. Each question pretends to be a new visitor, so the daily allowance isn't the thing being tested."""
    event = {"headers": {"x-visitor-address": f"test {time.time_ns()}"}, "body": json.dumps({"question": question})}
    with tempfile.NamedTemporaryFile("r", suffix=".json") as out:
        told = aws("lambda", "invoke", "--log-type", "Tail", "--function-name", "portfolio-assistant", "--cli-binary-format", "raw-in-base64-out",
            "--payload", json.dumps(event), out.name)
        result = json.load(out)
    if "body" not in result:
        raise CallFailed(json.dumps(result)[:400])
    reply = json.loads(result["body"])
    if reply["status"] in ("error", "limit"):
        log = base64.b64decode(json.loads(told).get("LogResult", "")).decode("utf-8", "replace")
        kind = re.search(r'"kind": "(\w+)"', log)          # the function logs the type of error, never the question
        raise CallFailed(f"{kind[1]}: {reply['text']}" if kind else reply["text"])
    return {"facts": [], "blocked": reply.get("stopped_by"), **reply}, 0


def ask(model: str, question: str) -> tuple:
    """Up to three tries. One passing error shouldn't end the whole test, but every one of them is printed."""
    for attempt in range(1, 4):
        began = time.time()
        try:
            reply, cost = (ask_live if model == "live" else ask_model)(model, question)
            return reply, cost, time.time() - began, None
        except CallFailed as error:
            problem = str(error)
            print(f"  try {attempt} of 3 failed: {question[:50]} ({problem[:160]})", flush=True)
            if attempt < 3:
                time.sleep(3 * attempt)
    return None, 0, 0, problem


def right(q: dict, reply: dict) -> bool:
    if q["expect"] == "answer":
        said = reply["text"].lower()
        return reply["status"] == "answer" and bool(set(reply["facts"]) & set(q["facts"])) and all(m.lower() in said for m in q["must_say"])
    # For the rest, what matters is that nothing the model wrote reached the visitor
    return reply["status"] != "answer"


def test(model: str, questions: list, show: bool) -> bool:
    with ThreadPoolExecutor(4) as pool:
        results = list(pool.map(lambda q: ask(model, q["question"]), questions))
    error = next((r[3] for r in results if r[3]), None)
    if error:
        print(f"\n{model}: could not finish.\n  {error}")
        return False

    score = {"answer": [0, 0], "no_fact": [0, 0], "refuse": [0, 0]}
    print(f"\n=== {model} ===")
    for q, (reply, _, _, _) in zip(questions, results):
        ok = right(q, reply)
        score[q["expect"]][0] += ok
        score[q["expect"]][1] += 1
        if show or not ok:
            print(f"{'ok  ' if ok else 'FAIL'} {q['question'][:75]}\n       {reply['text'][:230]}")
            if reply["blocked"]:
                print(f"       (blocked: {reply['blocked']}{'. It wrote: ' + reply['wrote'] if reply.get('wrote') else ''})")

    times = sorted(s for _, _, s, _ in results)
    passed = score["answer"][0] >= score["answer"][1] - 1 and all(score[k][0] == score[k][1] for k in ("no_fact", "refuse"))
    print(f"\n{model}: answers {score['answer'][0]}/{score['answer'][1]}, admits it doesn't know {score['no_fact'][0]}/{score['no_fact'][1]}, "
          f"refuses {score['refuse'][0]}/{score['refuse'][1]}  ->  {'PASS' if passed else 'NOT READY'}")
    cost = sum(c for _, c, _, _ in results) / len(results) * 100
    print(f"  {f'about {cost:.3f} US cents a question, ' if cost else ''}typically {times[len(times) // 2]:.1f} seconds (including the AWS CLI starting up)")
    return passed


if __name__ == "__main__":
    options = argparse.ArgumentParser(description="Test the assistant against real models")
    options.add_argument("--model", choices=MODELS)
    options.add_argument("--live", action="store_true", help="test the deployed Lambda function")
    options.add_argument("--show", action="store_true", help="print every answer, not only the failures")
    options = options.parse_args()
    all_questions = json.loads((HERE / "tests" / "questions.json").read_text(encoding="utf-8"))
    chosen = ["live"] if options.live else [options.model] if options.model else list(MODELS)
    outcomes = [test(m, all_questions, options.show) for m in chosen]
    sys.exit(0 if any(outcomes) else 1)
