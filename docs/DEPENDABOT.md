# Dependabot

How dependency updates reach `master`. Checked on 2026-12-31.

## In short

- **High and critical security fixes merge themselves** once lint, types,
  unit tests and the build pass. Render deploys `master`, so they go live
  without a person.
- **Everything else waits for a person**: weekly minor/patch groups, security
  fixes rated low or medium, and GitHub Actions bumps.
- Major version bumps are never offered as version updates
  (`ignore: version-update:semver-major`); a security fix that needs one
  still comes, since that rule doesn't apply to security updates.

## How it works

| Piece                                                | Role                                                                                     |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `.github/dependabot.yml`                             | Weekly (Mon 9am PT) npm and Actions updates; minor/patch grouped; majors ignored          |
| Settings → Dependabot security updates               | On: opens a PR per vulnerable package, as soon as an alert appears                        |
| `ci.yml` job `dependabot-security-merge`             | Runs on Dependabot PRs into `master`, after `lint`, `test` and `build` pass               |
| `.github/scripts/dependabot-fixes-high-severity.sh`  | Says whether the PR fixes a high or critical advisory                                     |

The merge job:

1. Reads the PR's updated packages with `dependabot/fetch-metadata`.
2. For each package, asks the GitHub Advisory Database (public API, so the
   default `GITHUB_TOKEN` is enough) which high and critical advisories
   affect the old version and which affect the new one.
3. If **every** updated package leaves at least one behind, it squash-merges
   the PR with `--match-head-commit`, so only the commit CI just tested can
   merge. A group that also bumps unrelated packages is left for a person.

It needs no repository settings: no branch protection, no "Allow
auto-merge", no personal access token. The job's own `permissions:` give
its token write access, which GitHub allows for Dependabot runs.

The merge is made with `GITHUB_TOKEN`, so it starts no other workflow run
(GitHub's rule). Render still deploys it: it watches the branch itself.

To see the decision for a PR, open the job's "Check for a high or critical
advisory fix" step. Each package gets a ✓ with the advisories it fixes, or a ✗.
To try the script locally:

```bash
UPDATED_DEPS='[{"dependencyName":"vite","prevVersion":"8.0.2",
  "newVersion":"8.1.7","packageEcosystem":"npm_and_yarn"}]' \
  .github/scripts/dependabot-fixes-high-severity.sh
```

## Limits

- A security fix that changes `.github/workflows/` (an Action) can't be
  merged with `GITHUB_TOKEN`; merge it by hand.
- Dependabot can't fix a transitive package when the parent's range
  excludes the patched version (e.g. `tar@^7` for a fix in 8.0.0). The alert
  stays open until the parent updates; nothing merges.
- Severity is the advisory's, not ours: a "high" in a dev-only tool still
  merges and deploys.

## Merging the rest by hand

```bash
gh pr list --author 'app/dependabot'
gh pr checks <number>
gh pr merge <number> --squash
```

Before merging a group, read the changelogs of anything that touches the
build (Vite, plugins, TypeScript), then check QA after it lands.

## Turning it off

Add `if: false` to the `dependabot-security-merge` job in `ci.yml`.
Security PRs keep coming; they just wait for a person.

## References

- [Dependabot options reference](https://docs.github.com/en/code-security/reference/supply-chain-security/dependabot-options-reference)
- [Dependabot security updates](https://docs.github.com/en/code-security/dependabot/dependabot-security-updates/about-dependabot-security-updates)
- [dependabot/fetch-metadata](https://github.com/dependabot/fetch-metadata)
