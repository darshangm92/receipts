# Release candidate and judge guide

Open the [ten-unit claim](https://darshangm92.github.io/receipts/#/receipts/hosted-boundary/claim-1), then the [eleven-unit claim](https://darshangm92.github.io/receipts/#/receipts/hosted-already-green/claim-1). Each page shows two measured base and two head totals. Expand **Source and reproduction** to visit the pinned test at its PR head, inspect the original run or download the validated receipt. The ten-unit change corrects 100000 to 90000 paise. Both revisions already charged 99000 paise at eleven units.

## Reproduce locally

Use a full Git checkout and Node 24 with npm 11. Windows PowerShell can use `npm.cmd`. Run the following from the repository root.

```sh
npm ci
npm run verify
npm run demo -- boundary
npm run demo -- already-green
npm run verify:release -- --local
```

The demos print Proven and Contradicted respectively and save validated JSON and Markdown in ignored scratch. The source bundle contains the exact candidate and all reachable Git history required by the frozen-label checks. Dependency archives come from the lockfile. The prebuilt Action is included at `packages/action/dist/action.mjs`. The release check rebuilds it byte for byte and verifies the Zod license notice. The dashboard includes third-party notices. No project-wide open-source license has been selected.

The release check prints the bundle path and SHA-256 and places `SHA256SUMS` beside it. Compare that SHA-256 before opening the bundle. Use `git clone receipts.bundle receipts-review`, enter `receipts-review`, verify `git rev-parse HEAD` and run the commands above. A full public Git clone at the specified candidate SHA is also supported.

For full engineering verification, use a signed-in GitHub CLI with read access and Chromium installed. Set `RECEIPTS_APPROVED_REPOSITORY=darshangm92/receipts` in the process environment. Run `npm run verify:release` from the clean checkout. This also checks the recorded GitHub runs and deployment. The browser uses a fresh signed-out context. Verification leaves review, publication and submission decisions to the owner.

## Release notes and security review

This candidate corrects P5 extraction accounting, retains the protected P8 index check, and links real GitHub evidence to the quote dashboard. Hosted evaluation runs only the supported same-repository profile using an immutable evaluator and Node image. The host passes bounded input into a fresh credential-free container. The publisher on main validates run and artifact provenance, recomputes the advisory and updates one owned comment. The Pages build takes a protected main SHA supplied at manual dispatch and serves reviewed static data. [Measured controls and limitations](hosted-verification.md)

The evaluator supports narrow, direct Vitest assertions on the mini-CPQ fixture. A passing assertion establishes a bounded observation. Mock extraction and stipulated examples are labelled. Coverage and mutation remain deferred. The first-attempt GitHub ZIPs became unavailable after rerun. The first captures, digests and original upload logs remain available for inspection. The independent benchmark has 24 scenarios, 25 claims and a historical reproduction revision. [Evidence pack](codex-evidence-pack.md)

No tag or GitHub Release is part of this handoff. The runnable candidate is supplied for local reproduction. Exact candidate, artifact checksums, clean-checkout outcomes, deployed revision and readiness decisions are recorded in the subsequent release checkpoint.
