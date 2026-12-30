# Dashboard promotion and failed Pages deployment

**Publication failed.** The [public site](https://darshangm92.github.io/receipts/) still displayed historical PRs #1 and #2 on 30 December 2026. The [repository](https://github.com/darshangm92/receipts) contains the corrected dashboard. No corrected success record exists. Do not use the historical [Pages record](../pages.json) to certify this build.

## What changed

The [reviewed dashboard candidate](https://github.com/darshangm92/receipts/commit/47c5829a88849e821ba4fda693f661625b4ee4f2) is `47c5829a88849e821ba4fda693f661625b4ee4f2`, tree `79cac9d09f9cea99d757897493250dc7f3752246`. Dashboard source tree `b9b91e4c7b85c5debe1b71c6a98dbfb8f5b84b74`, ledger tree `39085487dad259803b3ee01cdb5eff13cf80cf49`. The [index](../../../apps/dashboard/public/ledger/index.json) SHA-256 is `6d46aba6ed51e5826fe7de0598eade9a4954e14ed6081073bfc4bf15159ce24e`.

The two hosted records use attempt 2 from the [four original captures](hosted.json). The evaluator and the validation and publication jobs for **all four attempts** checked out `c526d70854772c35173553c2b4064462b1719d0c`. See [run IDs, original digests, isolation and limitations](RESULTS.md). The dashboard revision did not run those tests. Both local fixtures and the synthetic example retain their original bytes.

| Claim                                                                  | Assertion at base and head (paise)         | Conclusion                                                                       |
| ---------------------------------------------------------------------- | ------------------------------------------ | -------------------------------------------------------------------------------- |
| [PR #3](https://github.com/darshangm92/receipts/pull/3) · ten units    | 100000 twice → 90000 twice, expected 90000 | Proven for this example under fix 1.0.0                                          |
| [PR #4](https://github.com/darshangm92/receipts/pull/4) · eleven units | 99000 twice → 99000 twice, expected 99000  | Contradicted under detection 1.1.0. The assertion already passed before the fix. |

The [archived P9 ledger](../historical-ledger/index.json) preserves all ten files from tree `1693048dbd936e165ab311dd15e86e7fc04677c2`. Its index SHA-256 is `65564f4f1c673aae2858803ba6b48f298c9f9cc9b8a683a3e394a4bacc061c44`. Prior deployment 8892159446 at `e1073cd69fe6a2ccbf9236362a68a0f403cb0148` remains the last observed successful deployment.

## Reproduction

Use a full checkout with Node 24 and npm 11. Run `npm ci --ignore-scripts --no-audit --no-fund`, `npm run verify`, `npm run build:dashboard`, then `node scripts/pages-assets.ts --dist`. With the matching Chromium installed, run `npm run test:e2e` and `npm run test:e2e -- ledger.spec.ts --grep "quote to" --repeat-each=20`. Open `npm run dev:dashboard` and start from receipt history. Inspect the hosted examples or try the two local pilots.

- `#/coverage-gap` shows 2/4 changed lines and 2/6 arms for the selected test and 4/4 and 4/6 for the broader group. Each group has zero unknown, five excluded and one deleted. See [S1](../../phases/s1-final-corrections.md).
- `#/surviving-mutant` shows five kills, three exercised survivors and four unreached, score 5/8 and completion 8/12. The separate fifty-unit test has six kills and six survivors, score 6/12 and completion 12/12. See [S2](../../phases/s2-diff-mutation.md). Neither pilot ran on the hosted PRs.

Fresh `npm run verify:hosted` passed with approved read access. Set `RECEIPTS_APPROVED_REPOSITORY=darshangm92/receipts` in the environment. The corrected `npm run verify:pages` rebuilds and requires a separate version 2 `corrected-01/pages.json` after a successful deployment. It checks the current deployment and run, the reviewed inventory, anonymous project and source URLs, downloads and browser journeys. A failed attempt cannot provide that prerequisite.

## Verification and failure

[Candidate Linux CI](https://github.com/darshangm92/receipts/actions/runs/52768241832) and local verification passed 830 tests in 36 files. The first local aggregate had three failures because simulated release probes lacked the new deployment prerequisite. Eight diagnostic tests passed after correcting the simulation and adding a missing-record test. All 36 Chromium tests passed, including responsive layout, keyboard, automated axe checks, 200% text and synthetic failure states. Incorrect literal quotation in the operator command initially selected zero tests. After correcting the argument, 40/40 quote transitions passed. No manual screen-reader testing.

[Manual run 52768520054](https://github.com/darshangm92/receipts/actions/runs/52768520054) used protected main and attempt 1. The [read-only build](https://github.com/darshangm92/receipts/actions/runs/52768520054/job/163327016011) passed on Ubuntu 24.04. The [reviewed inventory](assets.json) contains 15 files totaling 501,508 bytes. The downloaded artifact 18248855498 had ZIP SHA-256 `8286d15004c6033f49345d31b6f20645326b5cdd3bfbc741410f006470fc1235`. The enclosed tar SHA-256 was `0fbb5925c1aad25d98f9ef3ee8cad55ec4d0ed0e10d968d41c6c87cc9e33cead`. All paths, sizes and SHA-256 values matched. Raw downloads and logs remain private.

The [deploy job](https://github.com/darshangm92/receipts/actions/runs/52768520054/job/163327189075) created deployment 8960865522 in github-pages. The service returned `deployment_failed` without a diagnostic cause. Anonymous HTTP confirmed all 15 historical files. Fresh Chromium sessions at 1280 and 375 pixels showed PRs #1 and #2 after refresh. Both pilot routes returned “Page not found”. Public GitHub PRs #3 and #4 and both test source links returned HTTP 200. Both PR pages contained the advisory anchors. No anonymous Actions artifact access is claimed.

The first archive used regular files only. As a compatibility precaution, the follow-up restores the prior GNU tar command, including explicit directories and relative prefixes. It verifies the dist before packing and independently checks archive headers, types, names, hashes, padding and completeness before upload. The [GitHub packaging action](https://github.com/actions/upload-pages-artifact/blob/main/action.yml) also archives the working directory. Both local GNU tar and BSD tar archives passed. The follow-up passed 40 focused controls and 834 aggregate tests across 36 files locally. The deployment cause remains unconfirmed. No second deployment or public rollback was attempted. A new dispatch requires separate approval and a fresh protected-tip review. A rollback would require a reviewed forward commit preserving the trusted Action. Both historical routes were restored locally from preserved public assets.

Engineering self-review by one Codex GPT-6 agent. Effort and token counts unavailable. Release and competition submission remain separate.
