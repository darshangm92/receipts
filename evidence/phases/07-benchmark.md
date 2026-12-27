# P7 benchmark audit — acceptance withheld

The first run matched all 25 verdicts and 19 of 20 required case links. Three reserved claims missed their exact diagnostic. P7 requires agreement on all three dimensions. The [first score](../evaluation/history/run-0001/score.json) retains every discrepancy, confusion matrix, per-class denominator and rate. No P7 completion commit is warranted.

## First evaluation

| Partition   | Scenarios | Verdicts | Conditions | Mapping precision | Mapping recall | Correctly unmapped | Inconclusive decisions | Median / p95 scenario time |
| ----------- | --------: | -------: | ---------: | ----------------: | -------------: | -----------------: | ---------------------: | -------------------------- |
| Development |        18 |    19/19 |      19/19 |             15/15 |          15/15 |                  5 |                   5/19 | 1.40 ms / 10.51 s          |
| Reserved    |         6 |      6/6 |        3/6 |               4/4 |            4/5 |                  1 |                    2/6 | 0.76 ms / 1.01 ms          |
| Combined    |        24 |    25/25 |      22/25 |             19/19 |          19/20 |                  6 |                   7/25 | 0.95 ms / 10.31 s          |

All off-diagonal and missing cells were zero. The diagonal in Proven, Weak, Unproven, Contradicted order was 4/4/8/3 for development, 2/0/4/0 for reserved and 6/4/12/3 combined. Combined class false positives were 0/19, 0/21, 0/13 and 0/22 respectively. Class false negatives were 0/6, 0/4, 0/12 and 0/3. Incorrect Proven was 0/6 and incorrect Contradicted was 0/3. There were no reserved Weak or Contradicted predictions or labels. Their corresponding zero-denominator rates are N/A.

Each run performed two real Git comparisons and eight actual CPQ Vitest attempts. It detected the one confirmed positive and raised zero alarms on the one measured negative. Sixteen development scenarios and all six reserved scenarios used stipulated premises, including 50 stipulated attempt slots in total. The two timeout slots, four skips, four missing APIs, four crashes and two setup errors belong to these stipulated observations. The assessment driver completed 24/24 scenarios with zero failed, cancelled, timed-out or excluded evaluations. No missing decisions. The small overall median reflects the many in-memory cases. The [first timing samples](../evaluation/history/run-0001/predictions.json) preserve each scenario's elapsed time. The dependency tree was warm and each actual attempt started a fresh process.

The supplemental packet-framing control measured two real returns of 13 bytes on base and two of 14 on head for a 10-byte payload and a four-byte header. The fix was Proven. These were trusted native snapshot runs using a supported export signature, outside the Git and CPQ denominators. The offline mock matched its two expected spans and meanings, giving 2/2 precision and recall, F1 1, zero refusals and zero schema errors in one request. The benchmark's explicit and manually transcribed declarations supply no independent model extraction measurement. Live quality, token usage and billing are unavailable.

## Reserved discrepancies and exposure

| Finding                              | Expected                                           | Observed                              | Interpretation and disposition                                                                                                                                                                                |
| ------------------------------------ | -------------------------------------------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P7-L01 · Low · skip-1                | Unproven, `skipped`, link `skip/final`             | Unproven, `skip`, same link           | Vocabulary mismatch between the frozen oracle and runner outcome. The event and case agree. Preserve both spellings for independent review of an explicit versioned mapping.                                  |
| P7-M01 · Medium · duplicate-titles-1 | Unproven, `ambiguous-id`, no link                  | Unproven, `no-eligible-case`, no link | The input adapter records ambiguity in its transcription but the assessment receives no eligible candidates. The reason for the exclusion is lost.                                                            |
| P7-M02 · Medium · stale-1            | Unproven, `stale-evidence`, link `stale/stale-ten` | Unproven, `no-eligible-case`, no link | The revision exclusion correctly withholds credit. The declaration retains the named case, but the rule returns links only to observations. The evidence contract lacks a diagnostic link for the stale case. |

The [case adapter](../../eval/golden-prs/golden.ts) and [decision rule](../../packages/core/src/rules/attribution.ts) account for the latter two observations. Neither is evidence that stale runs should receive credit. All three remain open for corrective review. Preserve the original scores and obtain the owner's decision before changing the evidence contract, oracle or acceptance criterion.

The [freeze protocol](../evaluation/rules-freeze.md) and [file hashes](../evaluation/freeze.json) preceded exposure. The six reserved inputs were then read for manual [fact transcription](../evaluation/reserved-facts.json). Its SHA-256 was fixed at `a1466166b0f7a164f2a42d876db9da8f4473dc51243dae1b0fba7f60317d8315` before the first predictions and label read. The first run archived predictions before reading reserved labels. The rename control stipulates verified identity across a rename. It does not measure live rename handling. The injection control uses the frozen bounded arithmetic claim. Offline provider security is exercised separately. The six cases are exposed. Future unseen-set claims require replacement cases.

## Self-review

| P7 command                        | Exit | Recorded result                                                                                                               |
| --------------------------------- | ---: | ----------------------------------------------------------------------------------------------------------------------------- |
| `npm run eval:labels`             |    0 | Approved P2 digest and development labels verified. The scoring driver also validated both partitions and their combined IDs. |
| `npm run eval:golden`             |    1 | First evaluation retained as run-0001. Three exact expectation mismatches withheld acceptance.                                |
| `npm run eval:repeat -- --runs 3` |    1 | Runs 0002, 0003 and 0004 reproduced the entire first normalized result, including all three discrepancies.                    |
| `npm run test:security`           |    0 | 65/65 local controls.                                                                                                         |
| `npm run verify`                  |    0 | 321/321 tests across 21 files, formatting, lint, types, build, freeze and bundle checks.                                      |

The [repeat comparison](../evaluation/history/run-0004/repeat.json) records SHA-256 `e99ceb9a594c4630fcd616f660a2530bfa11d0520c0b874d7a677eb84b2a283e` for each run. An independent readback of the archived JSON reproduced that digest and confirmed identical mismatch rows in all four scores. All 47 files in the pre-exposure freeze manifest still matched. The reserved skip overlaps the development partial-skip control in subject, but isolates one skipped claim. The stale case uses the familiar ten-unit defect and changes the revision provenance. No duplicate normalized premise-and-claim set was detected.

Codex, GPT-6 family, builder self-review. Review covered score denominators, missing predictions, linked cases, non-CPQ observations, replay content, bounded execution, compatibility and archive retention. Focused development tests exercised a false strong verdict, a lost link, missing decisions and zero denominators. The scorer uses exact condition and set equality. Evidence generated as expanded JSON keeps that formatting through a scoped Prettier configuration. No rules, score definitions, thresholds or reserved expectations were adjusted following the first evaluation.

The [P6 checkpoint](06-action.md) is the last successful phase commit. P5-M03 remains open under the existing offline risk acceptance. P8, external publication and hosted verification did not start.
