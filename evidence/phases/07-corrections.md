# P7 corrective implementation

The owner authorized correction of P7-L01, P7-M01 and P7-M02 after the original reserved results were exposed. The [original audit](07-benchmark.md) and [first score](../evaluation/history/run-0001/score.json) remain the first evaluation. The [corrective score](../evaluation/corrective/history/run-0001/score.json) evaluates the same cases with the same labels, scoring definitions, transcription and acceptance criteria.

| Finding         | Correction                                                                                                                                  | Evidence credit                                        |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| P7-L01 · Low    | A skipped named test reports `skipped`. Its raw runner event remains `skip`; mixed pass/skip retains `partial-skip`.                        | Unproven. The skip is an operational event.            |
| P7-M01 · Medium | The premise adapter passes the unresolved identity to the assessment for the affected claim. The decision reports `ambiguous-id`.           | Unproven, zero selected cases and zero evidence IDs.   |
| P7-M02 · Medium | The decision reports `stale-evidence` and retains the declared case as a diagnostic link. The CLI shows that the linked evidence was stale. | Unproven, zero current attempts and zero evidence IDs. |

The assessment accepts an optional, bounded exclusion per claim. The schema requires a known claim, a valid exclusion kind, and unique, declared case IDs for a stale exclusion. A stale exclusion cannot coexist with a submitted test for that case. An ambiguous named claim cannot carry a resolved reference. The corrected decisions carry diagnostic rule version 1.0.1. Historical skip receipts still undergo full replay validation. Reassessing new declarations retains exclusions only for matching declarations. The Action bundle was rebuilt from the shared rules. The hosted workflow and publisher policies are still those from P6.

## Benchmark evidence

| Partition        | Verdicts | Conditions | Case links (correct / predicted / expected) |
| ---------------- | -------: | ---------: | ------------------------------------------: |
| Development      |    19/19 |      19/19 |                                    15/15/15 |
| Exposed reserved |      6/6 |        6/6 |                                       5/5/5 |
| Combined         |    25/25 |      25/25 |                                    20/20/20 |

The [structured comparison](../evaluation/corrective/comparison.json) covers complete normalized records. All 21 other scenarios and both supplemental results matched exactly. All verdicts, observation events, evidence IDs and statuses matched the originals on the three affected scenarios. The only other differences are the corrected reasons, their rule version, the two exclusion records and the stale case link. Correctly unmapped claims remain six. Incorrect strong decisions remain 0/6 Proven and 0/3 Contradicted. Each evaluation measured two Git comparisons and eight actual CPQ Vitest attempts. The other 22 cases used stipulated premises.

The [18 original evidence hashes](../evaluation/corrective/original-files.json) include all four original runs and the original normalized output. All 47 original freeze entries matched before editing. The [original driver source](../evaluation/corrective/original-golden.ts.txt) is archived because it was still uncommitted at the start of this correction. Its original core and CLI dependencies are available at P6 commit `5be13cb9b84b1eb8309812b08db6001285aeae6f`. The corrective driver writes to a separate history. The [corrective freeze](../evaluation/corrective/freeze.json) has SHA-256 `571596db164259880aed6e97574ae1d2ab0c0b9a8fc8dd1ac97c1754a97a1cf2`. The original and corrective digests identify distinct evaluations of an exposed set.

## Review and reproduction

Run `npm run eval:labels`, `npm run test:rules`, `npm run eval:golden`, `npm run eval:repeat -- --runs 3`, `npm run test:security` and `npm run verify` from the repository root with Node 24 and npm 11. Further evaluations append to the corrective history. The [focused tests](../../tests/rules/diagnostics.test.ts) cover skip and partial skip, exclusion propagation, independent claims, validation and tampered historical receipts. The [CLI integration test](../../tests/integration/replay.test.ts) exercises diagnostic rendering and replacement declarations.

Codex (GPT-6 family, effort unavailable) performed builder self-review. The first focused test run reproduced four failures across the three findings. Reviewed schema bounds and cross-record constraints, absence of stale attempt credit, compatibility with P4/P5, bundle freshness, immutability of the previous evidence and normalized equality. P5-M03 retains its accepted offline status. Joint independent P6/P7 review and owner sign-off are pending. Hosted Linux execution and actual GitHub publication remain P9 work.

## Verification results

The corrective golden command and all three [repeats](../evaluation/corrective/history/run-0004/repeat.json) exited 0. Each produced normalized SHA-256 `d0d1d291550a23cfbbc901f5852c4a243889833c5f1f36da7daeb00f3b578ff2`. Rules passed 68/68, Action 9/9, security 65/65, extraction 94/94 and CLI replay 7/7. Build and bundle freshness exited 0. The rebuilt bundle SHA-256 is `90d587bd5d832db26acf92f6948ac4ac9931382bda816c3318aeda975afd8dd2`. The P2 verifier confirmed the original digest.

The first aggregate run overlapped a benchmark run. Five cleanup assertions observed changing shared scratch directory listings and failed. Once the benchmark finished, the same `npm run verify` exited 0 with 338/338 tests across 22 files, including the 17 new tests. Formatting, lint, strict types, build, freeze and bundle drift checks passed.

Verified local P7 implementation commit `030f49e7bfd39528cad0958f845a72dc584b1bfe`. Joint review starts from P6 `5be13cb9b84b1eb8309812b08db6001285aeae6f` and this P7 commit.
