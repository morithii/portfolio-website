"""The Lambda function behind the assistant. One question in, one checked answer out.

The order matters, because each step is cheaper than the next:
    0. sense       is it a question at all?             (free)
    1. limits      is there budget left?                (DynamoDB)
    2. question    does it look like an attack?         (Bedrock Guardrails)
    3. model       suggests an answer from the facts    (Claude on Bedrock)
    4. evidence    is every claim backed by a fact?     (answer.py)

It keeps no memory of the conversation, and never logs what the visitor typed.
Feedback takes a shorter path: it is saved and emailed to Morithi, with nothing about
who sent it, and never reaches the AI.
"""
from __future__ import annotations

import base64
import json
import math
import os
import time
import uuid

from answer import MAX_QUESTION, MAX_TOKENS, REPLIES, answer, unclear
from limits import LimitReached, Limits

PRICE_IN, PRICE_OUT = float(os.environ.get("PRICE_IN", "1.10")), float(os.environ.get("PRICE_OUT", "5.50"))   # dollars per million tokens
TYPICAL = 5000                       # what a normal question costs, to tell visitors roughly how many they have left
GUARDRAIL_COST = 200                 # generous, in millionths of a dollar
MOST_INPUT = 10500                   # tokens over both tries. Today's facts and rules need an estimated 8,800
MOST = math.ceil(MOST_INPUT * PRICE_IN + 2 * MAX_TOKENS * PRICE_OUT) + GUARDRAIL_COST

LIMIT_REPLIES = {
    "minute": "That’s a lot of questions at once. Please wait a minute and try again.",
    "visitor": "You’ve used today’s allowance. Please message Morithi on LinkedIn.",
    "month": "I’m resting until next month. Please message Morithi on LinkedIn.",
}
FEEDBACK_EACH, FEEDBACK_ALL, MAX_FEEDBACK = 2, 30, 500      # a visitor's limit for a day, everyone's, and characters in each box
KEEP_FEEDBACK = 365 * 86400            # a year, in seconds
PROBLEM = "Something went wrong at my end. Please try again, or message Morithi on LinkedIn."

_made: dict = {}


def client(name: str):
    """AWS clients are made once and reused, which keeps later questions quick."""
    if name not in _made:
        import boto3
        from botocore.config import Config
        _made[name] = boto3.client(name, config=Config(connect_timeout=3, read_timeout=12, retries={"max_attempts": 2}))
    return _made[name]


def limits() -> Limits:
    if "limits" not in _made:
        _made["limits"] = Limits(client("dynamodb"), os.environ["TABLE"], int(os.environ["VISITOR_LIMIT"]),
                                 int(os.environ["MONTH_LIMIT"]), int(os.environ["PER_MINUTE"]))
    return _made["limits"]


def questions_left(remaining: int) -> int:
    """Roughly how many more questions fit. Each one needs room for the most it could cost."""
    return 0 if remaining < MOST else (remaining - MOST) // TYPICAL + 1


def looks_like_an_attack(question: str) -> bool:
    result = client("bedrock-runtime").apply_guardrail(
        guardrailIdentifier=os.environ["GUARDRAIL"], guardrailVersion=os.environ["GUARDRAIL_VERSION"], source="INPUT",
        content=[{"text": {"text": question, "qualifiers": ["guard_content"]}}])
    return result["action"] == "GUARDRAIL_INTERVENED"


def respond(code: int, status: str, text: str, **more) -> dict:
    return {"statusCode": code, "headers": {"content-type": "application/json", "cache-control": "no-store"},
            "body": json.dumps({"status": status, "text": text, **more}, ensure_ascii=False)}


def log(**facts) -> None:
    """One line for each question, with no question text and nothing about the visitor."""
    print(json.dumps(facts))


def spending(spent: dict) -> dict:
    """The numbers behind the meter on the page, in millionths of a dollar: [spent, limit]."""
    return {"visitor": [max(0, spent["visitor"]), limits().visitor_limit], "month": [max(0, spent["month"]), limits().month_limit]}


def left(spent: dict) -> int:
    return max(0, limits().visitor_limit - spent["visitor"])


def read_message(event: dict) -> dict:
    body = event.get("body") or ""
    try:
        if event.get("isBase64Encoded"):
            body = base64.b64decode(body).decode("utf-8")
        message = json.loads(body)
    except ValueError:
        return {}
    return message if isinstance(message, dict) else {}


def read_question(message: dict) -> str | None:
    question = message.get("question")
    if not isinstance(question, str) or not question.strip() or len(question) > MAX_QUESTION:
        return None
    return question.strip()


def read_feedback(message: dict) -> dict | None:
    """The two boxes as plain text on one line each, or None if there is nothing usable."""
    given = message.get("feedback")
    if not isinstance(given, dict):
        return None
    boxes = {name: given.get(name, "") for name in ("good", "better")}
    if any(not isinstance(text, str) or len(text) > MAX_FEEDBACK for text in boxes.values()):
        return None
    boxes = {name: " ".join("".join(c if c.isprintable() else " " for c in text).split()) for name, text in boxes.items()}
    return boxes if any(boxes.values()) else None


