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
    """The course layout: users, firewall, API Gateway, Lambda, DynamoDB. The direct lookup and the copy in Ireland are extras.

    AWS WAF is part of the design but not in the project's template. "What I chose" on the site says so.
    """
    return [cloud(), region(248, 892, "Region: eu-west-2 (London)"), region(1200, 374, "Region: eu-west-1 (Ireland)"),
        person(75, 380, "Customers"),
        arrow([(75, 326), (75, 160), (496, 160)]), label(100, 134, "Sign in", 1),
        arrow([(125, 388), (296, 388)]), label(136, 362, "Order", 2),
        arrow([(384, 388), (496, 388)]), label(412, 362, "Filter"),
        arrow([(540, 344), (540, 262)], DOT), label(554, 304, "Check sign-in"),
        arrow([(584, 388), (736, 388)]), label(606, 362, "Create", 3),
        arrow([(824, 388), (976, 388)]), label(850, 362, "Save", 4),
        arrow([(1064, 388), (1343, 388)], DASH), label(1156, 362, "Copy", 5),
        arrow([(540, 492), (540, 620), (1020, 620), (1020, 492)]), text(780, 652, "Look up an order", weight=700), text(780, 675, "straight from the table, no Lambda needed", 16, GREY),
        service("users", 540, 160, "Amazon Cognito", "sign-in"), service("waf", 340, 388, "AWS WAF", "firewall"), service("api", 540, 388, "Amazon API Gateway", "REST API"),
        service("fn", 780, 388, "AWS Lambda", "saves new orders"), service("table", 1020, 388, "Amazon DynamoDB", "orders"),
        service("table", 1387, 388, "Amazon DynamoDB", "live copy of the orders"),
        icon("watch", 745, 160, "CloudWatch|dashboard", "side", 60), icon("xray", 945, 160, "AWS X-Ray|traces Lambda", "side", 60)]


def pack_icon(name, x, y, size):
    """A group or resource icon, which the pack keeps apart from the service icons."""
    found = sorted(f for f in pathlib.Path(sys.argv[1]).expanduser().glob(f"[AR]*/**/{name}.svg"))
    if not found:
        sys.exit(f"No icon called {name}")
    body = re.sub(r"<title>.*?</title>|<\?xml.*?\?>|\sid=\"[^\"]*\"", "", found[0].read_text(), flags=re.S)
    inner, box = re.search(r"<svg[^>]*>(.*)</svg>", body, re.S)[1], re.search(r'viewBox="([^"]+)"', body)[1]
    return f'<svg x="{x}" y="{y}" width="{size}" height="{size}" viewBox="{box}">{inner}</svg>'


def frame(x, y, w, h, title, colour, tab, dash="", ink=None):
    return (f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="none" stroke="{colour}" stroke-width="2" stroke-dasharray="{dash}"/>'
            + pack_icon(tab, x, y, 30) + text(x + 40, y + 21, title, 16, ink or colour, "start", 700))


def line(points):
    return arrow(points).replace(' marker-end="url(#tip)"', "")


def wordpress():
    """The course layout: three tiers across two zones.

    This is the planned design. The project's templates still need: private subnets for the servers and EFS, a NAT gateway,
    a standby database, and tighter database and SSH rules.
    """
    zone = lambda y, name: (f'<rect x="404" y="{y}" width="1158" height="280" fill="none" stroke="{TEAL}" stroke-width="2" stroke-dasharray="7 5"/>'
                            + text(420, y + 25, name, 16, "#007a7c", "start", 700))
    guard = lambda x, y: (f'<rect x="{x}" y="{y}" width="80" height="48" fill="#fff" stroke="{GREY}" stroke-width="1.5" stroke-dasharray="5 4"/>'
                          + text(x + 40, y + 21, "Security|group", 15, GREY, halo=False))
    parts = [cloud(), frame(390, 50, 1186, 626, "VPC · London (eu-west-2)", "#8c4fff", "Virtual-private-cloud-VPC_32"), zone(92, "Availability Zone A"), zone(384, "Availability Zone B"),
        person(75, 374, "Visitors"), arrow([(125, 382), (270, 382)]), label(136, 356, "Visit", 1), icon("cdn", 304, 382, "CloudFront|the only way in"),
        line([(338, 382), (372, 382)]), arrow([(372, 382), (372, 232), (418, 232)]), arrow([(372, 382), (372, 524), (418, 524)])]
    for top in (128, 420):
        mid = top + 104
        parts += [frame(420, top, 230, 232, "Public subnet", "#7aa116", "Public-subnet_32"), frame(815, top, 180, 232, "Private subnet", TEAL, "Private-subnet_32"), frame(1110, top, 438, 232, "Private subnet", TEAL, "Private-subnet_32"),
            arrow([(650, mid), (813, mid)]), arrow([(995, mid), (1108, mid)]), icon("ec2", 905, mid, "Amazon EC2|WordPress"),
            text(535, top + 216, "Tier 1 · Web", 15, GREY, weight=700), text(905, top + 216, "Tier 2 · App", 15, GREY, weight=700), text(1329, top + 216, "Tier 3 · Data", 15, GREY, weight=700)]
    return parts + [line([(740, 232), (740, 524)]), line([(1052, 232), (1052, 524)]), label(660, 210, "Share", 2), label(1020, 210, "Save", 3),
        guard(656, 140), guard(656, 546), guard(1020, 140), guard(1020, 546),
        icon("alb", 482, 232, "Load|balancer"), icon("alb", 535, 524, "Load balancer"), pack_icon("Res_Amazon-VPC_NAT-Gateway_48", 564, 204, 56), text(592, 286, "NAT|gateway"),
        icon("rds", 1190, 232, "Amazon RDS|main database"), icon("efs", 1335, 232, "Amazon EFS|shared uploads"), icon("redis", 1475, 232, "ElastiCache|Redis cache"),
        icon("rds", 1190, 524, "Amazon RDS|standby"), icon("efs", 1335, 524, "Amazon EFS|shared uploads"), icon("rds", 1475, 524, "Amazon RDS|read copy"),
        arrow([(1190, 360), (1190, 418)], DASH), label(1204, 389, "Copy", 4),
        frame(797, 58, 216, 610, "Auto Scaling group", "#ed7100", "Auto-Scaling-group_32", "7 5", "#b85600"), text(905, 396, "2 to 3 servers", 16, "#b85600"),
        icon("watch", 700, 716, "CloudWatch dashboard", "side", 46), icon("backup", 1080, 716, "AWS Backup, daily", "side", 46)]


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
        arrow([(760, 388), (760, 556), (926, 556)]), label(826, 530, "Images", 5),
        arrow([(1014, 388), (1364, 388)], DASH), label(1150, 362, "Copy", 6), arrow([(1014, 556), (1364, 556)], DASH), label(1150, 530, "Copy", 6),
        service("dns", 340, 388, "Amazon Route 53", "DNS"),  # set up by hand, so it isn't in the templates
        service("cdn", 610, 388, "Amazon CloudFront", "CDN"),
        service("cert", 610, 132, "AWS Certificate Manager"), service("waf", 610, 594, "AWS WAF"),
        service("s3", 970, 388, "Amazon S3", "website, private"), service("s3", 970, 556, "Amazon S3", "product images, private"), arrow([(970, 656), (970, 686)], DOT), text(970, 708, "Lifecycle rules", weight=700), text(970, 730, "cheaper storage after 60 and 180 days", 16, GREY),
        service("s3", 1408, 388, "Amazon S3", "website copy"), service("s3", 1408, 556, "Amazon S3", "images copy"),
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
