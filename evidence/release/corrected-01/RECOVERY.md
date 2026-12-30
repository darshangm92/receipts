# Gate D recovery on 30 December 2026

The [public dashboard](https://darshangm92.github.io/receipts/) now serves the corrected receipts. The [version 2 deployment record](pages.json) binds the deployed revision, workflow run, ledger index and [reviewed inventory](assets.json). All 15 files matched the local build, downloaded artifact and anonymous HTTPS responses, including both receipt downloads.

## Deployment and archive

[Protected main](https://github.com/darshangm92/receipts/commit/b50e94fd0ec575b2e1ecafcc25658e4e0cb3d5b4) at `b50e94fd0ec575b2e1ecafcc25658e4e0cb3d5b4` had tree `1f771173e6f901143238ad93ff3b5b0a5a900559`. [Linux CI](https://github.com/darshangm92/receipts/actions/runs/52769699609) and Windows verification passed 834 tests across 36 files. We reused the verified 40 focused controls, GNU and BSD tar samples, 36 local Chromium tests and 40 repeated quote transitions. The dashboard and browser inputs were unchanged from the [first attempt](PAGES.md).

The original deployment 8960865522 returned `deployment_failed` after a verified upload. GitHub provided no underlying cause. The follow-up restored conventional GNU tar packaging with directory entries and checked the resulting archive independently. Its success leaves the packaging hypothesis unconfirmed. Before recovery, all 15 historical files were still public.

One additional [manual run 52778031023](https://github.com/darshangm92/receipts/actions/runs/52778031023) of workflow 470570704 succeeded on attempt 1. The [build](https://github.com/darshangm92/receipts/actions/runs/52778031023/job/163359459210) checked out the protected revision on Ubuntu 24.04 with read access, installed 314 packages from the lockfile with scripts disabled, built the dashboard and verified both the output and tar before upload. The separate [deploy job](https://github.com/darshangm92/receipts/actions/runs/52778031023/job/163359639421) used Pages write and OIDC in the main-only github-pages environment. Deployment **8962065284** reported success at 15:13:15 UTC.

- [Artifact 18252142210](https://github.com/darshangm92/receipts/actions/runs/52778031023/artifacts/18252142210) contained one `artifact.tar`. The 125,185-byte ZIP matched GitHub metadata and the upload log. SHA-256 `9460860a54045e1e18d708641839ae9b4034e678de6d9070d760a79ac6b27693`.
- The 522,240-byte tar matched the build validator. SHA-256 `76356b770b697cacbd0793df715545c07a4317fa6ca538637e3e35a76d2d99a0`. Bounded decompression, CRC, header checksums, paths, types, padding and terminators passed. Separate tar reads streamed each file without extracting supplied paths to disk. Three directories had mode 0755 and 15 regular files had mode 0644. The archive included `./index.html` and no links, special entries, extensions or extra files.
- All 501,508 payload bytes matched by path, length and SHA-256. The inventory SHA-256 was `fbe24406c1b7496e210f2d70fa05db235d0d128c09057fb89238d9846c83af92`. The project root and each named asset returned HTTP 200 with the expected media type and no redirect.
- [Live ledger](https://darshangm92.github.io/receipts/ledger/index.json) SHA-256 `6d46aba6ed51e5826fe7de0598eade9a4954e14ed6081073bfc4bf15159ce24e`, tree `39085487dad259803b3ee01cdb5eff13cf80cf49`. The [P9 record](../pages.json) for deployment 8892159446 and [archived ledger](../historical-ledger/index.json) retain index SHA-256 `65564f4f1c673aae2858803ba6b48f298c9f9cc9b8a683a3e394a4bacc061c44`.

## Signed-out checks

Fresh Chromium contexts at 1280 and 375 CSS pixels passed the [public journey](../../../scripts/journeys.ts). Both exercised the calculator, quote status, keyboard focus, history, direct links, reload, back and forward, claim details, exact assertion cells, rules, reasons, revision and workflow links, downloads and both pilot comparisons. No horizontal overflow or console, page or network errors were observed in these checks. Both public PR pages contained their advisory anchors and both pinned test pages returned the pricing function. Local automated accessibility checks passed. No manual screen-reader test was performed.

The [corrected hosted evaluations](RESULTS.md) ran on trusted evaluator `c526d70854772c35173553c2b4064462b1719d0c`. The dashboard displays the second attempt of each pair. The recovery ran no new evaluations.

| Public example                                                                                                                                                                     | Observation                                                                                                  | Result                                                                  |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------- |
| [Ten units](https://darshangm92.github.io/receipts/#/receipts/hosted-boundary/claim-1) for [PR #3](https://github.com/darshangm92/receipts/pull/3#issuecomment-8217377308)         | Base 100000 twice, head 90000 twice in paise                                                                 | Proven under fix 1.0.0 for this case                                    |
| [Eleven units](https://darshangm92.github.io/receipts/#/receipts/hosted-already-green/claim-1) for [PR #4](https://github.com/darshangm92/receipts/pull/4#issuecomment-8217521036) | Base and head 99000 twice each in paise                                                                      | Contradicted under detection 1.1.0 because the assertion already passed |
| [Local coverage](https://darshangm92.github.io/receipts/#/coverage-gap)                                                                                                            | Selected 2/4 lines and 2/6 arms, broader 4/4 and 4/6                                                         | Each group had zero unknown, five excluded and one deleted              |
| [Local mutation](https://darshangm92.github.io/receipts/#/surviving-mutant)                                                                                                        | Selected five kills, three survivors and four unreached. Separate wholesale test six kills and six survivors | Score 5/8 and completion 8/12 versus 6/12 and 12/12                     |

Both pilots use recorded local fixtures. Neither measured a hosted PR. These examples do not establish exhaustive correctness.

## Verify the public deployment

Use a reviewed checkout containing [pages.json](pages.json), Node 24, npm 11, the locked dependencies, matching Playwright Chromium and existing GitHub CLI read access. In PowerShell from the repository root run

```powershell
$env:RECEIPTS_APPROVED_REPOSITORY = 'darshangm92/receipts'
npm.cmd run verify:pages
```

This rebuilds the dashboard, checks the latest deployment and run through GitHub, then checks public assets, links and both signed-out journeys. A later deployment or changed bytes require new verification. The recorded evidence commit can follow the deployed commit without changing dashboard inputs. Actions downloads and logs may expire or require authentication. The public JSON downloads were verified anonymously.

Engineering self-review by one Codex GPT-6 agent. Effort and token totals were unavailable. No permission changes, rollback, release or submission. Release engineering requires separate owner approval.
