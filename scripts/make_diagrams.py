"""Draw the project diagrams in site/: soft panels, thin arrows and rounded icons, so they don't look like StreamDojo's.

Needs the AWS icon pack (aws.amazon.com/architecture/icons), Google Chrome and cwebp:
    python3 scripts/make_diagrams.py ~/Downloads/Icon-package_...
"""
import pathlib, re, subprocess, sys, tempfile
from html import escape

ICONS = next(pathlib.Path(sys.argv[1]).expanduser().glob("Architecture-Service-Icons*"))
SITE = pathlib.Path(__file__).resolve().parent.parent / "site"
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
W, H, INK, SOFT, LINE, PANEL, TEAL = 1600, 760, "#1d1d1f", "#6e6e73", "#86868b", "#f3f3f5", "outer"
NAMES = dict(api="Amazon-API-Gateway", sqs="Amazon-Simple-Queue-Service", fn="AWS-Lambda", bus="Amazon-EventBridge", sns="Amazon-Simple-Notification-Service",
             watch="Amazon-CloudWatch", xray="AWS-X-Ray", users="Amazon-Cognito", table="Amazon-DynamoDB", pipe="AWS-CodePipeline", build="AWS-CodeBuild",
             deploy="AWS-CodeDeploy", ecr="Amazon-Elastic-Container-Registry", fargate="AWS-Fargate", alb="Elastic-Load-Balancing", rds="Amazon-RDS",
             cdn="Amazon-CloudFront", ec2="Amazon-EC2", efs="Amazon-EFS", redis="Amazon-ElastiCache", backup="AWS-Backup", s3="Amazon-Simple-Storage-Service",
             waf="AWS-WAF", cert="AWS-Certificate-Manager", scale="AWS-Auto-Scaling", dns="Amazon-Route-53")


def text(x, y, words, size=18, colour=INK, anchor="middle", weight=400):
    return "".join(f'<text x="{x}" y="{y + i * size * 1.25}" font-size="{size}" fill="{colour}" text-anchor="{anchor}" font-weight="{weight if i == 0 else 400}">{escape(w)}</text>'
                   for i, w in enumerate(words.split("|")))


def icon(kind, x, y, label, side=False, size=64):
    found = sorted(ICONS.glob(f"*/64/Arch_{NAMES[kind]}_64.svg"))
    if not found:
        sys.exit(f"No icon for {kind}")
    body = re.sub(r"<title>.*?</title>|<\?xml.*?\?>|\sid=\"[^\"]*\"", "", found[0].read_text(), flags=re.S)
    inner = re.search(r"<svg[^>]*>(.*)</svg>", body, re.S)[1]
    box = re.search(r'viewBox="([^"]+)"', body)[1]
    pic = f'<clipPath id="r{x}-{y}"><rect x="{x - size / 2}" y="{y - size / 2}" width="{size}" height="{size}" rx="{size * .23}"/></clipPath><g clip-path="url(#r{x}-{y})"><svg x="{x - size / 2}" y="{y - size / 2}" width="{size}" height="{size}" viewBox="{box}">{inner}</svg></g>'
    return pic + (text(x + size / 2 + 14, y - 3, label, 17, anchor="start", weight=600) if side else text(x, y + size / 2 + 24, label, 18, weight=600))


def person(x, y, label):
    head = lambda a, b, r: f'<circle cx="{a}" cy="{b}" r="{r}"/><path d="M{a - r * 1.9} {b + r * 3.5}a{r * 1.9} {r * 2.1} 0 0 1 {r * 3.8} 0z"/>'
    return f'<g fill="#fff" stroke="{INK}" stroke-width="2.6" stroke-linejoin="round">{head(x - 19, y - 14, 9)}{head(x + 19, y - 14, 9)}{head(x, y - 8, 11)}</g>' + text(x, y + 58, label, 18, weight=600)


def group(x, y, w, h, title, outer=None):
    """A soft grey panel, or a white one when it sits inside another."""
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="22" fill="{PANEL if outer else "#fff"}"/>' + text(x + 22, y + 34, title, 17, SOFT, "start", 600)


def cloud():
    return f'<rect x="181" y="21" width="1398" height="718" rx="34" fill="none" stroke="#d2d2d7" stroke-width="2"/>' + text(214, 52, "AWS", 17, SOFT, "start", 600)


