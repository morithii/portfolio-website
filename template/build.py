"""Builds a Cloud Club member's portfolio from one content file, in the design of this website.

    python3 template/build.py template/example/content.json /tmp/example

The member's words and pictures live in the content file's folder. The styles, scripts and icons come from site/, so the
design is only kept in one place. Every word is escaped, and every link and file name is checked, because one day the
content will come from people I don't know.
"""
import base64
import json
import re
import shutil
import sys
from html import escape
from pathlib import Path

HERE = Path(__file__).resolve().parent
SITE = HERE.parent / "site"
SHARED = ("styles.css", "pages.css", "pages.js", "site.js", "favicon.svg", "instrument-sans.woff2", "FONT-LICENSE.txt")
CLUB = "https://morithi.cloudclub.io"

ID = re.compile(r"[a-z0-9]{1,30}")                      # no hyphens: the address uses them to split page from part
FILE = re.compile(r"[A-Za-z0-9][\w-]*(/[A-Za-z0-9][\w-]*)*\.(webp|png|jpg|pdf)")
STARTS = {"webp": b"RIFF", "png": b"\x89PNG", "jpg": b"\xff\xd8\xff", "pdf": b"%PDF"}
BIGGEST = 2_000_000

# Tools that aren't AWS services get a different icon frame
OTHER = set("airflow bigquery docker github heroku kubernetes linux nifi powershell python rails rest salesforce scanning "
            "splunk sql terraform twilio windows".split())
BADGES = {
    "design": "M50 32l22 12v24L50 80 28 68V44zM28 44l22 12 22-12M50 56v24",
    "cloud": "M34 70h32a13 13 0 0 0 2-26 19 19 0 0 0-36-3 15 15 0 0 0 2 29z",
    "code": "M36 42L24 56l12 14M64 42l12 14-12 14M56 38L44 74",
    "study": "M22 48l28-13 28 13-28 13zM34 54v14c8 7 24 7 32 0V54",
}


class ContentError(Exception):
    """The content file has mistakes. The message lists them all, in words a member can act on."""


# What a content file may hold. "!" means it must be there. A list means "any number of these"
LINK, PICTURE, DOCUMENT, NAME, ICON, BADGE, YES = "link", "picture", "document", "name", "icon", "badge", "yes"
TOOL = {"icon!": ICON, "name!": 40}
ROLE = {"id!": NAME, "company!": 60, "job!": 60, "dates!": 40, "full_dates": 60, "summary!": 90, "logo": PICTURE, "result!": 40,
        "result_text!": 140, "points!": [140], "more": [220], "tools": [TOOL], "tools_title": 40, "see_also": {"id!": NAME, "text!": 60}}
SHAPE = {
    "address!": LINK, "title!": 80, "description!": 200, "share_image": PICTURE,
    "person!": {"name!": 60, "role!": 60, "place!": 60, "available": 60, "focus!": 120, "photo": PICTURE, "cv": DOCUMENT,
                "linkedin!": LINK, "github": LINK, "highlights": [{"title!": 20, "text!": 40}]},
    "project_types": [20],
    "projects": [{"id!": NAME, "title!": 60, "topic!": 50, "summary!": 80, "text!": 140, "types": [20], "main": YES,
                  "tile": PICTURE, "diagram": PICTURE, "flow": [TOOL], "visitors": YES, "alt": 700, "code": LINK,
                  "choices": [{"title!": 60, "text!": 300}]}],
    "experience": {"now": [ROLE], "before": [ROLE]},
    "certificates": [{"title!": 60, "text": 80, "badge!": BADGE}],
    "community": {"title!": 60, "text!": 300, "link!": LINK, "link_text!": 60},
    "skills": [{"area!": 40, "tools!": [{"icon!": ICON, "name!": 40, "says!": 200, "where!": 120}]}],
    "personal": [{"title!": 40, "text!": 300, "picture!": PICTURE, "alt!": 200, "photographer": 60, "wide": YES, "low": YES}],
    "contact!": {"title!": 60, "text!": 140, "about": [400], "facts": [140]},
}


