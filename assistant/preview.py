"""Try the website with the real AI, on this computer only. Nothing is deployed.

    AWS_PROFILE=portfolio python3 assistant/preview.py        then open http://127.0.0.1:8020

It runs the same code as the Lambda function, with the deployed guardrail and model, so each question costs about half a US cent.
The limits (10 cents a day for each visitor) are counted in memory, so the live counters aren't touched. Feedback isn't sent.
"""
import json
import os
import sys
import tempfile
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

HERE = Path(__file__).parent
sys.path[:0] = [str(HERE), str(HERE / "src"), str(HERE / "tests")]
import app  # noqa: E402
from evaluate import CallFailed, aws  # noqa: E402
from test_app import PretendTable  # noqa: E402

PORT = 8020
OURS = {f"127.0.0.1:{PORT}", f"localhost:{PORT}"}


def call(command: str, request: dict) -> dict:
    """One Bedrock call through the AWS CLI. The request goes in a private file, so the question never shows in the list of running programs."""
    with tempfile.NamedTemporaryFile("w", suffix=".json") as file:
        json.dump(request, file)
        file.flush()
        return json.loads(aws("bedrock-runtime", command, "--cli-input-json", f"file://{file.name}"))


class Bedrock:
    def apply_guardrail(self, **request): return call("apply-guardrail", request)
    def converse(self, **request): return call("converse", request)


class NoEmail:
    def publish(self, **_): raise RuntimeError("the preview sends nothing")


class Page(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("cache-control", "no-store")
        super().end_headers()

    def do_POST(self):
        # Only this preview's own page may ask, so no other website open in the browser can spend anything
        origin = (self.headers.get("origin") or "").removeprefix("http://")
        size = int(self.headers.get("content-length") or 0)
        if self.path != "/api/ask" or origin not in OURS or self.headers.get("host") not in OURS or size > 20000:
            return self.send_error(403)
        reply = app.handler({"headers": {"x-visitor-address": "preview"}, "body": self.rfile.read(size).decode("utf-8", "replace")}, None)
        body = reply["body"].encode()
        self.send_response(reply["statusCode"])
        self.send_header("content-type", "application/json")
        self.send_header("content-length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *_): pass


def main() -> None:
    try:
        live = json.loads(aws("lambda", "get-function-configuration", "--function-name", "portfolio-assistant"))["Environment"]["Variables"]
    except CallFailed as error:
        sys.exit(f"Can't reach AWS: {error}")
    os.environ.update({name: live[name] for name in ("GUARDRAIL", "GUARDRAIL_VERSION", "MODEL_ID")},
                      TABLE="preview", FEEDBACK_TABLE="preview", FEEDBACK_TOPIC="preview", VISITOR_LIMIT="100000", MONTH_LIMIT="10000000", PER_MINUTE="10")
    table = PretendTable()
    table.full = True                            # so feedback says it couldn't be sent, instead of pretending it was
    app._made.update({"dynamodb": table, "bedrock-runtime": Bedrock(), "sns": NoEmail()})
    try:
        server = ThreadingHTTPServer(("127.0.0.1", PORT), partial(Page, directory=str(HERE.parent / "site")))
    except OSError:
        sys.exit(f"The preview is already running. Open http://127.0.0.1:{PORT}")
    print(f"Ready: http://127.0.0.1:{PORT}  (press Ctrl+C to stop)", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopped.")


if __name__ == "__main__":
    main()
