# Release candidate and judge guide

Open the [ten-unit claim](https://darshangm92.github.io/receipts/#/receipts/hosted-boundary/claim-1), then the [eleven-unit claim](https://darshangm92.github.io/receipts/#/receipts/hosted-already-green/claim-1). Each page shows two measured base and two head totals. Expand **Source and reproduction** to visit the pinned test at its PR head, inspect the original run or download the validated receipt. The ten-unit change corrects 100000 to 90000 paise. Both revisions already charged 99000 paise at eleven units.

## Supplied bundle

Ask the owner for `receipts.bundle`, its adjacent `SHA256SUMS` and the matching later handoff checkpoint through a trusted channel. Check the checksum against that checkpoint independently of the bundle. Use its **executable candidate** SHA, never the later documentation SHA. The copy of the handoff inside the bundle predates its own packaging. The original `1b7b36d` checksum belongs to the earlier delivery at `959c01c` only.

Install Git and Node.js 24 with npm 11. Start in the delivery directory. In Git Bash or a shell with `sha256sum`, replace both placeholders with the trusted values. Stop on any mismatch.

```sh
set -eu
candidate='REPLACE_WITH_FULL_CANDIDATE_SHA'
checksum='REPLACE_WITH_BUNDLE_SHA256'
test "$(cat SHA256SUMS)" = "$checksum  receipts.bundle"
sha256sum -c SHA256SUMS
git clone receipts.bundle receipts-review
cd receipts-review
test "$(git rev-parse HEAD)" = "$candidate"
test "$(git rev-parse --is-shallow-repository)" = false
git status --short --branch
```

A detached HEAD with no changes is expected. PowerShell users can compare `(Get-FileHash .\receipts.bundle -Algorithm SHA256).Hash` with both trusted values before cloning and use `npm.cmd` below. A source ZIP lacks the Git database. Shallow history can omit the P2 label blobs and P7 ancestry required by verification. The bundle includes all candidate ancestors. Live PR branches and hosted artifacts are separate.

## Conditional public checkout

Use a fresh, signed-out full clone to check that the [accepted executable](handoff.md#p10-acceptance) is publicly accessible. The tip of main includes later documentation. Pin the exact executable below for reproduction. If the checkout or identity checks fail, stop and use the supplied bundle. Pages was deployed from `e1073cd69fe6a2ccbf9236362a68a0f403cb0148`.

```sh
set -eu
candidate='7ab3a4f136ae8852b4339eb676f2776f06f3854d'
git clone https://github.com/darshangm92/receipts.git receipts-review
cd receipts-review
git checkout --detach "$candidate"
test "$(git rev-parse HEAD)" = "$candidate"
test "$(git rev-parse --is-shallow-repository)" = false
```

## Verify either checkout

From the clean root, check the major versions first. Install the locked dependencies from the registry or a populated trusted npm cache. Repository settings disable lifecycle scripts.

```sh
node --version
npm --version
npm ci
npm run verify
npm run demo -- boundary
npm run demo -- already-green
npm run verify:release -- --local
```

The demos print Proven and Contradicted respectively and save validated JSON and Markdown in ignored scratch. The source bundle contains the exact candidate and all reachable Git history required by the frozen-label checks. Dependency archives come from the lockfile. The prebuilt Action is included at `packages/action/dist/action.mjs`. The release check rebuilds it byte for byte and verifies the Zod license notice. The dashboard includes third-party notices. The current source includes the [MIT License](../../LICENSE). The historical P10 and A1 bundles predate that decision. Check the notices in the revision you use.

The local rehearsal repeats both demos and writes a new bundle and checksum under ignored scratch. The external checksum authenticates the supplied file when obtained from the trusted checkpoint.

For optional read-only hosted verification use an authenticated GitHub CLI with read access to the repository, logs and artifacts. Install the matching browser with `npx --no-install playwright install chromium` if needed. In the same clean checkout run the following in the shell above.

```sh
export RECEIPTS_APPROVED_REPOSITORY=darshangm92/receipts
npm run verify:release
```

This repeats the local checks, verifies retained run evidence and both complete current advisories, then compares the rebuilt dashboard with the deployment in a fresh signed-out browser. Expired artifacts or logs can prevent external verification.

## Release notes and security review

This candidate corrects P5 extraction accounting, retains the protected P8 index check, and links real GitHub evidence to the quote dashboard. Hosted evaluation runs only the supported same-repository profile using an immutable evaluator and Node image. The host passes bounded input into a fresh credential-free container. The publisher on main validates run and artifact provenance, recomputes the advisory and updates one owned comment. The Pages build takes a protected main SHA supplied at manual dispatch and serves reviewed static data. [Measured controls and limitations](hosted-verification.md)

The evaluator supports narrow, direct Vitest assertions on the mini-CPQ fixture. A passing assertion establishes a bounded observation. Mock extraction and stipulated examples are labelled. Coverage and mutation remain deferred. The first-attempt GitHub ZIPs became unavailable after rerun. The first captures, digests and original upload logs remain available for inspection. The independent benchmark has 24 scenarios, 25 claims and a historical reproduction revision. [Evidence pack](codex-evidence-pack.md)

No tag or GitHub Release is part of this handoff. The runnable candidate is supplied for local reproduction. Exact candidate, artifact checksums, clean-checkout outcomes, deployed revision and readiness decisions are recorded in the subsequent release checkpoint.