def problems(value, shape, folder: Path, where="content") -> list[str]:
    """Compares the content with SHAPE and returns every mistake, not just the first."""
    if isinstance(shape, dict):
        if not isinstance(value, dict):
            return [f"{where}: should be a group of named answers"]
        known = {k.rstrip("!"): (k.endswith("!"), s) for k, s in shape.items()}
        found = [f"{where}: “{k}” isn't something the template uses" for k in value if k not in known]
        for key, (needed, inner) in known.items():
            if key in value:
                found += problems(value[key], inner, folder, f"{where} > {key}")
            elif needed:
                found.append(f"{where}: “{key}” is missing")
        return found
    if isinstance(shape, list):
        if not isinstance(value, list) or len(value) > 40:
            return [f"{where}: should be a list of up to 40"]
        return [p for i, v in enumerate(value, 1) for p in problems(v, shape[0], folder, f"{where} {i}")]
    if shape == YES:
        return [] if isinstance(value, bool) else [f"{where}: should be true or false"]
    if not isinstance(value, str) or not value.strip():
        return [f"{where}: should be some words"]
    if any(ord(c) < 32 or ord(c) in range(0x202A, 0x202F) or ord(c) in range(0x2066, 0x206A) for c in value):
        return [f"{where}: has a hidden character in it"]
    if isinstance(shape, int):
        return [] if len(value) <= shape else [f"{where}: is {len(value)} characters, and {shape} is the most that fits"]
    if shape == LINK:
        return [] if re.fullmatch(r"https://[a-z0-9-]+(\.[a-z0-9-]+)+(/[\w./%?=&#~-]*)?", value) else [f"{where}: should be a link that starts with https://"]
    if shape == NAME:
        return [] if ID.fullmatch(value) else [f"{where}: should be one short word, in small letters or numbers"]
    if shape == ICON:
        return [] if icon_file(value) else [f"{where}: there is no icon called “{value[:40]}”"]
    if shape == BADGE:
        return [] if value in BADGES else [f"{where}: should be one of {', '.join(BADGES)}"]
    return file_problems(value, shape, folder, where)


def file_problems(value, shape, folder, where):
    if not FILE.fullmatch(value) or value.endswith(".pdf") != (shape == DOCUMENT):
        return [f"{where}: should be a {'PDF' if shape == DOCUMENT else 'WebP, PNG or JPG picture'} with a simple file name"]
    path = folder / value
    if path.is_symlink() or not path.is_file() or not path.resolve().is_relative_to(folder.resolve()):
        return [f"{where}: can't find the file “{value}”"]
    if path.stat().st_size > BIGGEST:
        return [f"{where}: “{value}” is over 2 MB"]
    if not path.read_bytes().startswith(STARTS[value.rsplit(".", 1)[1]]):
        return [f"{where}: “{value}” isn't really that kind of file"]
    return []


def check(content, folder: Path):
    found = problems(content, SHAPE, folder)
    if not found:
        roles = [r for group in content.get("experience", {}).values() for r in group]
        for kind, ids in (("project", [p["id"] for p in content.get("projects", [])]), ("role", [r["id"] for r in roles])):
            found += [f"Two {kind}s are both called “{i}”" for i in sorted({i for i in ids if ids.count(i) > 1})]
        found += [f"role {r['id']}: “see_also” points to a role that isn't there" for r in roles if r.get("see_also", {}).get("id", r["id"]) not in {x["id"] for x in roles}]
        for p in content.get("projects", []):
            if ("diagram" in p) == bool(p.get("flow")):
                found.append(f"project {p['id']}: needs either a “diagram” picture or a “flow” of tools")
            if "diagram" in p and "alt" not in p:
                found.append(f"project {p['id']}: describe the diagram in “alt”, for people who can't see it")
            if not 1 < len(p.get("flow", "ab")) < 7:
                found.append(f"project {p['id']}: a “flow” needs between two and six tools")
            found += [f"project {p['id']}: “{t}” isn't in project_types" for t in p.get("types", []) if t not in content.get("project_types", [])]
        found += [f"skills > {a['area']}: needs at least one tool" for a in content.get("skills", []) if not a["tools"]]
    if found:
        raise ContentError("\n".join(found))


