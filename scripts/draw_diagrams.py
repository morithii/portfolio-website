"""Draw the project diagrams, except StreamDojo's, to match it: AWS frame, dashed groups, numbered steps.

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


def releases():
    return [cloud(), region(248, 1326, "Region: eu-west-2 (London)"),
        group(14, 110, 122, 160, "Release"), person(75, 188, "Me, on GitHub", True), group(14, 440, 122, 160, "Users"), person(75, 518, "Customers"),
        group(266, 96, 1290, 200, "Release pipeline"), group(266, 318, 1010, 414, "Network (VPC) · two zones"), group(560, 356, 340, 356, "ECS service"), group(1300, 318, 256, 414, "Support"),
        arrow([(136, 205), (314, 205)]), label(142, 179, "Push", 1), arrow([(382, 205), (556, 205)]), label(430, 179, "Build", 2), arrow([(624, 205), (816, 205)]), label(680, 179, "Deploy", 4),
        arrow([(590, 173), (590, 138), (1200, 138), (1200, 171)]), label(840, 138, "Store the image", 3),
        arrow([(850, 268), (850, 354)]), label(864, 337, "Test, then switch", 5),
        arrow([(900, 410), (1200, 410), (1200, 268)], DOT), label(985, 410, "Fetch the image"),
        arrow([(136, 520), (336, 520)]), label(146, 494, "Visit"),
        arrow([(404, 520), (480, 520), (480, 440), (666, 440)]), label(500, 414, "Live"), arrow([(480, 520), (480, 600), (666, 600)], DASH), label(500, 574, "Test"),
        arrow([(900, 520), (1086, 520)]), label(935, 494, "Read products"),
        icon("pipe", 348, 205, "CodePipeline"), icon("build", 590, 205, "CodeBuild"), icon("deploy", 850, 205, "CodeDeploy"), icon("ecr", 1200, 205, "ECR image store"),
        icon("alb", 370, 520, "Load balancer"), icon("fargate", 700, 440, "Fargate|blue: live now"), icon("fargate", 700, 600, "Fargate|green: new version"), icon("rds", 1120, 520, "RDS MySQL|products"),
        icon("scale", 1344, 400, "Auto Scaling|2 to 4 copies", "side", 52), icon("secret", 1344, 525, "Secrets Manager|database login", "side", 52), icon("watch", 1344, 650, "CloudWatch|dashboard, logs", "side", 52)]


def api():
    return [cloud(), region(248, 892, "Region: eu-west-2 (London)"), region(1200, 374, "Region: eu-west-1 (Ireland)"),
        group(14, 300, 122, 160, "Users"), person(75, 378, "Customer"),
        group(266, 96, 220, 170, "Identity"), group(560, 96, 560, 170, "Monitoring"), group(266, 324, 220, 408, "API"), group(560, 324, 220, 180, "New orders"), group(880, 324, 240, 408, "Orders"), group(1270, 324, 240, 408, "Recovery copy"),
        arrow([(75, 300), (75, 200), (342, 200)]), label(110, 174, "Sign in", 1), arrow([(136, 410), (340, 410)]), label(140, 384, "Order", 2),
        arrow([(376, 378), (376, 236)], DOT), label(388, 296, "Check sign-in"),
        arrow([(408, 410), (634, 410)]), label(500, 384, "Create", 3), arrow([(702, 410), (964, 410)]), label(800, 384, "Save", 4),
        arrow([(376, 474), (376, 660), (1000, 660), (1000, 500)]), label(560, 660, "Look up an order, no Lambda needed"),
        arrow([(1034, 410), (1354, 410)], DASH), label(1144, 384, "Copy", 5),
        icon("users", 376, 200, "Cognito", "above"), icon("api", 376, 410, "API Gateway"), icon("fn", 670, 410, "Lambda"), icon("table", 1000, 410, "DynamoDB|orders"), icon("table", 1390, 410, "DynamoDB|the same orders"),
        icon("watch", 620, 196, "CloudWatch|dashboard", "side", 52), icon("xray", 880, 196, "X-Ray|traces Lambda", "side", 52)]


def wordpress():
    return [cloud(), region(424, 1150, "Region: eu-west-2 (London)"),
        group(14, 242, 122, 176, "Users"), person(75, 320, "Visitors"), group(248, 242, 156, 176, "Edge"),
        group(442, 96, 1114, 490, "Network (VPC) · two zones"), group(504, 136, 160, 430, "Tier 1 · Web"), group(724, 136, 190, 430, "Tier 2 · App"), group(1056, 136, 480, 430, "Tier 3 · Data"), group(442, 606, 1114, 126, "Looking after it"),
        arrow([(136, 340), (291, 340)]), label(142, 314, "Visit", 1), arrow([(359, 340), (550, 340)]), label(366, 314, "Only way in", 2),
        arrow([(618, 340), (694, 340), (694, 235), (783, 235)]), arrow([(694, 340), (694, 440), (783, 440)]),
        arrow([(914, 340), (1054, 340)]), label(924, 314, "Read, save", 3), arrow([(1179, 235), (1381, 235)], DASH), label(1235, 209, "Copy", 4),
        icon("cdn", 325, 340, "CloudFront"), icon("alb", 584, 340, "Load balancer|shares the visits"), icon("ec2", 819, 235, "EC2 WordPress|zone A"), icon("ec2", 819, 440, "EC2 WordPress|zone B"),
        icon("rds", 1145, 235, "RDS MySQL, zone A|takes changes"), icon("rds", 1415, 235, "RDS copy, zone B|answers reads"), icon("efs", 1145, 440, "EFS|shared uploads"), icon("redis", 1415, 440, "ElastiCache|Redis cache"),
        icon("scale", 650, 676, "Auto Scaling|2 to 3 servers", "side", 52), icon("backup", 950, 676, "AWS Backup|daily, kept 30 days", "side", 52), icon("watch", 1270, 676, "CloudWatch|dashboard", "side", 52)]


def service(kind, x, y, name, note=""):
    """A large icon with the service's full name, and what it does in grey underneath."""
    return icon(kind, x, y, name, size=84) + text(x, y + 88 + name.count("|") * 21, note, 16, GREY)