def line(points, label="", at=None, n=None, dash=False):
    """An arrow through the points. The label sits at `at`, its left end, with its step number before it."""
    out = f'<polyline points="{" ".join(f"{a},{b}" for a, b in points)}" fill="none" stroke="{LINE}" stroke-width="2" stroke-linejoin="round" {"stroke-dasharray=" + chr(34) + "2 7" + chr(34) + " stroke-linecap=" + chr(34) + "round" + chr(34) if dash else ""} marker-end="url(#tip)"/>'
    if at:
        x, y = at
        if any(y == b for _, b in points):       # on the line itself, so leave a gap for the words
            out += f'<rect x="{x - 8}" y="{y - 14}" width="{len(label) * 8.3 + (34 if n else 0) + 14}" height="28" fill="{PANEL}"/>'
        if n:
            out += f'<circle cx="{x + 12}" cy="{y}" r="12" fill="{INK}"/>' + text(x + 12, y + 5, str(n), 14, "#fff", weight=700)
            x += 32
        out += text(x, y + 6, label, 17, anchor="start")
    return out


orders = [cloud(), group(205, 70, 1350, 645, "London region", TEAL),
    person(90, 230, "Customer"),
    line([(130, 230), (293, 230)], "Order", (168, 206), 1), line([(362, 230), (523, 230)], "Queue", (402, 206), 2), line([(592, 230), (763, 230)], "Process", (632, 206), 3),
    line([(832, 230), (1003, 230)], "Announce", (866, 206), 4), line([(1072, 230), (1253, 230)], "Fulfil", (1122, 206), 5), line([(1322, 230), (1433, 230)]),
    line([(330, 288), (330, 415)], "Signed in?", (340, 366), dash=True), line([(560, 318), (560, 415)], "3 failed tries", (570, 366), dash=True),
    line([(800, 318), (800, 415)], "Save", (810, 366)), line([(1465, 318), (1465, 415)], "Save", (1475, 366)),
    line([(1130, 230), (1130, 450), (1253, 450)]), line([(1130, 450), (1130, 610), (1253, 610)]),
    icon("api", 330, 230, "API Gateway"), icon("sqs", 560, 230, "Order queue|SQS"), icon("fn", 800, 230, "Save the order|Lambda"), icon("bus", 1040, 230, "EventBridge"),
    icon("sqs", 1290, 230, "Fulfilment|SQS queue"), icon("fn", 1465, 230, "Fulfil it|Lambda"), icon("users", 330, 450, "Cognito"), icon("sqs", 560, 450, "Set aside|Dead-letter queue"),
    icon("table", 800, 450, "Orders and progress|DynamoDB"), icon("table", 1465, 450, "Fulfilments|DynamoDB"), icon("sns", 1290, 450, "Email|SNS"), icon("watch", 1290, 610, "Event log|CloudWatch"),
    group(240, 575, 790, 115, "Watching all of it"), icon("watch", 300, 645, "10 alarms|and a dashboard", True, 50), icon("xray", 560, 645, "X-Ray|follows each order", True, 50), icon("sns", 810, 645, "SNS|emails me", True, 50)]

releases = [cloud(), group(205, 75, 1350, 245, "Release pipeline", TEAL), group(205, 345, 1350, 370, "Network across two zones (VPC)", TEAL), group(620, 390, 320, 300, "ECS service"),
    person(90, 185, "Me|through GitHub"), person(90, 530, "Customers"),
    line([(130, 185), (293, 185)], "Push", (178, 161), 1), line([(362, 185), (503, 185)], "Build", (393, 161), 2), line([(572, 185), (743, 185)], "Deploy", (612, 161), 4),
    line([(540, 149), (540, 112), (1200, 112), (1200, 149)], "Store the image", (900, 112), 3), line([(780, 262), (780, 386)], "Test, then switch", (790, 332), 5),
    line([(1200, 272), (1200, 425), (944, 425)], "Fetch the image", (1010, 425), dash=True),
    line([(130, 530), (363, 530)], "Visit", (232, 506)), line([(432, 530), (520, 530), (520, 460), (743, 460)], "Live", (540, 436)), line([(520, 530), (520, 600), (743, 600)], "Test", (540, 624), dash=True),
    line([(944, 545), (1163, 545)], "Read products", (985, 521)),
    icon("pipe", 330, 185, "CodePipeline"), icon("build", 540, 185, "CodeBuild"), icon("deploy", 780, 185, "CodeDeploy"), icon("ecr", 1200, 185, "Image store|ECR"),
    icon("alb", 400, 530, "Load balancer"), icon("fargate", 780, 460, "Blue: live now"), icon("fargate", 780, 600, "Green: new version"), icon("rds", 1200, 545, "Products|RDS MySQL"),
    icon("scale", 1390, 470, "Auto scaling|2 to 4 copies", True, 50), icon("watch", 1390, 610, "CloudWatch|dashboard", True, 50)]