# ---------- Small pieces of page ----------
def icon_file(name):
    if not re.fullmatch(r"[a-z0-9]+", name):
        return None
    return next((f"icons/{name}.{end}" for end in ("svg", "png") if (SITE / "icons" / f"{name}.{end}").is_file()), None)


def e(words):
    return escape(words, quote=True)


def heading(words):
    return e(words).replace("e-commerce", '<span class="whole">e-commerce</span>')          # never split over two lines


def use(name):
    return f'<svg class="i" aria-hidden="true"><use href="#i-{name}"/></svg>'


def away(link, words, kind="", label=""):
    extra = (f' class="{kind}"' if kind else "") + (f' aria-label="{e(label)}"' if label else "")
    return f'<a{extra} href="{e(link)}" target="_blank" rel="noopener">{e(words)}</a>'


def picture_of(tool, size, lazy=False):
    frame = "other" if tool["icon"] in OTHER else "aws"
    return f'<span class="{frame}"><img src="{icon_file(tool["icon"])}" alt="" width="{size}" height="{size}"{" loading=\"lazy\"" if lazy else ""}></span>{e(tool["name"])}'


def dialog(kind, name, title_id, title, body):
    return (f'<dialog class="modal {kind}" id="{name}" aria-labelledby="{title_id}"><form method="dialog"><button aria-label="Close">×</button></form>'
            f'<h3 id="{title_id}">{heading(title)}</h3>{body}</dialog>\n')


def pixels(path: Path):
    """The width and height of a picture, so the page doesn't jump while it loads."""
    data = path.read_bytes()
    if path.suffix == ".png":
        return int.from_bytes(data[16:20]), int.from_bytes(data[20:24])
    if path.suffix == ".webp":
        if data[12:16] == b"VP8X":
            return int.from_bytes(data[24:27], "little") + 1, int.from_bytes(data[27:30], "little") + 1
        if data[12:16] == b"VP8L":
            bits = int.from_bytes(data[21:25], "little")
            return (bits & 0x3FFF) + 1, (bits >> 14 & 0x3FFF) + 1
        return int.from_bytes(data[26:28], "little") & 0x3FFF, int.from_bytes(data[28:30], "little") & 0x3FFF
    at = 2
    while at + 9 < len(data):
        if data[at + 1] in (0xC0, 0xC1, 0xC2):
            return int.from_bytes(data[at + 7:at + 9]), int.from_bytes(data[at + 5:at + 7])
        at += 2 + int.from_bytes(data[at + 2:at + 4])
    return 800, 800


# ---------- Pictures made for members who don't have one ----------
def initials(name):
    letters = "".join(w[0] for w in name.split()[:2]).upper()
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800"><linearGradient id="g" x2="1" y2="1"><stop stop-color="#1d4ed8"/>'
            '<stop offset="1" stop-color="#7c3aed"/></linearGradient><path fill="url(#g)" d="M0 0h800v800H0z"/><text x="400" y="505" text-anchor="middle" '
            f'font-family="system-ui,sans-serif" font-size="300" font-weight="700" fill="#fff">{e(letters)}</text></svg>\n')


