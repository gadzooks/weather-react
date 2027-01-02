#!/usr/bin/env bash
# Decides whether a Dependabot pull request fixes a high or critical
# security advisory, so CI may merge it once its checks pass.
#
# Input: UPDATED_DEPS, the `updated-dependencies-json` output of
# dependabot/fetch-metadata. Output: `fixes=true` when every updated
# dependency leaves behind at least one high or critical advisory from the
# GitHub Advisory Database (it affects the old version, not the new one),
# else `fixes=false`. Nothing else rides along: a group that also bumps
# packages without such a fix is left for a person.
#
# Uses the public global advisories API, so the default GITHUB_TOKEN is
# enough (the repository's own Dependabot alerts would need a PAT).
#
# Try it locally:
#   UPDATED_DEPS='[{"dependencyName":"vite","prevVersion":"8.0.2",
#     "newVersion":"8.1.7","packageEcosystem":"npm_and_yarn"}]' \
#     .github/scripts/dependabot-fixes-high-severity.sh
set -euo pipefail

serious_advisories() { # ecosystem package@version
  gh api -X GET /advisories \
    -f ecosystem="$1" -f affects="$2" -f per_page=100 \
    --jq '.[] | select(.severity == "high" or .severity == "critical")
          | "\(.ghsa_id) \(.severity)"' | sort -u
}

fixes=true
count=$(jq 'length' <<<"${UPDATED_DEPS:-[]}")
[ "$count" -gt 0 ] || fixes=false

for ((i = 0; i < count; i++)); do
  dep=$(jq -c ".[$i]" <<<"$UPDATED_DEPS")
  name=$(jq -r '.dependencyName // empty' <<<"$dep")
  prev=$(jq -r '.prevVersion // empty' <<<"$dep")
  new=$(jq -r '.newVersion // empty' <<<"$dep")
  case "$(jq -r '.packageEcosystem // empty' <<<"$dep")" in
    npm_and_yarn) eco=npm ;;
    github_actions) eco=actions ;;
    *) eco= ;;
  esac

  if [ -z "$name" ] || [ -z "$prev" ] || [ -z "$new" ] || [ -z "$eco" ]; then
    echo "✗ ${name:-?}: can't tell which versions change"
    fixes=false
    continue
  fi

  fixed=$(comm -23 <(serious_advisories "$eco" "$name@$prev") \
    <(serious_advisories "$eco" "$name@$new"))
  if [ -n "$fixed" ]; then
    echo "✓ $name $prev → $new fixes: $(paste -sd, - <<<"$fixed" | sed 's/,/, /g')"
  else
    echo "✗ $name $prev → $new fixes no high or critical advisory"
    fixes=false
  fi
done

echo "fixes=$fixes"
[ -z "${GITHUB_OUTPUT:-}" ] || echo "fixes=$fixes" >>"$GITHUB_OUTPUT"
