# P5 · Source-linked extraction

Local PASS on 26 December 2026. The owner requested “Start Building Phase 5” at P4 commit `8b5394fbf5bf9f6df9126c55ad72265b382c37ca`. The local P4 review was still pending. Codex (GPT-6 family, exact variant and effort unavailable) used the active session for implementation, simulated provider requests, regression verification and a separate self-review. Independent review remains pending.

## Reproduction

Run from the root on Windows x64 with Node 24.15.0 and npm 11.12.1. The locked dependencies were already installed.

| Command                                                                                                                         | Result                                                                                                                                                    |
| ------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run test:extraction`                                                                                                       | 54/54 tests in two files. Fetch guard recorded zero calls. The OpenAI adapter used injected simulated transports.                                         |
| `npm run eval:extraction:mock`                                                                                                  | Two accepted claims. The complete JSON matched the saved report.                                                                                          |
| `npm run eval:extraction:mock -- --replay evidence/p5/source.json evidence/p5/recording.json evidence/p3/boundary/receipt.json` | Same decisions with replay provenance.                                                                                                                    |
| `npm run assess -- evidence/p3/boundary/receipt.json evidence/p4/claims.json`                                                   | Ten-unit fix Proven. Missing eleven-unit detection Unproven.                                                                                              |
| `npm run verify`                                                                                                                | Format, lint, strict types, build, 191/191 tests across 16 files and freeze verification passed. Six reserved cases stayed hash-only.                     |
| `npm run eval:dev`                                                                                                              | 18 scenarios, 19/19 verdicts, 19/19 conditions, 15/15 links, five unmapped claims and zero mismatches. Two local comparisons and 16 stipulated scenarios. |

The compiled mock and replay also ran with global fetch and Node socket connect replaced by throwing counters. Zero calls. The mock matched the saved report by deep equality and the decisions matched across modes.

## Evidence and scope

The [source](../p5/source.json) and [recording](../p5/recording.json) are synthetic. The [report](../p5/report.json) uses the four observations from the [P3 boundary receipt](../p3/boundary/receipt.json). Both base attempts returned 100000 paise and both head attempts returned 90000. The title span [0, 63) proposes a fix. The body span [0, 83) proposes detection. Each links to `boundary/ten` and the same four evidence IDs. The two Proven decisions cover one input and one test.

The provider proposes whole lines with UTF-16 offsets, type, one case ID and a typed example. Local validation reconstructs the exact sentence from the fields and checks source, selected IDs, target and argument tuple. Claim IDs and completeness are assigned locally. Unknown lines leave a partial assessment. An invalid proposal rejects the batch. Zero accepted claims yield unavailable. The digest binds the recording to the text, and replay independently validates the supplied receipt. The new text is a reassessment of archived observations.

Supported forms use a single line per claim. Use `Fix`, `Add` or `Refactor` for a fix, feature or refactor.

- `Fix the price for 10 units to 90000 paise in test boundary/ten.`
- `Add bundleDiscount(true, false) to return 0 in test bundle/both.`
- `Refactor roundedTotal(2, 5) to return 9 in test rounding/half.`
- `Test boundary/ten detects the old defect for quantityTotal(10) with expected 90000.`
- `Test boundary/ten passes.`

The price wording covers quantityTotal. The function form also supports combinedTotal. Arbitrary prose, multi-case claims and documentation require explicit declarations or manual review. A matching line inside quoted or adversarial text can still be a misleading statement. The rules determine support for the literal example. Two attempts leave residual flake risk.

The [schema](../p5/proposals.schema.json) and [adapter](../../packages/cli/src/openai.ts) use the [Structured Outputs guide](https://developers.openai.com/api/docs/guides/structured-outputs). One request carries title and body only, with no tools, redirects or retries. Limits are 256 title and 8192 body UTF-16 units, 16 claims, 240 units per excerpt, 2048 output tokens, 32 KiB response and a default 10-second timeout. The adapter accepts a single assistant message from the configured model. It projects transport metadata separately and strictly validates the claim payload. Invalid content, refusal, incomplete output, missing credentials, rate limits and transport failures produce bounded codes. Raw provider messages stay out of reports.

The optional estimate uses uncached input, cached input and output tokens at caller-supplied USD rates per million for the model and pricing date. Tests use fictional prices and check accounting on refusals and incomplete output. Mock and replay have null usage and cost. No live requests or charges occurred. Provider compatibility, actual billing and live quality remain unmeasured.

## Self-review and corrections

| Severity and location                            | Impact and correction                                                                                                                                           | Retest                                                                |
| ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Medium · `claims/proposals.ts`                   | Initial tuple export used positional array schemas and oneOf. The provider schema now uses a uniform argument array, version enum and local exact tuple checks. | Schema equality, request inspection and wrong-tuple rejection passed. |
| Medium · `cli/src/extraction.ts`                 | The first nested assessment inherited explicit provenance. Both layers now record the actual mode.                                                              | Mock and replay provenance checks passed.                             |
| Low · `tests/contracts/` and `cli/src/replay.ts` | Four lint findings and one formatting failure blocked verification. Removed unchecked fixture assertions and unused parameters, then formatted the entry point. | Full verification passed.                                             |

Self-review covered source integrity, schema closure, request limits, error handling, evidence attribution, runtime, tests, regressions and documentation. No blocking local findings remain. Resolve the implementation SHA with `git log -1 --format=%H --diff-filter=A -- evidence/phases/05-extraction.md`. Next is independent review and owner approval for P6. Live extraction, hosted checks, remote changes, publication, deployment and submission require separate authorization.