def flow_picture(tools, visitors=True):
    """A simple diagram, drawn from a list of tools in order. Visitors come first, unless nobody visits (a scheduled job)."""
    stops = [None, *tools] if visitors else tools
    step, y, parts = 1560 / len(stops), 340, []
    size = min(210, step * .58)
    for i, tool in enumerate(stops):
        x = 20 + step * (i + .5)
        if tool:
            path = SITE / icon_file(tool["icon"])
            kind = "svg+xml" if path.suffix == ".svg" else "png"
            parts.append(f'<image x="{x - size / 2:.0f}" y="{y - size / 2:.0f}" width="{size:.0f}" height="{size:.0f}" href="data:image/{kind};base64,{base64.b64encode(path.read_bytes()).decode()}"/>')
            if i:
                parts.append(f'<path d="M{x - step + size / 2 + 16:.0f} {y}H{x - size / 2 - 18:.0f}" stroke="#232f3e" stroke-width="4" marker-end="url(#a)"/>')
        else:
            parts.append(f'<g fill="none" stroke="#232f3e" stroke-width="7"><circle cx="{x:.0f}" cy="{y - 42}" r="38"/><path d="M{x - 72:.0f} {y + 78}c0-96 144-96 144 0z"/></g>')
        words = (tool["name"] if tool else "Visitors").split()
        lines = [""]
        for w in words:
            if lines[-1] and len(lines[-1]) + len(w) > step / 21:
                lines.append("")
            lines[-1] = f"{lines[-1]} {w}".strip()
        parts += [f'<text x="{x:.0f}" y="{y + size / 2 + 62 + 46 * n:.0f}" text-anchor="middle">{e(line)}</text>' for n, line in enumerate(lines)]
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 776" width="1600" height="776" font-family="Arial,sans-serif" font-size="40" font-weight="600" fill="#232f3e">'
            '<marker id="a" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0l10 5-10 5z"/></marker>'
            f'<path fill="#fff" d="M0 0h1600v776H0z"/>{"".join(parts)}</svg>\n')


# ---------- The pages ----------
def home(c):
    p = c["person"]
    start = next((f'<a class="btn main" href="#{at}">{words} {use("arrow")}</a>' for key, at, words in
                  (("projects", "projects", "See my projects"), ("experience", "experience", "See my experience")) if c.get(key)), '<a class="btn main" href="#contact">Get in touch</a>')
    cv = f'<a class="btn cv" href="{e(p["cv"])}" download>{use("file")} Download CV</a>' if "cv" in p else ""
    links = away(p["linkedin"], "LinkedIn") + (away(p["github"], "GitHub") if "github" in p else "")
    floats = "".join(f'<p class="float {side}">{use(icon)}<span><b>{e(h["title"])}</b>{e(h["text"])}</span></p>'
                     for h, side, icon in zip(p.get("highlights", []), "ab", ("shield", "cloud")))
    live = f'<p class="live">{e(p["available"])}</p>' if "available" in p else ""
    return f'''<div id="home" data-page>
<section class="hero">
  <div class="intro">
    {live}
    <h1>Hi, I’m <span>{e(p["name"])}</span></h1>
    <p class="role">{e(p["role"])} in {e(p["place"])}</p>
    <p class="lead">{e(p["focus"])}</p>
    <p class="actions">{start}{cv}</p>
    <p class="follow">{links}</p>
  </div>
  <figure>
    <div class="face"><div class="ring"><img src="{e(p.get("photo", "initials.svg"))}" alt="{e(p["name"])}" width="800" height="800"></div>
    {floats}</div>
  </figure>
</section>
</div>
'''


def project_pictures(p):
    big = p.get("diagram") or f"diagram-{p['id']}.svg"
    return big, p.get("tile", big)


