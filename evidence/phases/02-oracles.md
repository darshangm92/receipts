# P2 business oracles and benchmark freeze

Baseline cf1f0dc94b11ecdceab2e962693bcb94c68d4793. Resolve this freeze's exact SHA with `git log -1 --format=%H --diff-filter=A -- eval/golden-prs/freeze.sha256`. Local builder self-review, Codex GPT-6 family, exact variant and effort unavailable. Independent P2 review and owner sign-off pending.

## Executed controls

Windows x64, Node 24.15.0, npm 11.12.1, Vitest 4.1.12. The workspace added two lockfile entries (local package and link) and zero registry dependencies. Offline lockfile update and `npm ci --offline --no-audit` succeeded, adding 141 packages on clean installation.

| Selected assertion                            | Defective base                                   | Corrected head           |
| --------------------------------------------- | ------------------------------------------------ | ------------------------ |
| boundary, quantityTotal(10) equals 90000      | Exit 1. One assertion mismatch, received 100000. | Exit 0. One pass, 90000. |
| already-green, quantityTotal(11) equals 99000 | Exit 0. One pass, 99000.                         | Exit 0. One pass, 99000. |

`npm run test:scenarios` passed 2/2 outer tests, comprising the four child Vitest runs above. Root verification repeated them. Each control stages the same defective production snapshot in a new disposable local Git repository; both heads use the same corrected source. Selected test text is checked for equality across revisions. The outer test requires exact case identity, counts, process status and the intended mismatch diagnostic. No PR code or external input runs. These native fixtures exercise pricing only. Historical PR provenance and isolated evaluation belong to later phases.

`npm run test:cpq` passed 10/10, including 9, 10, 11, nonpositive, fractional, nonfinite and unsafe quantities and overflow. Root verification ran runtime, formatting, lint, strict types, root and fixture builds, five test files (18 foundation + 10 pricing + 2 scenario + 4 label tests = 34), and the freeze check.

For I-01, a temporary workspace test asserted that quantityTotal(10) equals 100000. Root `npm run verify` reached Vitest, failed exactly that new test with received 90000, and exited 1 (34 passed, 1 failed). The probe was removed. The regular aggregate checks pass with the correct oracle.

## Freeze and review

The [four independent fixture policies](../../fixtures/mini-cpq/ORACLES.md) precede the pricing implementation. P2 executes quantity pricing only. The [freeze protocol](../../eval/golden-prs/README.md) distinguishes stipulated benchmark premises from observed runs. Before sealing, the builder manually compared each claim, bounded example, referenced case, expected class and reason to PLAN §§13, 15 and 16. Development and reserved records separately passed structural checks at 18 and 6. Joined validation at 24 checked cross-partition ID uniqueness and one-to-one case/label coverage. The 16 scenario families and eight additional controls have 25 atomic expectations, including two on the mixed case. Combined counts are 6 Proven, 4 Weak, 12 Unproven and 3 Contradicted. These are expected labels. Prediction counts and accuracy are unavailable.

The reviewed SHA-256 is `14a944fe26c23a68335635b1e77404291f8ad58711a19637f5269217db06b3a1`. `npm run eval:labels` matched the digest. Tests reject duplicate IDs, unresolved references and a changed verdict against a pinned digest. The quantity control references boundary/ten and already-green/eleven correspond to the cases named boundary and already-green in the fixture scenarios directory.

Self-review checked integer arithmetic and final rounding scope, the one-operator seed, case attribution, stable subprocess outcomes, root discovery and build coverage. The builder uses fixed fixture paths, argument arrays, fresh scratch directories, bounded children and cleanup of the allocated run directory on success or failure. Optional coverage and mutations have written expectations only. No predictions, hosted verification, live audit or paid operations were run. Holdout protection is procedural; the freeze author has seen the reserved data. No blocking defect found in the reviewed local scope.

During final review, isolating inherited Git environment variables exposed a host global configuration dependency. One aggregate attempt failed both scenario setup calls at git init (32 passed, 2 failed); the pricing child tests did not execute in that attempt. The builder now supplies its own empty global config, skips system config and isolates hooks. The P2 commands and aggregate were rerun after correction.
