# Portfolio website on AWS

My personal site, [morithi.cloudclub.io](https://morithi.cloudclub.io): plain HTML, CSS and JavaScript, served worldwide from a private S3 bucket and deployed by GitHub Actions without stored AWS keys.

## The problem

A hiring manager may give a portfolio a minute or less. The site has to load quickly anywhere, show how I think about architecture rather than only describe it, and cost very little to run. It also has to be safe to update often, because it changes as my work does.

## Architecture

```mermaid
flowchart LR
  V[Visitor] -->|HTTPS| C[CloudFront]
  D[Route 53] -.->|finds the site| V
  A[ACM certificate] -.-> C
  C -->|Origin Access Control| S[(Private S3 bucket)]
  C -->|signed questions| L[Lambda in London]
  L --> T[(DynamoDB spending limits)]
  L --> B[Claude on Amazon Bedrock]
  C --> M[CloudWatch dashboard]
  G[Push to main] --> P[GitHub Actions: scan, deploy, check]
  P -->|temporary credentials through OIDC| F[CloudFormation]
  P -->|upload| S
```

## Design decisions

| Decision | Why | Trade-off |
| --- | --- | --- |
| Private bucket behind CloudFront | S3 is never public, and every visit uses HTTPS | Slightly more setup than S3 website hosting |
| One stack in us-east-1 | CloudFront only accepts certificates from there, so one region avoids passing values between two stacks | Files are stored in the US, which is fine for public content cached near visitors |
| No WAF | The one API has its own limits: 10 questions a minute and 10 cents a day for each visitor, and $10 a month for everyone | A determined attacker could use up the month's questions, but not run up the bill |
| The assistant's address only accepts requests signed by CloudFront | No API Gateway, and no secret header to store or leak | The page has to send a hash of each question |
| No second-region copy | Git holds everything, and the pipeline can rebuild the site from it | Slower recovery than a standby copy, acceptable for a portfolio |
| No framework or build step | Fewer dependencies to patch, and a small page | Repeated markup is edited by hand |
| Subdomain in its own DNS zone | This account controls only its own address, not the whole domain | One extra hosted zone to pay for |

## Security

- **No stored keys.** GitHub Actions gets temporary credentials, and AWS trusts only this repository's `main` branch, matched by GitHub's permanent repository ID.
- **The pipeline can't widen its own access.** The role that creates resources has no IAM permissions.
- **Checks start on the laptop.** Pre-commit hooks look for secrets, private details, template mistakes and pipeline weaknesses before a commit is made. The pipeline runs them again, because a local hook can be skipped.
- **Nothing deploys unless every check passes,** apart from the package audit, which reports only, and the live scan, which runs after the release:

| Check | Tool | What it looks for | If it finds something |
| --- | --- | --- | --- |
| Secrets | Gitleaks | Keys and passwords in every new commit | Stops the deployment |
| Private details | A small script of mine | Phone numbers and email addresses anywhere except my CV | Stops the deployment |
| SAST | CodeQL | Unsafe JavaScript, Python and workflow code | High or critical stops the deployment |
| Infrastructure | cfn-lint, Checkov | Template mistakes and risky AWS settings | Stops the deployment |
| Pipeline | zizmor | Weaknesses in the GitHub Actions workflow | Stops the deployment |
| SCA | pip-audit, Dependabot | Known vulnerabilities in the tools. The website itself has no packages | Report, and weekly update requests |
| DAST | OWASP ZAP | Problems only visible on the live site, such as missing headers | The run turns red |

- **Browser protections:** a content security policy with no inline code or styles, HSTS, framing protection, isolation from other sites, and no access to the camera, microphone or location. The pipeline checks the main ones on the live site after each release.
- **Accepted alerts are written down.** ZAP alerts that don't apply to a static site are listed in `.zap/rules.tsv`, each with a reason.

## Repository

| Path | What it holds |
| --- | --- |
| `site/` | The website. `photo.jpg` is the portrait, and `morithi-makgoba-cv.pdf` is the public CV. `streamdojo.html` sends old links to the case study. `pages.js` and `pages.css` split `index.html` into separate pages that each fit one screen |
| `infra/bootstrap.yaml` | DNS zone and deployment roles, deployed once by hand |
| `infra/website.yaml` | Certificate, bucket, CloudFront, DNS records and dashboard |
| `assistant/` | The AI assistant, on Amazon Bedrock. Deployed with `assistant/deploy.sh`. See its own README |
| `scripts/` | The private details check and the CodeQL gate |
| `.github/workflows/deploy.yml` | Scan, deploy, then check the live site |

Before your first commit: `brew install pre-commit && pre-commit install`

## Remove it

Delete the `portfolio-assistant` stack in eu-west-2. Delete the `portfolio-website` stack in us-east-1, then empty and delete the bucket, which is kept on purpose. Delete the `portfolio-bootstrap` stack last, then its hosted zone, which is also kept.

## Icons

The AWS service icons on the Experience page come from the official AWS Architecture Icons. The others come from
[Simple Icons](https://simpleicons.org) and [Devicon](https://devicon.dev). Each logo belongs to its owner.