def projects(c, folder):
    slug = lambda words: re.sub(r"\W+", "-", words.lower())
    def size(name):
        return "{}\" height=\"{}".format(*(pixels(folder / name) if not name.endswith(".svg") else (1600, 776)))
    def tile(p):
        code = away(p["code"], "GitHub", "pill", f'{p["title"].split(":")[0]} on GitHub') if "code" in p else ""
        gap = ". " if ":" in p["title"] else ": "
        small = project_pictures(p)[1]
        return (f'<li data-kinds="{" ".join(slug(t) for t in p.get("types", []))}"><div class="tile"><a href="#projects-{p["id"]}" aria-label="{e(p["title"] + gap + p["summary"])}">'
                f'<img src="{e(small)}" width="{size(small)}" alt=""></a><div class="peek"><small>{e(p["topic"])}</small><p>{e(p["summary"])}</p>'
                f'<div><span class="pill" aria-hidden="true">Open project</span>{code}</div></div></div><h3>{heading(p["title"])}</h3></li>\n')
    def page(p):
        big = project_pictures(p)[0]
        alt = p.get("alt") or "Diagram: " + ", then ".join([*(["visitors"] if p.get("visitors", True) else []), *(t["name"] for t in p["flow"])])
        why = f'<button class="btn" type="button" data-open="why-{p["id"]}">What I chose</button>' if p.get("choices") else ""
        code = away(p["code"], "View on GitHub", "btn") if "code" in p else ""
        return (f'<article class="job work" id="work-{p["id"]}" aria-labelledby="work-{p["id"]}-h" hidden><h2 id="work-{p["id"]}-h">{heading(p["title"])}</h2><p class="says">{e(p["text"])}</p>\n'
                f'<button type="button" class="plate" data-zoom aria-label="Enlarge the {e(p["title"])} diagram"><img src="{e(big)}" width="{size(big)}" loading="lazy" alt="{e(alt)}"></button>\n'
                f'<p class="actions">{(why + code).replace("btn", "btn main", 1)}</p></article>\n')
    def choices(p):
        return dialog("choice", f"why-{p['id']}", f"wt-{p['id']}", p["title"], "".join(f'<h4>{e(x["title"])}</h4><p>{e(x["text"])}</p>' for x in p["choices"]))
    all_of = c["projects"]
    main = [p for p in all_of if p.get("main")]
    rest = [p for p in all_of if not p.get("main")]
    kinds = "".join(f'<button type="button" data-kind="{slug(t)}" aria-pressed="false">{e(t)}</button>' for t in c.get("project_types", []))
    kinds = f'<div class="kinds" role="group" aria-label="Show projects by type"><button type="button" data-kind="" aria-pressed="true">All projects</button>{kinds}</div>' if kinds else ""
    rows = "".join(f'<ul class="tiles {name}">\n{"".join(map(tile, group))}</ul>\n' for name, group in (("stars", main), ("rest", rest)) if group)
    says = "Personal projects. The code is all public." if all("code" in p for p in all_of) else "Personal projects."
    return (f'<section id="projects" data-page aria-labelledby="work-h">\n<div id="works"><h2 id="work-h">Projects</h2><p class="says">{says}</p>{kinds}\n{rows}</div>\n'
            f'{"".join(map(page, all_of))}</section>\n{"".join(choices(p) for p in all_of if p.get("choices"))}')


