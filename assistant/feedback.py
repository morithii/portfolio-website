"""Saves all the feedback visitors have left as a spreadsheet in your Downloads folder.

    AWS_PROFILE=portfolio python3 assistant/feedback.py

It goes outside this folder on purpose, because the repository is public.
"""
import csv
import json
import subprocess
import sys
from pathlib import Path

SAVE_AS = Path.home() / "Downloads" / "portfolio-feedback.csv"


def safe(text: str) -> str:
    """A spreadsheet runs anything that starts with one of these as a formula, and visitors can type what they like."""
    return "'" + text if text.startswith(("=", "+", "-", "@")) else text


def rows(items: list) -> list:
    found = [[item[name]["S"] for name in ("day", "good", "better")] for item in items]
    return [[day, safe(good), safe(better)] for day, good, better in sorted(found, reverse=True)]


def main() -> None:
    run = subprocess.run(["aws", "dynamodb", "scan", "--table-name", "portfolio-feedback", "--region", "eu-west-2", "--output", "json"],
                         capture_output=True, text=True, check=False)
    if run.returncode:
        sys.exit(f"Couldn't read the feedback. Is your AWS login still active?\n{run.stderr.strip()}")
    found = rows(json.loads(run.stdout)["Items"])
    with SAVE_AS.open("w", newline="", encoding="utf-8-sig") as file:      # utf-8-sig so Excel shows curly quotes properly
        csv.writer(file).writerows([["Date", "What stood out?", "What could be better?"], *found])
    print(f"Saved {len(found)} pieces of feedback to {SAVE_AS}")


if __name__ == "__main__":
    main()
