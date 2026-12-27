"""Draw project diagrams in the same style as StreamDojo's: AWS frame, dashed groups, numbered steps.

Solid arrows are direct requests, dashed ones happen in the background, and dotted ones are lookups.
Needs the AWS icon pack (aws.amazon.com/architecture/icons), Google Chrome and cwebp:
    python3 scripts/draw_diagrams.py ~/Downloads/Icon-package_...
"""
import pathlib, re, subprocess, sys, tempfile
from html import escape

SITE = pathlib.Path(__file__).resolve().parent.parent / "site"
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
W, H, INK, GREY, BLUE, TEAL = 1600, 776, "#232f3e", "#545b64", "#1f6fb5", "#00a4a6"
DASH, DOT = "9 6", "2 5"
NAMES = dict(api="Amazon-API-Gateway", sqs="Amazon-Simple-Queue-Service", fn="AWS-Lambda", bus="Amazon-EventBridge", sns="Amazon-Simple-Notification-Service",
             watch="Amazon-CloudWatch", xray="AWS-X-Ray", users="Amazon-Cognito", table="Amazon-DynamoDB", pipe="AWS-CodePipeline", build="AWS-CodeBuild",
             deploy="AWS-CodeDeploy", ecr="Amazon-Elastic-Container-Registry", fargate="AWS-Fargate", alb="Elastic-Load-Balancing", rds="Amazon-RDS",
             cdn="Amazon-CloudFront", ec2="Amazon-EC2", efs="Amazon-EFS", redis="Amazon-ElastiCache", backup="AWS-Backup", s3="Amazon-Simple-Storage-Service",
             waf="AWS-WAF", cert="AWS-Certificate-Manager", scale="AWS-Auto-Scaling", dns="Amazon-Route-53", secret="AWS-Secrets-Manager")


def text(x, y, words, size=17, colour=INK, anchor="middle", weight=400, halo=True):
    """Lines of text, split at |. The white halo leaves a gap where a line passes behind."""
    gap = ' stroke="#fff" stroke-width="10" stroke-linejoin="round" paint-order="stroke"' if halo else ""
    return "".join(f'<text x="{x}" y="{y + i * size * 1.24}" font-size="{size}" fill="{colour}" text-anchor="{anchor}" font-weight="{weight}"{gap}>{escape(w)}</text>'
                   for i, w in enumerate(words.split("|")))


def icon(kind, x, y, label, where="below", size=64):
    pack = pathlib.Path(sys.argv[1]).expanduser()
    found = sorted(pack.glob(f"Architecture-Service-Icons*/*/64/Arch_{NAMES[kind]}_64.svg"))
    if not found:
        sys.exit(f"No icon for {kind}")
    body = re.sub(r"<title>.*?</title>|<\?xml.*?\?>|\sid=\"[^\"]*\"", "", found[0].read_text(), flags=re.S)
    inner, box = re.search(r"<svg[^>]*>(.*)</svg>", body, re.S)[1], re.search(r'viewBox="([^"]+)"', body)[1]
    lines = label.count("|")
    place = dict(below=(x, y + size / 2 + 22), above=(x, y - size / 2 - 10 - lines * 21), side=(x + size / 2 + 14, y + 6 - lines * 10.5))[where]
    return (f'<svg x="{x - size / 2}" y="{y - size / 2}" width="{size}" height="{size}" viewBox="{box}">{inner}</svg>'
            + text(*place, label, anchor="start" if where == "side" else "middle"))


def group(x, y, w, h, title):
    return (f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="5" fill="none" stroke="#9aa0a6" stroke-width="1.5" stroke-dasharray="7 5"/>'
            + text(x + 16, y + 27, title, 16, GREY, "start", 700))


def arrow(points, dash=""):
    return f'<polyline points="{" ".join(f"{a},{b}" for a, b in points)}" fill="none" stroke="{INK}" stroke-width="2" stroke-dasharray="{dash}" marker-end="url(#tip)"/>'


def label(x, y, words, step=None):
    out = ""
    if step:
        out = f'<rect x="{x - 5}" y="{y - 14}" width="40" height="28" fill="#fff"/><rect x="{x}" y="{y - 13}" width="26" height="26" rx="4" fill="{BLUE}"/>' + text(x + 13, y + 6, str(step), 16, "#fff", weight=700, halo=False)
        x += 34
    return out + text(x, y + 6, words, anchor="start")


def person(x, y, words, alone=False):
    head = lambda a, b, r: f'<circle cx="{a}" cy="{b}" r="{r}"/><path d="M{a - r * 1.9} {b + r * 3.5}a{r * 1.9} {r * 2.1} 0 0 1 {r * 3.8} 0z"/>'
    others = "" if alone else head(x - 19, y - 14, 9) + head(x + 19, y - 14, 9)
    return (f'<g fill="#fff" stroke="{INK}" stroke-width="2.8" stroke-linejoin="round">{others}{head(x, y - 8, 11)}</g>'
            + text(x, y + 56, words))