def experience(c, folder):
    p, jobs = c["person"], c["experience"]
    def logo(r, size):
        return f'<i class="logo"><img src="{e(r["logo"])}" alt="" width="{size}" height="{size}"></i>' if "logo" in r else f'<i class="logo">{use("case")}</i>'
    def tile(r):
        return (f'<li><div class="tile role"><a href="#experience-{r["id"]}" aria-label="{e(r["company"])}, {e(r["job"])}, {e(r["dates"])}: {e(r["summary"])}">{logo(r, 58)}'
                f'<b>{e(r["company"])}</b><span>{e(r["job"])}</span><small>{e(r["dates"])}</small></a><div class="peek"><p>{e(r["summary"])}</p>'
                '<div><span class="pill" aria-hidden="true">See the role</span></div></div></div></li>\n')
    def has_more(r):
        return r.get("more") or r.get("tools")
    def page(r):
        more = f'<button type="button" class="btn" data-open="more-{r["id"]}">More detail and tech stack</button>' if has_more(r) else ""
        also = f'<p class="also"><a href="#experience-{r["see_also"]["id"]}">{e(r["see_also"]["text"])}</a></p>' if "see_also" in r else ""
        return (f'<article class="job" id="role-{r["id"]}" aria-labelledby="role-{r["id"]}-h" hidden>{logo(r, 40)}<h2 id="role-{r["id"]}-h">{e(r["company"])}</h2>'
                f'<p class="org">{e(r["job"])} <span>{e(r.get("full_dates", r["dates"]))}</span></p>\n<p class="big">{e(r["result"])}</p><p class="big-says">{e(r["result_text"])}</p>\n'
                f'<ul class="points">{"".join(f"<li>{e(x)}</li>" for x in r["points"])}</ul>\n{more}{also}</article>\n')
    def detail(r):
        tools = r.get("tools", [])
        rows = " sevens" if len(tools) > 12 else " two-rows" if len(tools) > 10 else ""
        did = f'<ul class="did">{"".join(f"<li>{e(x)}</li>" for x in r["more"])}</ul>' if r.get("more") else ""
        stack = f'<h4>{e(r.get("tools_title", "Tech stack"))}</h4><ul class="stack-icons{rows}">{"".join(f"<li>{picture_of(t, 40, True)}</li>" for t in tools)}</ul>' if tools else ""
        return dialog("more-job", f"more-{r['id']}", f"more-{r['id']}-h", r["company"], did + stack)
    def group(title, roles):
        shape = " four" if len(roles) == 4 else " few" if len(roles) % 3 else ""
        return f'<h3 class="when">{title}</h3>\n<ul class="tiles{shape}">\n{"".join(map(tile, roles))}</ul>\n' if roles else ""
    cv = f'<p><a class="btn cv" href="{e(p["cv"])}" download>{use("file")} Download my CV</a></p>' if "cv" in p else ""
    certs = '<p class="also"><a href="#certificates">Certifications and training</a></p>' if c.get("certificates") else ""
    roles = jobs.get("now", []) + jobs.get("before", [])
    return (f'<section id="experience" data-page aria-labelledby="exp-h">\n<div id="jobs"><div class="top-of"><h2 id="exp-h">Experience</h2>{cv}</div>\n'
            f'{group("Now", jobs.get("now", []))}{group("Before", jobs.get("before", []))}{certs}</div>\n{"".join(map(page, roles))}</section>\n{"".join(detail(r) for r in roles if has_more(r))}')


def certificates(c):
    def badge(x):
        text = f'<p>{e(x["text"])}</p>' if "text" in x else ""
        return (f'<li><svg viewBox="0 0 100 112" aria-hidden="true"><path d="M50 3l46 26v54L50 109 4 83V29z"/><path class="mark" d="{BADGES[x["badge"]]}"/></svg>'
                f'<div><h3>{e(x["title"])}</h3>{text}</div></li>')
    club = c.get("community")
    club = f'<div class="club"><div><h3>{e(club["title"])}</h3><p>{e(club["text"])}</p></div>{away(club["link"], club["link_text"], "btn")}</div>' if club else ""
    return (f'<section id="certificates" data-page aria-labelledby="cert-h">\n<div class="top-of"><h2 id="cert-h">Certifications and training</h2></div>\n'
            f'<ul class="badges">{"".join(map(badge, c["certificates"]))}</ul>{club}\n</section>\n')


def skills(c):
    areas = c["skills"]
    tabs = "".join(f'<button type="button" role="tab" id="area-{i}" aria-controls="kit-{i}" aria-selected="{"false" if i else "true"}"{" tabindex=-1" if i else ""}>{e(a["area"])}</button>' for i, a in enumerate(areas))
    kits = "".join(f'<div class="kit" role="tabpanel" id="kit-{i}" aria-labelledby="area-{i}"{" hidden" if i else ""}>' + "".join(
        f'<button type="button" data-says="{e(t["says"])}" data-where="{e(t["where"])}" aria-pressed="{"false" if n else "true"}">{picture_of(t, 64)}</button>'
        for n, t in enumerate(a["tools"])) + "</div>\n" for i, a in enumerate(areas))
    first = areas[0]["tools"][0]
    return (f'<section id="skills" data-page aria-labelledby="skills-h">\n<h2 id="skills-h">Skills</h2>\n<div class="areas" role="tablist" aria-label="Areas">{tabs}</div>\n{kits}'
            f'<div id="proof" role="status"><h3>{e(first["name"])}</h3><p>{e(first["says"])}</p><p class="where">{e(first["where"])}</p></div>\n</section>\n')


