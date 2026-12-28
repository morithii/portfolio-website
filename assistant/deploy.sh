#!/usr/bin/env bash
# Deploys the assistant, tests it with 70 real questions, then tells the website's pipeline where to find it.
# Run it from the website folder:   bash assistant/deploy.sh
set -euo pipefail
cd "$(dirname "$0")"

PROFILE="${AWS_PROFILE:-portfolio}"
REPO="morithii/portfolio-website"

# SAM can't read every kind of AWS login, so hand it temporary keys. They only last for this script
login=$(aws configure export-credentials --profile "$PROFILE" --format env) || {
  echo "Your AWS login has expired. Log in again, then rerun this script."; exit 1; }
eval "$login"

# Reads one output from a CloudFormation stack:   stack_output REGION STACK NAME
stack_output() {
  aws cloudformation describe-stacks --region "$1" --stack-name "$2" \
    --query "Stacks[0].Outputs[?OutputKey=='$3'].OutputValue" --output text
}

echo "1 of 3: deploying the assistant to London"
site=$(stack_output us-east-1 portfolio-website DistributionId)
sam deploy --no-fail-on-empty-changeset --parameter-overrides "SiteDistribution=$site"

echo "2 of 3: asking it 70 questions (about 40 US cents)"
python3 evaluate.py --live

echo "3 of 3: saving its address for the website's pipeline"
gh variable set ASSISTANT_DOMAIN --repo "$REPO" --body "$(stack_output eu-west-2 portfolio-assistant Address)"
topic=$(stack_output eu-west-2 portfolio-assistant FeedbackTopic)
listening=$(aws sns list-subscriptions-by-topic --region eu-west-2 --topic-arn "$topic" --query "length(Subscriptions[?SubscriptionArn!='PendingConfirmation'])" --output text)
if [ "$listening" = 0 ]; then
  echo "Feedback is being saved, but nobody is emailed yet. Run this with your own address, then click the link in the email from AWS:"
  echo "  aws sns subscribe --profile $PROFILE --region eu-west-2 --topic-arn $topic --protocol email --notification-endpoint YOUR-EMAIL"
fi
echo "Done. Now commit and push, and the website will use the real assistant."
