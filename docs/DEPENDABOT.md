# Dependabot

How dependency updates reach `master`. Checked on 2027-01-01.

## In short

- **Minor and patch updates merge themselves** once lint, types, unit tests
  and the build pass: the weekly npm group and GitHub Actions bumps. A
  minor counts only from 1.0 up (a 0.x minor can break).
- **High and critical security fixes merge themselves** the same way,
  whatever the version jump.
- Render deploys `master`, so both go live without a person.
- **Everything else waits for a person**: 0.x minors, and security fixes
  rated low or medium that need a major.
- Major version bumps are never offered as version updates
  (`ignore: version-update:semver-major`); a security fix that needs one
  still comes, since that rule doesn't apply to security updates.

## How it works

| Piece                                                | Role                                                                                     |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `.github/dependabot.yml`                             | Weekly (Mon 9am PT) npm and Actions updates; minor/patch grouped; majors ignored          |
| Settings → Dependabot security updates               | On: opens a PR per vulnerable package, as soon as an alert appears                        |
| `ci.yml` job `dependabot-merge`                      | Runs on Dependabot PRs into `master`, after `lint`, `test` and `build` pass               |
| `.github/scripts/dependabot-fixes-high-severity.sh`  | Says whether the PR fixes a high or critical advisory                                     |
| Dependabot secret `PAT_TOKEN`                        | Optional: a fine-grained token (Contents, Pull requests, Workflows: write) to merge with   |

The merge job:

1. Reads the PR's updated packages with `dependabot/fetch-metadata`.
2. Reads each update's type and new version from the front matter in
   Dependabot's commit message (`updated-dependencies:`), since
   fetch-metadata leaves the versions out of grouped PRs. If **every**
   update is a patch, or a minor to a version of 1.0 or more, the PR can
   merge.
3. Otherwise, for each package, it asks the GitHub Advisory Database
   (public API, so the default `GITHUB_TOKEN` is enough) which high and
   critical advisories affect the old version and which affect the new one.
   If **every** updated package leaves at least one behind, the PR can
   merge. A group that also bumps unrelated packages is left for a person.
4. It squash-merges the PR with `--match-head-commit`, so only the commit
   CI just tested can merge.

It needs no branch protection and no "Allow auto-merge": the job merges
directly, after the jobs it `needs` passed.

It merges with the `PAT_TOKEN` Dependabot secret when set, else with
`GITHUB_TOKEN`. A merge made with the PAT counts as yours, so CI runs on
`master`, and it can merge Actions bumps (changes to `.github/workflows/`).
With `GITHUB_TOKEN` the merge starts no other workflow run (GitHub's rule)
and can't touch workflows; Render still deploys it, since it watches the
branch itself. Set it with `gh secret set PAT_TOKEN --app dependabot`
(Dependabot runs can read Dependabot secrets only).

To see the decision for a PR, open the job's summary ("Minor or patch
only") or its "Check for a high or critical advisory fix" step, where each
package gets a ✓ with the advisories it fixes, or a ✗.
To try the script locally:

```bash
UPDATED_DEPS='[{"dependencyName":"vite","prevVersion":"8.0.2",
  "newVersion":"8.1.7","packageEcosystem":"npm_and_yarn"}]' \
  .github/scripts/dependabot-fixes-high-severity.sh
```

## Limits

- Without `PAT_TOKEN`, an update that changes `.github/workflows/` (an
  Action) can't be merged; merge it by hand.
- Dependabot can't fix a transitive package when the parent's range
  excludes the patched version (e.g. `tar@^7` for a fix in 8.0.0). The alert
  stays open until the parent updates; nothing merges.
- Severity is the advisory's, not ours: a "high" in a dev-only tool still
  merges and deploys.
- A minor or patch release can still break things. CI is the only check
  before production, so a bad release goes live until it is reverted.

## Merging the rest by hand

```bash
gh pr list --author 'app/dependabot'
gh pr checks <number>
gh pr merge <number> --squash
```

Before merging a group, read the changelogs of anything that touches the
build (Vite, plugins, TypeScript), then check QA after it lands.

## Turning it off

Add `if: false` to the `dependabot-merge` job in `ci.yml`. Update PRs
keep coming; they just wait for a person. To merge only security fixes
again, delete its "Check for a minor or patch update" step.

## References

- [Dependabot options reference](https://docs.github.com/en/code-security/reference/supply-chain-security/dependabot-options-reference)
- [Dependabot security updates](https://docs.github.com/en/code-security/dependabot/dependabot-security-updates/about-dependabot-security-updates)
- [dependabot/fetch-metadata](https://github.com/dependabot/fetch-metadata)