def personal(c, folder):
    def tile(x):
        wide, tall = pixels(folder / x["picture"])
        by = f'<small>Photo: {e(x["photographer"])}</small>' if "photographer" in x else ""
        return (f'<li{" class=\"pic\"" if x.get("wide") else ""}><div class="tile hobby shot{" low" if x.get("low") else ""}" tabindex="0"><div class="face"><img src="{e(x["picture"])}" alt="{e(x["alt"])}" width="{wide}" height="{tall}" loading="lazy">'
                f'<h3>{e(x["title"])}</h3>{by}</div><div class="peek"><p>{e(x["text"])}</p></div></div></li>\n')
    few = " few" if len(c["personal"]) % 3 else ""
    return (f'<section id="hobbies" data-page aria-labelledby="fun-h">\n<h2 id="fun-h">Personal hobbies</h2>\n<ul class="tiles{few}">\n{"".join(map(tile, c["personal"]))}</ul>\n</section>\n')


def contact(c, made=True):
    p, x = c["person"], c["contact"]
    cv = f'<a class="btn cv" href="{e(p["cv"])}" download>Download CV</a>' if "cv" in p else ""
    links = (away(p["github"], "GitHub") if "github" in p else "") + away(p["linkedin"], "LinkedIn")
    about = "".join(f"<p>{e(line)}</p>" for line in x.get("about", [])) + (f'<p class="facts">{"<br>".join(map(e, x["facts"]))}</p>' if x.get("facts") else "")
    words = f'<div class="words">{about}</div>' if about else ""
    club = f'<p class="made">{away(CLUB, "Made with Cloud Club")}</p>' if made else ""
    return (f'<section id="contact" data-page aria-labelledby="contact-h">\n<div><h2 id="contact-h">{e(x["title"])}</h2><p>{e(x["text"])}</p>\n'
            f'<p class="actions">{away(p["linkedin"], "Message me on LinkedIn", "btn main")}{cv}</p><p class="follow">{links}</p>{club}</div>\n{words}\n</section>\n')


def page(c, folder, made=True):
    """The whole of index.html."""
    p, live = c["person"], (SITE / "index.html").read_text(encoding="utf-8")
    symbols = re.search(r"<svg hidden>.*?</svg>\n", live, re.S)[0]                    # the icons and the Cloud Club logo, from the live page
    mark = re.search(r'<svg class="mark".*?</svg>', live, re.S)[0]
    parts = [("home", "Home", home(c))]
    if c.get("projects"):
        parts.append(("projects", "Projects", projects(c, folder)))
    if any(c.get("experience", {}).values()):
        parts.append(("experience", "Experience", experience(c, folder)))
    if c.get("certificates"):
        parts.append(("certificates", "" if any(c.get("experience", {}).values()) else "Certifications", certificates(c)))
    if c.get("skills"):
        parts.append(("skills", "Skills", skills(c)))
    if c.get("personal"):
        parts.append(("hobbies", "Personal", personal(c, folder)))
    parts.append(("contact", "", contact(c, made)))
    nav = "".join(f'<a href="#{at}">{name}</a>' for at, name, _ in parts if name)
    share = f'<meta property="og:image" content="{e(c["address"].rstrip("/"))}/{e(c["share_image"])}">\n<meta name="twitter:card" content="summary_large_image">\n' if "share_image" in c else ""
    return f'''<!DOCTYPE html>
<html lang="en-GB" data-pages="{" ".join(at for at, _, _ in parts)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(c["title"])}</title>
<meta name="description" content="{e(c["description"])}">
<link rel="canonical" href="{e(c["address"])}">
<meta property="og:type" content="website">
<meta property="og:url" content="{e(c["address"])}">
<meta property="og:title" content="{e(p["name"])}, {e(p["role"])}">
<meta property="og:description" content="{e(c["description"])}">
{share}<link rel="preload" href="instrument-sans.woff2" as="font" type="font/woff2" crossorigin>
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<script src="pages.js"></script>
<link rel="stylesheet" href="styles.css">
<link rel="stylesheet" href="pages.css">
<link rel="stylesheet" href="member.css">
</head>
<body>
<!-- The h- icons are from Phosphor (phosphoricons.com), MIT licence -->
{symbols}<a class="skip" href="#main">Skip to content</a>

<header class="bar-top"><div class="wrap">
  <a class="brand" href="#home">{mark}<b>{e(p["name"])}</b><span>{e(p["role"])}</span></a>
  <nav id="nav" aria-label="Main">{nav}<a class="phone" href="#contact">Get in touch</a></nav>
  <button class="icon" id="theme" type="button" aria-label="Switch between light and dark">{use("moon")}{use("sun")}</button>
  <a class="btn small-btn" href="#contact">Get in touch</a>
  <button class="icon" id="menu" type="button" aria-expanded="false" aria-controls="nav">{use("menu")}<span>Menu</span></button>
</div></header>

<main id="main">
<p class="back" id="back" hidden><a href="#home">Back to Home</a></p>
{"".join(html for _, _, html in parts)}</main>
<dialog class="modal zoom" id="zoom" aria-label="Architecture diagram"><form method="dialog"><button aria-label="Close">×</button></form><div class="views" id="views"></div><div class="diagram" tabindex="0"></div></dialog>
{'<script src="skills.js"></script>' if c.get("skills") else ""}
<script src="site.js"></script>
</body>
</html>
'''


