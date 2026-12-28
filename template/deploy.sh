#!/usr/bin/env bash
# Puts the portfolio editor online. Run it from the website folder:   bash template/deploy.sh
# The first run makes the DNS zone, then stops and says which record to add to cloudclub.io. Run it again after that.
# It never touches the portfolio website
set -euo pipefail
cd "$(dirname "$0")/.."

export AWS_PROFILE="${AWS_PROFILE:-portfolio}" AWS_REGION=us-east-1 AWS_PAGER=""
DOMAIN="make.cloudclub.io"

aws sts get-caller-identity > /dev/null 2>&1 || { echo "Your AWS login has expired. Log in again, then rerun this script."; exit 1; }
stack_output() { aws cloudformation describe-stacks --stack-name "$1" --query "Stacks[0].Outputs[?OutputKey=='$2'].OutputValue" --output text; }

echo "1 of 4: testing the editor"
node --test template/tests/*.test.js > /dev/null || { echo "A test failed. See it with:  node --test template/tests/*.test.js"; exit 1; }

echo "2 of 4: checking the address"
aws cloudformation deploy --stack-name cloudclub-editor-dns --template-file infra/editor-dns.yaml --parameter-overrides DomainName="$DOMAIN" --no-fail-on-empty-changeset > /dev/null
ours=$(stack_output cloudclub-editor-dns NameServers | tr ' ' '\n' | sort)
public=$(dig +short NS "$DOMAIN" @1.1.1.1 | sed 's/\.$//' | sort)
if [ "$ours" != "$public" ]; then
  printf '\nOne step for you. In the AWS account that owns cloudclub.io, open Route 53, then the cloudclub.io zone, and create this record:\n\n  Name:   %s\n  Type:   NS\n  Value:\n%s\n\nThen run this script again. Nothing is online yet.\n' "${DOMAIN%%.*}" "$ours"
  exit 0
fi

echo "3 of 4: setting up hosting (the first time takes a few minutes)"
aws cloudformation deploy --stack-name cloudclub-editor --template-file infra/editor.yaml --no-fail-on-empty-changeset \
  --parameter-overrides DomainName="$DOMAIN" HostedZoneId="$(stack_output cloudclub-editor-dns HostedZoneId)" > /dev/null
bucket=$(stack_output cloudclub-editor BucketName)

echo "4 of 4: uploading the editor"
folder=$(mktemp -d)
trap 'rm -rf "$folder"' EXIT
node template/build.js --editor "$folder/editor" > /dev/null
aws s3 sync "$folder/editor" "s3://$bucket" --delete --only-show-errors --cache-control "public,max-age=0,must-revalidate"
aws s3 cp "$folder/editor/instrument-sans.woff2" "s3://$bucket/" --only-show-errors --content-type font/woff2 --cache-control "public,max-age=31536000,immutable"
aws cloudfront create-invalidation --distribution-id "$(stack_output cloudclub-editor DistributionId)" --paths "/*" > /dev/null

curl --fail --silent --show-error --retry 10 --retry-delay 15 --retry-all-errors --dump-header "$folder/headers" --output "$folder/page" "https://$DOMAIN/"
grep -q "Make your portfolio" "$folder/page"
for header in "content-security-policy: default-src 'none'" "strict-transport-security:" "permissions-policy: camera=(), microphone=(self)"; do
  grep -qiF "$header" "$folder/headers" || { echo "The editor is online, but this security header is missing: $header"; exit 1; }
done
echo "Done. The editor is at https://$DOMAIN"