def take_feedback(message: dict, address: str) -> dict:
    """Saves the feedback, then emails it to Morithi. Neither says anything about the visitor, and the text is never logged.

    Saving comes first, so nothing is lost if the email fails.
    """
    boxes = read_feedback(message)
    if boxes is None:
        return respond(400, "error", f"Please write up to {MAX_FEEDBACK} characters in either box.")
    try:
        limits().allow_feedback(address, FEEDBACK_EACH, FEEDBACK_ALL)
        now = time.time()
        client("dynamodb").put_item(TableName=os.environ["FEEDBACK_TABLE"], Item={
            "id": {"S": str(uuid.uuid4())}, "day": {"S": time.strftime("%Y-%m-%d", time.gmtime(now))},      # the day, not the time
            "good": {"S": boxes["good"]}, "better": {"S": boxes["better"]}, "expires": {"N": str(int(now) + KEEP_FEEDBACK)}})
    except LimitReached:
        log(result="limit", limit="feedback")
        return respond(429, "limit", "Thank you, that’s all the feedback I can take today.")
    except Exception as error:        # noqa: BLE001  the visitor gets a polite reply whatever broke
        log(result="error", kind=type(error).__name__)
        return respond(502, "error", "That couldn’t be sent. Please try again later.")
    try:
        client("sns").publish(
            TopicArn=os.environ["FEEDBACK_TOPIC"], Subject="Feedback from your portfolio",
            Message=f"What stood out?\n{boxes['good'] or '(left blank)'}\n\nWhat could be better?\n{boxes['better'] or '(left blank)'}\n\n"
                    "Sent anonymously by a website visitor, so be careful with any links.")
        log(result="feedback", emailed=True)
    except Exception as error:        # noqa: BLE001  it's already saved, so the visitor needn't send it again
        log(result="feedback", emailed=False, kind=type(error).__name__)
    return respond(200, "thanks", "Thank you. That goes straight to Morithi, with nothing about you.")


def handler(event: dict, _context) -> dict:
    began = time.time()
    message = read_message(event)
    # Set by CloudFront, which overwrites anything the visitor sends under this name
    address = (event.get("headers") or {}).get("x-visitor-address", "unknown")

    if message.get("spending") is True:          # the page asking what to show on the meter. No AI involved
        try:
            return respond(200, "spending", "", spending=spending(limits().spent(address)))
        except Exception as error:    # noqa: BLE001  the page can manage without it
            log(result="error", kind=type(error).__name__)
            return respond(502, "error", PROBLEM)

    if "feedback" in message:
        return take_feedback(message, address)

    question = read_question(message)
    if question is None:
        return respond(400, "error", f"Please send a question of up to {MAX_QUESTION} characters.")

    if unclear(question):
        log(result="unclear", stopped_by="question", cost=0)
        return respond(200, "unclear", REPLIES["unclear"], stopped_by="question", cost=0)

    try:
        keys = limits().reserve(address, MOST)
    except LimitReached as reached:
        name = str(reached)
        log(result="limit", limit=name)
        return respond(429, "limit", LIMIT_REPLIES[name], stopped_by="limit")
    except Exception as error:        # noqa: BLE001  if the budget can't be checked, nothing is asked
        log(result="error", kind=type(error).__name__)
        return respond(502, "error", PROBLEM)

    cost = GUARDRAIL_COST
    try:
        if looks_like_an_attack(question):
            spent = limits().settle(keys, MOST, cost)
            log(result="refuse", stopped_by="question", cost=cost)
            return respond(200, "refuse", REPLIES["refuse"], stopped_by="question", questions_left=questions_left(left(spent)),
                           cost=cost, spending=spending(spent))

        model = os.environ["MODEL_ID"]
        reply, used = answer(question, lambda **request: client("bedrock-runtime").converse(modelId=model, **request))
        cost = math.ceil(round(used["inputTokens"] * PRICE_IN + used["outputTokens"] * PRICE_OUT, 6)) + GUARDRAIL_COST
        spent = limits().settle(keys, MOST, cost)
    except Exception as error:        # noqa: BLE001  the visitor gets a polite reply whatever broke, and the alarm sees the log
        log(result="error", kind=type(error).__name__)
        return respond(502, "error", PROBLEM)

    stopped_by = None if reply["status"] == "answer" else "evidence"
    log(result=reply["status"], stopped_by=stopped_by, blocked=reply["blocked"], facts=reply["facts"], cost=cost,
        tokens_in=used["inputTokens"], tokens_out=used["outputTokens"], seconds=round(time.time() - began, 2))
    return respond(200, reply["status"], reply["text"], facts=reply["facts"], sources=reply["sources"], stopped_by=stopped_by,
                   questions_left=questions_left(left(spent)), cost=cost, spending=spending(spent))
