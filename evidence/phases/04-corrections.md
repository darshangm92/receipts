# P4 corrective self-review

Original reviewed implementation `8b5394fbf5bf9f6df9126c55ad72265b382c37ca`. Work began at P5 checkpoint `612e16d9416a107c77fc9f9eec5ebf9edac0f0c9` on main. The local review files were pending templates. The owner's reproduced findings supplied the specification. Codex (GPT-6 family, effort unavailable) performed this self-review. Independent corrective re-review is pending.

Verified corrective commit `d6bf94dd7a3a7e14fa6929fbf18e9942dab78c4f`.

## Reproductions and fixes

- **P4-H01 · High.** Two tests returning respectively 90000 and 100000 twice on head for `quantityTotal(10)` each passed their own assertion. The original rule filtered by expected value and explicit references before checking consistency. It returned Proven. The rule now groups the full eligible suite by production target and typed arguments, checks revision-specific results, and requires an explicit reference and matching assertion oracle for positive support. The conflicting example is Unproven and inconclusive, with both case links and eight resolvable attempt IDs. Independent examples and reliable head-only evidence remain usable.
- **P4-M01 · Medium.** The archived ten-unit head returned 90000 twice. Changing the explicit declaration to 80000 produced Unproven, unrelated and not run. A referenced direct head return now contradicts that fix or feature. The assertion outcome alone cannot create a counterexample. Historical detection still requires the referenced test and matching oracle. Refactors compare revisions and named-test claims use the actual named assertion outcome.
- **P4-I01 · Measurement limit.** Each development evaluation ran two Git comparisons and eight Vitest attempts. The remaining 16 scenarios and 17 atomic claims use stipulated premises. Corrective fixtures exercise additional rule paths outside the frozen data.

## Checks on Windows

Node 24.15.0, npm 11.12.1, existing lockfile and installation. Run from the root with `npm run` followed by the arguments below. The focused red run exited 1 with all 40 original tests passing and all six new cases failing before the fix.

| Arguments                                                             | Exit | Result                                                                                                                                            |
| --------------------------------------------------------------------- | ---: | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `test:rules`                                                          |    0 | 52/52, previously 40/40                                                                                                                           |
| `test:cpq`                                                            |    0 | 34/34                                                                                                                                             |
| `test:integration`                                                    |    0 | 19/19, previously 18/18                                                                                                                           |
| `eval:dev`                                                            |    0 | 18/18 scenarios, 19/19 verdicts and conditions, 15/15 links, five correctly unmapped                                                              |
| `replay -- evidence/p4/mixed/receipt.json`                            |    0 | Stipulated mixed assessment, one Proven and one Contradicted                                                                                      |
| `assess -- evidence/p3/boundary/receipt.json evidence/p4/claims.json` |    0 | Archived fixture, one Proven and one Unproven                                                                                                     |
| `test:extraction`                                                     |    0 | All 54 original extraction tests including the two-claim mock and replay                                                                          |
| `verify`                                                              |    0 | 204/204 across 16 files plus formatting, lint, types, build and label verification. P4 originally had 137 tests and the P5 starting tree had 191. |

The [frozen development matrix](../p4/metrics.json) reproduced exactly. Its diagonal is 4 Proven, 4 Weak, 8 Unproven and 3 Contradicted. All off-diagonal and missing counts are zero. The P2 digest is `14a944fe26c23a68335635b1e77404291f8ad58711a19637f5269217db06b3a1`. The six reserved cases received byte-hash verification only.

## Self-review and limits

[Rule regressions](../../tests/rules/attribution.test.ts) exercise both revision conflicts, omitted references, oracle agreement and mismatch, direct returns, invalid or missing attempts, independence, partial summaries and replayed IDs. [CLI controls](../../tests/integration/replay.test.ts) exercise the corrected counterexample through explicit assessment and replay with distinct measured and stipulated provenance. The existing P5 tests check compatibility with both extraction modes.

Self-review identified an optional control conflict that could disappear from the overall status when an independent required example was proven. The required example retains credit and the report now marks the control inconclusive and the summary partial. Added and reran the control test. Reviewed the bounded scans (at most 16 tests per suite), strict input validation, lookup by exact operation, independent labels and cleanup. Rule version 1.0.0 identifies the approved decision policy. The Git revision distinguishes this corrected implementation. Static discovery, two repetitions and the trusted-fixture execution limit still apply.