def cloud():
    return (f'<rect x="230" y="10" width="1360" height="756" fill="none" stroke="{INK}" stroke-width="2"/><rect x="230" y="10" width="34" height="30" fill="{INK}"/>'
            + text(247, 30, "aws", 14, "#fff", weight=700, halo=False) + text(276, 32, "AWS Cloud", 18, INK, "start", 700))


def region(x, w, title):
    return (f'<rect x="{x}" y="50" width="{w}" height="700" fill="none" stroke="{TEAL}" stroke-width="2" stroke-dasharray="4 4"/><rect x="{x}" y="50" width="30" height="30" fill="{TEAL}"/>'
            f'<path d="M{x + 9} 74V57h13l-4 4.500 4 4.500h-13" fill="none" stroke="#fff" stroke-width="2"/>' + text(x + 42, 72, title, 18, "#0073bb", "start", 700))


def orders():
    return [cloud(), region(248, 1326, "Region: eu-west-2 (London)"), group(14, 300, 122, 160, "Users"), person(75, 378, "Customer"),
        group(266, 96, 170, 158, "Identity"), group(460, 96, 612, 158, "Monitoring · covers every step"), group(1096, 96, 460, 158, "Notifications"),
        group(266, 300, 370, 432, "Intake"), group(660, 300, 192, 432, "Save the order"), group(876, 300, 196, 432, "Events"), group(1096, 300, 460, 432, "Fulfilment"),
        arrow([(136, 398), (314, 398)]), label(140, 372, "Order", 1), arrow([(382, 398), (511, 398)]), label(396, 372, "Queue", 2),
        arrow([(579, 398), (720, 398)], DASH), label(590, 372, "Process", 3), arrow([(788, 398), (938, 398)], DASH), label(799, 372, "Announce", 4),
        arrow([(1006, 398), (1161, 398)], DASH), label(1040, 372, "Fulfil", 5), arrow([(1229, 398), (1405, 398)], DASH), label(1262, 372, "Process", 6),
        arrow([(348, 366), (348, 230)], DOT), label(358, 277, "Check sign-in"), arrow([(972, 366), (972, 277), (1195, 277), (1195, 222)], DASH), label(1040, 277, "Email me"),
        arrow([(545, 486), (545, 566)], DASH), label(557, 524, "3 failures"), arrow([(756, 462), (756, 566)]), label(768, 514, "Save"),
        arrow([(972, 462), (972, 566)], DASH), label(984, 514, "Log"), arrow([(1195, 486), (1195, 566)], DASH), label(1207, 524, "3 failures"),
        arrow([(1439, 462), (1439, 566)]), label(1451, 514, "Save"), arrow([(348, 462), (348, 700), (684, 700), (684, 600), (720, 600)]), label(400, 700, "Look up an order"),
        icon("users", 348, 194, "Cognito", "above"), icon("api", 348, 398, "API Gateway"), icon("sqs", 545, 398, "SQS|order queue"), icon("sqs", 545, 600, "SQS|dead-letter"),
        icon("fn", 756, 398, "Lambda"), icon("table", 756, 600, "DynamoDB|orders"), icon("bus", 972, 398, "EventBridge"), icon("watch", 972, 600, "CloudWatch|event log"),
        icon("sqs", 1195, 398, "SQS|fulfilment queue"), icon("sqs", 1195, 600, "SQS|dead-letter"), icon("fn", 1439, 398, "Lambda"), icon("table", 1439, 600, "DynamoDB|fulfilments"),
        icon("sns", 1195, 190, "SNS|new order email", "side"), icon("watch", 512, 186, "CloudWatch|10 alarms", "side", 52), icon("xray", 716, 186, "X-Ray|tracing", "side", 52),
        icon("sns", 888, 186, "SNS|alarm emails", "side", 52)]


def draw(name, parts, folder=SITE):
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" font-family="Helvetica, Arial, sans-serif"><defs><marker id="tip" viewBox="0 0 10 10" '
           f'refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 10 5 0 10z" fill="{INK}"/></marker></defs>{"".join(parts)}</svg>')
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as work:
        page, shot = pathlib.Path(work, "d.html"), pathlib.Path(work, "d.png")
        page.write_text(f"<!DOCTYPE html><meta charset=utf-8><style>body{{margin:0;background:#fff}}svg{{display:block}}</style>{svg}")
        subprocess.run([CHROME, "--headless", "--disable-gpu", f"--user-data-dir={work}/chrome", "--force-device-scale-factor=1.5", f"--window-size={W},{H}", f"--screenshot={shot}", page.as_uri()],
                       check=True, capture_output=True, stdin=subprocess.DEVNULL, timeout=60)
        subprocess.run(["cwebp", "-quiet", "-q", "90", str(shot), "-o", str(pathlib.Path(folder, f"diagram-{name}.webp"))], check=True)
    print(name)


if __name__ == "__main__":
    draw("orders", orders())
