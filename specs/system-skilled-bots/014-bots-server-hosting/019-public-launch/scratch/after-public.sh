#!/bin/bash
# Gives the public bots repository the settings of Skilled that GitHub refuses on a private one.
# Run it once, right after the switch to public. Running it again repairs a setting and adds no second ruleset.
set -euo pipefail
R=MichelKerkmeester/skilled_cloud-CLI-ai-bots
[ "$(gh repo view "$R" --json visibility --jq .visibility)" = PUBLIC ] || { echo "the repository is not public yet"; exit 1; }
gh api -X PATCH "repos/$R" -F allow_auto_merge=true -F has_wiki=true --jq '{allow_auto_merge,has_wiki}'
gh api -X PATCH "repos/$R" --input - --jq .security_and_analysis <<'J'
{"security_and_analysis":{"secret_scanning":{"status":"enabled"},"secret_scanning_push_protection":{"status":"enabled"}}}
J
gh api -X PUT "repos/$R/vulnerability-alerts"
gh api -X PUT "repos/$R/automated-security-fixes"
gh api -X PUT "repos/$R/private-vulnerability-reporting"
gh api -X PUT "repos/$R/actions/permissions/fork-pr-contributor-approval" -f approval_policy=first_time_contributors
# The scan of GitHub itself reads no JavaScript in a hidden folder, so the tree holds a workflow for it.
# GitHub refuses the results of that workflow while its own scan is on.
gh api -X PATCH "repos/$R/code-scanning/default-setup" -f state=not-configured
have=$(gh api "repos/$R/rulesets" --jq '.[].name')
grep -qx main-protection <<<"$have" || gh api -X POST "repos/$R/rulesets" --input - --jq .name <<'J'
{"name":"main-protection","target":"branch","enforcement":"active",
 "bypass_actors":[{"actor_id":5,"actor_type":"RepositoryRole","bypass_mode":"always"}],
 "conditions":{"ref_name":{"include":["~DEFAULT_BRANCH"],"exclude":[]}},
 "rules":[{"type":"deletion"},{"type":"non_fast_forward"},{"type":"required_linear_history"},{"type":"required_signatures"},
  {"type":"pull_request","parameters":{"allowed_merge_methods":["merge","squash","rebase"],"dismiss_stale_reviews_on_push":false,"require_code_owner_review":false,"require_last_push_approval":false,"required_approving_review_count":1,"required_review_thread_resolution":false}},
  {"type":"code_scanning","parameters":{"code_scanning_tools":[{"tool":"CodeQL","alerts_threshold":"errors","security_alerts_threshold":"medium_or_higher"}]}}]}
J
# Skilled requires its commit message check here. That check needs parts only Skilled has, so the tests stand in for it.
grep -qx tests-required <<<"$have" || gh api -X POST "repos/$R/rulesets" --input - --jq .name <<'J'
{"name":"tests-required","target":"branch","enforcement":"active",
 "bypass_actors":[{"actor_id":5,"actor_type":"RepositoryRole","bypass_mode":"always"}],
 "conditions":{"ref_name":{"include":["~DEFAULT_BRANCH"],"exclude":[]}},
 "rules":[{"type":"required_status_checks","parameters":{"do_not_enforce_on_create":false,"strict_required_status_checks_policy":false,"required_status_checks":[
  {"context":"Backend on macos-latest, part 1","integration_id":15368},{"context":"Backend on macos-latest, part 2","integration_id":15368},{"context":"Backend on macos-latest, part 3","integration_id":15368},
  {"context":"Backend on ubuntu-latest, part 1","integration_id":15368},{"context":"Backend on ubuntu-latest, part 2","integration_id":15368},{"context":"Backend on ubuntu-latest, part 3","integration_id":15368},
  {"context":"Encrypted server folder on Linux","integration_id":15368},{"context":"Terminal app","integration_id":15368}]}}]}
J
gh api "repos/$R/rulesets" --jq '.[]|[.name,.enforcement]|@tsv'
