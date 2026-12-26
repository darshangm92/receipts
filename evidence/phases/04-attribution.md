# P4 · Attributing assertions to claims

The owner accepted the independent P3 review and approved local P4 work. The verified [P3 closeout](03-local-receipt.md#owner-approved-closeout) is `a272fd0b4503e23bc2aeec4d7be2fff74dbd2203`. This is a local implementation and self-review record by Codex (GPT-6 family, exact variant and effort unavailable). Independent P4 review and owner approval remain pending.

## Development results

All 18 development scenarios matched, including 19/19 atomic verdicts, 19/19 decisive conditions and 15/15 expected links with 15 predicted. Five claims correctly had no links. There were no unexpected or missing decisions. [Machine-readable counts](../p4/metrics.json) include false positives over actual negatives, false negatives over actual positives and incorrect predictions over predictions as numerator-denominator pairs. Zero denominators would be N/A.

| Frozen class | Predicted Proven | Weak | Unproven | Contradicted | Missing |
| ------------ | ---------------: | ---: | -------: | -----------: | ------: |
| Proven       |                4 |    0 |        0 |            0 |       0 |
| Weak         |                0 |    4 |        0 |            0 |       0 |
| Unproven     |                0 |    0 |        8 |            0 |       0 |
| Contradicted |                0 |    0 |        0 |            3 |       0 |

Incorrect Proven was 0/4 and incorrect Contradicted was 0/3. This small, visible development set checks the specification. It cannot estimate accuracy on unfamiliar PRs. P2's prior disclosure limits blindness. The P2 digest remained `14a944fe26c23a68335635b1e77404291f8ad58711a19637f5269217db06b3a1`. Only the existing byte-hash check accessed reserved data.

**Measured locally.** Two fresh Git comparisons ran eight separate Vitest attempts in total. Both finished with the original selection and production pins. The adapter validates the P3 receipt and test bytes, then matches the actual module, arguments, matcher and repeated results. At ten, the base pair returned 100000 and the head pair 90000 against 90000, proving the bounded fix. At eleven, all four returned 99000. Passing twice on the known defective base contradicts the detection claim. The [archived ten](../p3/boundary/receipt.json) and [eleven](../p3/already-green/receipt.json) examples retain their original temporary revisions.

**Stipulated.** The other 16 scenarios (17 claims) use [hand-transcribed premises](../../eval/golden-prs/premises.ts). The fixture adapter specifies bounded examples and candidate tests from the frozen text. It expands a stable stipulated result to two slots and leaves unspecified sides empty. For the threshold claim, ten is required and eleven is a related control. Scoring joins labels after prediction. The failure classes here are structured inputs to the rules. The native runner remains limited to the two trusted comparisons and stops on an operational error. No arbitrary PR execution or live model extraction was attempted.

## Representative decision traces

The following traces use rule version 1.0.0. The [complete mixed example](../p4/mixed/receipt.json) includes input spans, case definitions, attempts, evidence IDs, checks, decisions and counts.

| Claim                          | Decisive observation                                                                            | Result and reason                                                                        |
| ------------------------------ | ----------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| vacuous, unrelated, misleading | Literal equality, a quantity call for a bundle claim, or a currency symbol for combined pricing | Unproven in each case. No relevant call.                                                 |
| line-gap                       | Only parent alone was asserted at zero                                                          | Weak for the two-example scope                                                           |
| survivor                       | Eleven passed on both sides. Ten is missing                                                     | Weak. The related control cannot prove the boundary                                      |
| partial                        | Nine passed and ten skipped                                                                     | Weak for the named set                                                                   |
| direct-conflict                | Head returned 85000 twice against 85500                                                         | Contradicted by the direct head result                                                   |
| feature and missing-api        | Head returned 14 and the base API was absent                                                    | Proven for the new behavior and Weak for the historical fix                              |
| refactor                       | Parent alone returned zero consistently on both sides                                           | Proven for the named example only                                                        |
| flaky                          | Head alternated between 90000 and 100000                                                        | Unproven with an inconclusive check                                                      |
| infra and setup                | Crash before collection or base setup failure                                                   | Unproven. Neither failure is an assertion mismatch                                       |
| docs and unsupported           | No finite executable oracle                                                                     | Unproven and not applicable                                                              |
| mixed                          | Nine returned 90000, ten returned 100000, each twice against 90000                              | Manual review confirmed separate Proven and Contradicted rows. Contradicted has priority |

## Reproduction and review

From the repository root on Windows x64 with Node 24.15.0, npm 11.12.1 and Vitest 4.1.12, run the following commands. Substitute `npm.cmd` in PowerShell as needed.

```sh
npm run test:rules
npm run test:cpq
npm run test:integration
npm run eval:dev
npm run replay -- evidence/p4/mixed/receipt.json
npm run assess -- evidence/p3/boundary/receipt.json evidence/p4/claims.json
npm run verify
```

The targeted runs passed 40/40 rules, 34/34 CPQ and 18/18 integration tests. Aggregate verification passed 137/137 across 14 files (Vitest wall time 40.15 seconds), including the targeted suites, plus formatting, lint, strict types, build and the P2 freeze. Only the main worktree remained and comparison scratch was empty. Replay reproduced the mixed priority. Assessing both declarations against the ten-unit receipt alone left eleven Unproven. Each development run writes the complete traces and replay inputs under its own ignored reports directory. IDs and durations of real comparisons can change.

Self-review covered correctness, security, test strength, isolation, runtime, reproducibility and documentation. The new offline parser accepts only versioned, bounded inputs. It checks exact spans and unique IDs but relies on the author for the mapping from prose to examples. One static case per file, literal arguments and numeric return assertions are supported. Shared edits and ambiguous definitions are excluded. Replay checks internal consistency only. Two attempts cannot rule out all flakiness. Coverage, mutation, hosted checks, deployment and submission were outside this phase.

- Low in `eval/golden-prs/premises.ts`. The first development run matched 19/19 verdicts and 15/15 links but 18/19 conditions. A double-escaped rupee sign made the currency assertion undiscoverable. Corrected the transcription to the actual character, retained all labels, added a negative test and reran to 19/19 conditions.
- Medium in `packages/core/src/rules/attribution.ts`. A detection claim naming multiple tests could receive full credit when only one test supported the example. Full detection now requires all referenced tests. Added missing and skipped reference controls and retested the rules and development evaluation.

Resolve the implementation SHA with `git log -1 --format=%H --diff-filter=A -- evidence/phases/04-attribution.md`. Stop here for independent review before P5.