def shop():
    """The main path runs left to right through the middle. The images and copies are extras around it."""
    return [cloud(), region(808, 330, "Region: eu-west-2 (London)"), region(1244, 330, "Region: eu-west-1 (Ireland)"),
        person(75, 380, "Customers"),
        arrow([(125, 388), (296, 388)]), label(128, 362, "Look up", 1),
        arrow([(382, 388), (566, 388)]), label(394, 362, "Open the shop", 2),
        arrow([(610, 240), (610, 344)]), label(626, 292, "HTTPS certificate", 3),
        arrow([(610, 550), (610, 494)]), label(626, 522, "Firewall", 4),
        arrow([(654, 388), (926, 388)]), label(826, 362, "Pages", 5),
        arrow([(760, 388), (760, 610), (926, 610)]), label(826, 584, "Images", 5),
        arrow([(1014, 388), (1364, 388)], DASH), label(1150, 362, "Copy", 6), arrow([(1014, 610), (1364, 610)], DASH), label(1150, 584, "Copy", 6),
        service("dns", 340, 388, "Amazon Route 53", "DNS"),  # set up by hand, so it isn't in the templates
        service("cdn", 610, 388, "Amazon CloudFront", "CDN"),
        service("cert", 610, 132, "AWS Certificate Manager"), service("waf", 610, 594, "AWS WAF", "optional"),
        service("s3", 970, 388, "Amazon S3", "website, private"), service("s3", 970, 610, "Amazon S3", "product images, private"), text(970, 720, "cheaper storage after 60 and 180 days", 16, GREY),
        service("s3", 1408, 388, "Amazon S3", "website copy"), service("s3", 1408, 610, "Amazon S3", "images copy"),
        icon("watch", 900, 170, "CloudWatch|dashboard", "side", 60)]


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
    for drawing in (orders, releases, api, wordpress, shop):
        draw(drawing.__name__, drawing())