api = [cloud(), group(205, 70, 930, 645, "London region", TEAL), group(1190, 70, 365, 645, "Ireland region", TEAL),
    person(90, 330, "Customer"),
    line([(90, 400), (90, 570), (363, 570)], "Sign in", (205, 546), 1), line([(130, 330), (363, 330)], "Request", (215, 306), 2), line([(400, 418), (400, 534)], "Signed in?", (410, 474), dash=True),
    line([(400, 294), (400, 180), (643, 180)], "New order", (450, 156), 3), line([(712, 180), (960, 180), (960, 294)], "Save", (800, 156)),
    line([(432, 330), (923, 330)], "Look up an order, no Lambda needed", (510, 330), 4), line([(992, 330), (1333, 330)], "Copied", (1100, 306), 5, True),
    icon("api", 400, 330, "API Gateway"), icon("users", 400, 570, "Cognito"), icon("fn", 680, 180, "Save the order|Lambda"), icon("table", 960, 330, "Orders|DynamoDB"),
    icon("table", 1370, 330, "The same orders|DynamoDB"), icon("watch", 900, 570, "CloudWatch|dashboard", True, 56)]

wordpress = [cloud(), group(470, 70, 1085, 645, "Network in London (VPC)", TEAL), group(730, 115, 230, 460, "Web servers"), group(1070, 115, 450, 460, "Data, never on the servers"),
    person(90, 345, "Visitors"),
    line([(130, 345), (293, 345)], "Visit", (168, 321), 1), line([(362, 345), (553, 345)], "Only way in", (376, 321), 2), line([(622, 345), (680, 345), (680, 225), (808, 225)]), line([(680, 345), (680, 440), (808, 440)]),
    line([(964, 345), (1066, 345)], "", None), line([(1202, 225), (1393, 225)], "Copy", (1255, 201), 3, True),
    icon("cdn", 330, 345, "CloudFront"), icon("alb", 590, 345, "Load balancer"), icon("ec2", 845, 225, "WordPress|Zone A"), icon("ec2", 845, 440, "WordPress|Zone B"),
    icon("rds", 1165, 225, "Main database|Zone A"), icon("rds", 1430, 225, "Its copy|Zone B"), icon("efs", 1165, 440, "Shared uploads|EFS"), icon("redis", 1430, 440, "Cache|Redis"),
    icon("scale", 555, 645, "Auto Scaling|replaces failed servers", True, 56), icon("backup", 885, 645, "AWS Backup|daily, kept 30 days", True, 56), icon("watch", 1200, 645, "CloudWatch|dashboard", True, 56)]

shop = [cloud(), group(205, 70, 430, 645, "Close to customers", TEAL), group(675, 70, 440, 645, "Main region", TEAL), group(1190, 70, 365, 645, "Second region", TEAL),
    person(90, 365, "Customers"),
    line([(90, 440), (90, 530), (383, 530)], "Find the shop", (222, 506), dash=True),  # Route 53 was set up by hand, so it isn't in the templates
    line([(130, 365), (383, 365)], "Visit", (235, 341), 1), line([(452, 365), (560, 365), (560, 230), (853, 230)], "Pages", (690, 206), 2), line([(560, 365), (560, 480), (853, 480)], "Images", (690, 456), 2),
    line([(922, 230), (1333, 230)], "Copy", (1030, 206), 3, True), line([(922, 480), (1333, 480)], "Copy", (1030, 456), 3, True),
    icon("cdn", 420, 365, "CloudFront"), icon("dns", 420, 530, "Route 53"), icon("cert", 330, 165, "Certificate|HTTPS"), icon("waf", 510, 165, "Firewall|optional"), icon("s3", 890, 230, "Website|private S3"), icon("s3", 890, 480, "Product images|private S3"),
    icon("s3", 1370, 230, "Website copy|S3"), icon("s3", 1370, 480, "Images copy|S3"), text(890, 610, "Moved to cheaper storage|after 60 and 180 days", 17, SOFT), icon("watch", 300, 640, "CloudWatch|dashboard", True, 56)]

for name, parts in dict(orders=orders, releases=releases, api=api, wordpress=wordpress, shop=shop).items():
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" font-family="Instrument Sans, Helvetica, Arial, sans-serif"><defs><marker id="tip" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0 10 5 0 10z" fill="{LINE}"/></marker></defs>{"".join(parts)}</svg>'
    with tempfile.TemporaryDirectory() as work:
        page, shot = pathlib.Path(work, "d.html"), pathlib.Path(work, "d.png")
        page.write_text(f"<!DOCTYPE html><meta charset=utf-8><style>@font-face{{font-family:Instrument Sans;src:url({(SITE / "instrument-sans.woff2").as_uri()});font-weight:400 700}}body{{margin:0;background:#fff}}svg{{display:block}}</style>{svg}")
        subprocess.run([CHROME, "--headless", "--disable-gpu", f"--user-data-dir={work}/chrome", "--force-device-scale-factor=1.5", f"--window-size={W},{H}", f"--screenshot={shot}", page.as_uri()], check=True, capture_output=True, timeout=60)
        subprocess.run(["cwebp", "-quiet", "-q", "88", str(shot), "-o", str(SITE / f"diagram-{name}.webp")], check=True)
    print(name)