def lost(c):
    """404.html, from the live one, with the member's name."""
    live = (SITE / "404.html").read_text(encoding="utf-8")
    return live.replace("Morithi Makgoba", e(c["person"]["name"])).replace("AWS Solutions Architect", e(c["person"]["role"]))


def files_in(content):
    """Every picture and document the content mentions."""
    if isinstance(content, dict):
        return {f for v in content.values() for f in files_in(v)}
    if isinstance(content, list):
        return {f for v in content for f in files_in(v)}
    return {content} if isinstance(content, str) and FILE.fullmatch(content) else set()


def build(source: Path, out: Path):
    folder = source.resolve().parent
    try:
        content = json.loads(source.read_text(encoding="utf-8"))
    except ValueError as error:
        raise ContentError(f"The content file isn't valid JSON: {error}") from None
    check(content, folder)
    if out.exists() and any(out.iterdir()):
        raise ContentError(f"{out} already has files in it. Choose an empty folder, so nothing is overwritten")
    out.mkdir(parents=True, exist_ok=True)
    html = page(content, folder)
    (out / "index.html").write_text(html, encoding="utf-8")
    (out / "404.html").write_text(lost(content), encoding="utf-8")
    shared = [*SHARED, *(["skills.js"] if content.get("skills") else []), *sorted(set(re.findall(r'src="(icons/[a-z0-9]+\.(?:svg|png))"', html)))]
    for base, names in ((SITE, shared), (folder, files_in(content))):
        for name in names:
            if (base / name).is_file():
                (out / name).parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(base / name, out / name)
    shutil.copyfile(HERE / "member.css", out / "member.css")
    if "photo" not in content["person"]:
        (out / "initials.svg").write_text(initials(content["person"]["name"]), encoding="utf-8")
    for p in content.get("projects", []):
        if p.get("flow"):
            (out / f"diagram-{p['id']}.svg").write_text(flow_picture(p["flow"], p.get("visitors", True)), encoding="utf-8")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit("Use: python3 template/build.py <content.json> <empty folder>")
    try:
        build(Path(sys.argv[1]), Path(sys.argv[2]))
    except ContentError as mistakes:
        sys.exit(f"Please fix these first:\n{mistakes}")
    print(f"Done. To look at it: python3 -m http.server -d {sys.argv[2]} 8001")
