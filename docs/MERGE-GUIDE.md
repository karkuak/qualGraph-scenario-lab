# Merge Guide — getting changes from your machine to `main`

A step-by-step runbook for shipping a Scenario Lab change. Copy-paste friendly.
This is the **same process as the Qualiber product repo** (`karkuak/qualiber`), applied here.

**Golden rules**
- Branch off **`preprod`**, never `main`.
- You **cannot push to `preprod` or `main` directly** — everything goes through a PR.
- A PR can only merge when **CI is green** (`typecheck · test · build` — typecheck, unit +
  runtime tests, scenario-pack validation, and a full simulated `run-all`).
- Commit messages must follow **Conventional Commits** (enforced by a git hook).
- `main` = production. Code reaches it only via a `preprod → main` promotion PR.

```
your branch ──PR──> preprod ──PR──> main
  (feature/*)   CI gate         CI gate + deploy prod + prod-vX.Y.Z tag
```

Repo: https://github.com/karkuak/qualgraph-scenario-lab

---

## 0. One-time setup (first clone only)

```bash
git clone https://github.com/karkuak/qualgraph-scenario-lab.git
cd qualgraph-scenario-lab
npm run setup          # installs deps + enables git hooks (pre-push tests, commit-msg format)
gh auth login          # so you can open/merge PRs from the terminal (optional but handy)
```

Requires **Node 22+** (the runtime uses `--experimental-strip-types`).

---

## 1. Start a change

Always branch from an up-to-date `preprod`:

```bash
git checkout preprod
git pull origin preprod
git checkout -b feature/<short-name>     # or fix/<short-name>, docs/<short-name>
```

---

## 2. Make changes and commit

```bash
# ...edit packs / runtime / adapters...
npm run typecheck && npm test && npm run validate-packs   # optional — pre-push runs these anyway

git add -A
git commit -m "feat(<scope>): <subject>"
```

**Commit format** (the `commit-msg` hook rejects anything else):

```
<type>(<scope>): <subject>
```
Types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`.
Examples: `feat(packs): add mobile-banking pack` · `fix(runtime): entropy variant resolution` ·
`feat(adapters): map event_order onto the telemetrytest engine`.

Update `CHANGELOG.md` under `## [Unreleased]` for any behavior-visible change (new packs,
scoring changes, adapter behavior).

**Scenario-pack authoring bar:** a new or changed pack must pass
`npm run scenario-lab -- validate <pack>` (ground truth, provenance sidecars, entropy profile,
causal graph, unsupported-claim traps all present) and be added to `validate-packs` in
`package.json` if it should gate CI.

---

## 3. Push your branch

```bash
git push -u origin feature/<short-name>
```

The **pre-push hook** runs `typecheck + test` locally first. If they fail, the push is
blocked — fix and retry. (Real emergency bypass: `git push --no-verify`.)

---

## 4. Open a PR into `preprod`

```bash
gh pr create --base preprod --fill
```

---

## 5. Wait for CI, then merge

```bash
gh pr checks <PR#> --watch
gh pr merge  <PR#> --squash --delete-branch
```

Merging deploys to **preprod** automatically (full simulated `run-all` + packaged release
artifact + `deployments/preprod.history` manifest).

After merge, sync your local copy:

```bash
git checkout preprod && git pull origin preprod
```

---

## 6. Promote `preprod → main` (release)

Do this when preprod is verified and you want the packs/runtime "released" (e.g. before the
product repo's benchmark starts depending on a new pack or scoring change).

```bash
git checkout preprod && git pull origin preprod

# bump the version + roll CHANGELOG on a chore/release-x.y.z branch → PR → merge, then:
gh pr create --base main --head preprod \
  --title "release: promote preprod → main (x.y.z)" --fill
gh pr checks <PR#> --watch
gh pr merge  <PR#> --merge        # merge commit — do NOT squash promotions (keeps branches aligned)
```

On merge to `main`, the pipeline runs the gate again, **deploys prod** (release tarball of
packs + runtime + evaluation reports), and pushes a **`prod-vX.Y.Z`** tag.

> **Consumers:** the Qualiber product repo's "Scenario Lab benchmark" CI job checks out this
> repo's default branch. A promotion to `main` is what changes what the product benchmark
> sees — that's why pack/scoring changes go through preprod first.

---

## 7. Check status anytime

```bash
npm run status         # branches, recent CI/Deploy runs, per-env deploy state, prod tags
gh run watch           # live view of an in-progress run
```

---

## 8. If a release breaks the product benchmark — roll back

```bash
scripts/rollback.sh prod                 # redeploy the previous good release
scripts/rollback.sh prod prod-v0.1.0     # or a specific tag
```

Prefer a code-level revert when you want it in history (a `fix/*` PR into preprod, promoted
as usual).

---

## Command cheat sheet

| Goal | Command |
|---|---|
| First-time setup | `npm run setup` |
| New branch | `git checkout preprod && git pull && git checkout -b feature/x` |
| Run gate locally | `npm run typecheck && npm test && npm run validate-packs && npm run build` |
| Run one pack | `npm run scenario-lab -- run <pack> --out out` |
| Run vs the REAL engine | `QUALIBER_HOME=<qualiber> npm run bench` |
| Commit | `git commit -m "feat(scope): subject"` |
| PR → preprod | `gh pr create --base preprod --fill` |
| Merge | `gh pr merge <PR#> --squash --delete-branch` |
| Promote to prod | `gh pr create --base main --head preprod` → `gh pr merge --merge` |
| Status | `npm run status` |
| Rollback prod | `scripts/rollback.sh prod` |

## Process verification

This process was verified end-to-end on 2026-07-02: bootstrap commit → branch protection →
direct pushes to `preprod`/`main` rejected → this very change shipped via feature branch →
PR → green `typecheck · test · build` gate → squash merge → automatic preprod deploy, and
released via a promotion PR (merge commit) → prod deploy → `prod-v0.1.0` tag.

## One-time repo administration

Branch protection (already applied; safe to re-run — required check `typecheck · test · build`,
PRs only, admins included, 0 approvals):

```bash
bash scripts/setup-branch-protection.sh
```
