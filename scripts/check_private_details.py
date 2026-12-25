"""Stops a phone number or email address being published by accident, including inside a PDF.

Everything in this repository is public. My CV is the one place my contact details are meant to be, so it is the only
file allowed to hold them. Anywhere else, they are a mistake.
It never prints the detail itself, because pipeline logs are public too.
"""
import re
import sys
from pathlib import Path

EMAIL = re.compile(r"[\w.+-]+@[\w-]+\.[A-Za-z]{2,}")
UK_PHONE = re.compile(r"(?<![\w.])(?:\+44\s?\(?0?\)?|0)[\s-]?[1-37](?:[\s-]?\d){8,9}(?!\w)")
# Icon coordinates can look like phone numbers, so they are left out
DRAWING = re.compile(r'\s(?:d|points|viewBox|transform)="[^"]*"')
IGNORED_EMAILS = ("@example.com", "@users.noreply.github.com")

ALLOWED = (
    "site/morithi-makgoba-cv.pdf",           # recruiters need a way to reach me
    "site/FONT-LICENSE.txt",                 # the font maker's own address
    "scripts/check_private_details.py",      # the patterns in this file
)


def read(path: Path) -> str:
    if path.suffix.lower() != ".pdf":
        return DRAWING.sub(" ", path.read_text(encoding="utf-8", errors="ignore"))
    from pypdf import PdfReader

    parts = []
    reader = PdfReader(path)
    parts.append(str(dict(reader.metadata or {})))
    for page in reader.pages:
        parts.append(page.extract_text() or "")
        for note in page.get("/Annots") or []:          # links such as mailto: and tel:
            action = note.get_object().get("/A")
            if action:
                parts.append(str(action.get_object().get("/URI", "")))
    return "\n".join(parts)


def problems(text: str) -> list[str]:
    found = []
    if any(not e.lower().endswith(IGNORED_EMAILS) for e in EMAIL.findall(text)):
        found.append("an email address")
    if UK_PHONE.search(text) or "tel:" in text:
        found.append("a phone number")
    return found


def main(names: list[str]) -> int:
    failed = False
    for name in names:
        if name in ALLOWED:
            continue
        for problem in problems(read(Path(name))):
            print(f"{name}: contains {problem}. Remove it, because this repository is public.")
            failed = True
    return int(failed)


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
