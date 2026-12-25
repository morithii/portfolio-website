"""Fails the pipeline if CodeQL found anything rated high or critical (7.0 or above out of 10).

CodeQL only reports what it finds. This turns the report into a gate, so the deploy job can't start.
"""
import json
import sys
from pathlib import Path

LIMIT = 7.0


def serious(report: dict) -> list[str]:
    lines = []
    for run in report["runs"]:
        tools = [run["tool"]["driver"], *run["tool"].get("extensions", [])]
        rules = {rule["id"]: rule for tool in tools for rule in tool.get("rules", [])}
        for result in run["results"]:
            score = float(rules.get(result["ruleId"], {}).get("properties", {}).get("security-severity", 0))
            if score >= LIMIT:
                place = result["locations"][0]["physicalLocation"]
                file, line = place["artifactLocation"]["uri"], place["region"]["startLine"]
                lines.append(f"{score} {result['ruleId']} {file}:{line} {result['message']['text']}")
    return lines


if __name__ == "__main__":
    files = list(Path(sys.argv[1]).rglob("*.sarif"))
    if not files:
        sys.exit("No CodeQL report found, so nothing was checked.")
    found = [line for file in files for line in serious(json.loads(file.read_text()))]
    print("\n".join(found) or "No high or critical findings.")
    sys.exit(bool(found))
