# Receipts

AI agents say the tests pass. Receipts makes them show it.

Receipts is a regression-first GitHub Action project that evaluates whether
pull request claims are supported by reproducible test evidence. The initial
target is TypeScript and Vitest with a CPQ-inspired pricing demonstration.

## How Receipts checks a claim

The CLI and GitHub Action run the same test twice on the merge base and twice on the PR head. In the [ten-unit example](https://github.com/darshangm92/receipts/pull/3#issuecomment-8217377308), the test expects 90,000 paise. Both runs return 100,000 before the fix and 90,000 afterward.

![Receipts architecture. The CLI saves local reports. On GitHub, an isolated evaluator sends observations to a separate reporter that recomputes the verdict before commenting. Only reviewed receipts reach the dashboard.](docs/architecture.svg)

[View the full-size diagram](docs/architecture.svg) · [Explore the receipt](https://darshangm92.github.io/receipts/#/receipts/hosted-boundary/claim-1)

## Current development

The [local corrective candidate](evidence/phases/full-review-corrections.md) addresses four independent review findings. Independent retesting passed for `1934cef` and the owner accepted the local corrections, S1 and S2. [Corrected hosted results](evidence/release/corrected-01/RESULTS.md) cover PRs #3 and #4, including paired reruns. The [public dashboard](https://darshangm92.github.io/receipts/) shows both corrected receipts. Try ten units for a Proven fix and eleven for a Contradicted detection claim. The coverage and mutation pilots use local fixtures.

The owner accepted [P10](evidence/release/handoff.md#p10-acceptance) after independent verification of `7ab3a4f`. Reproduce the [supplied bundle](evidence/release/judge-guide.md#supplied-bundle) using its separate handoff and checksum, or follow the [conditional public checkout](evidence/release/judge-guide.md#conditional-public-checkout) for the same revision. The [historical dashboard](evidence/release/hosted-verification.md) verified at `e1073cd` contained the two real PR comparisons. The [Codex Evidence Pack](evidence/release/codex-evidence-pack.md) records measured results, stage mapping and organizer questions.

The quote calculator links to local and hosted receipts. The ten-unit test catches the old defect. The eleven-unit test passes even with the defect. See [PLAN.md](PLAN.md)
for the approved roadmap, [AGENTS.md](AGENTS.md) for repository instructions and
[PROGRESS.md](PROGRESS.md) for verified progress.

## Quote calculator and receipt history

After `npm ci`, run `npm run dev:cpq` for the calculator at http://127.0.0.1:5173/ or `npm run dev:dashboard` for history at http://127.0.0.1:5174/. Both entry points share navigation. Select 10 or 11 units and inspect the linked claim. Open **Source and reproduction** for the selected Vitest source, observations, historical rule and CLI command. The calculator uses the fixture functions and looks up saved evidence. Nine units have no recorded regression receipt.

The ledger includes two hosted PRs, two measured local demonstrations and one synthetic example with stipulated head outcomes. Search by claim, case or quantity and combine provenance and verdict filters. Counts reflect matching claims and distinct receipts. The public index and digest-named records are checked against the reviewed P3/P4 and corrected Gate C originals at build time. The browser validates each record and its digest before displaying stored decisions. An invalid record blocks the ledger until recovery.

```sh
npx --no-install playwright install chromium
npm run build:dashboard
npm run test:ledger
npm run test:e2e
```

Playwright serves `apps/dashboard/dist` at `/receipts/` and checks refresh-safe fragment links such as `/receipts/#/receipts/boundary/boundary-1`. The manual Pages workflow builds and deploys a selected protected-main commit. See the [local browser evidence](evidence/phases/08-dashboard.md).

## Selected-test diff coverage

Run `npm run test:coverage` and `npm run demo -- coverage-gap` after installation. In the local dashboard open **Receipt history → Explore the coverage gap demo** or visit [the drill-down](http://127.0.0.1:5174/#/coverage-gap). The deployed P10 dashboard is unchanged.

The ten-unit regression is Proven. With an additional wholesale tier and a new freight module, the same test exercises **2/4 changed executable lines** and **2/6 branch arms**. The broader control exercises 4/4 lines. Toggle the diff to see the two misses. Only the selected test contributes to the primary result.

This trusted local fixture uses separate head processes, Vitest V8 4.1.12 and v3 maps. Count distinct remapped statement starts by path and line. Unknown locations make the result partial, a failed run makes it unavailable, and zero executable lines with complete information gives N/A. The collector checks generated code and ordered mappings together, then validates raw counts against the reviewed functions and calls. Each group records its ordered test hashes. If only branch data is unreliable, the receipt keeps verified lines, marks the result partial and withholds the branch score. S1 adds no Action execution or verdict rule.

Run `npm run replay -- evidence/s1/receipt.json` to inspect recorded coverage without rerunning the tests. Each group's known lines and arms must agree with its pinned calls. For example, the ten-unit and fifty-unit tests together must take both paths through the wholesale condition, even if the separate selected run timed out. Missing data stays unknown. The dashboard announces unavailable measurements and separates known misses from unknown lines.

Replacement claims receive regression evidence only. P3 and P4 still report optional checks as not run. See the [final corrections and independent retest steps](evidence/phases/s1-final-corrections.md), [archive compatibility](evidence/phases/s1-corrections.md), [original pilot](evidence/phases/s1-diff-coverage.md) and [structural schema](evidence/s1/receipt.schema.json). The owner accepted this local pilot after the combined corrective retest.

## Can a test run a line and miss a bug?

Open **Receipt history → Inspect a surviving mutation** on the [local dashboard](http://127.0.0.1:5174/#/surviving-mutant). Changing `quantity >= 50` to `quantity > 50` leaves the price at ten unchanged. The selected test runs the altered comparison twice and passes twice. Toggle the separate wholesale test. At exactly fifty units it catches the missing discount, with 450000 paise charged instead of 425000.

Run `npm run test:mutation` for focused checks. Either `npm run mutate:cpq` or `npm run demo -- surviving-mutant` starts a fresh campaign. Run `npm run replay -- evidence/s2/receipt.json` to inspect the [recording](evidence/s2/receipt.json) without executing tests. Replacement claims receive regression evidence only.

The selected test killed five changes and missed three that it exercised, for a **5/8 score**. Four freight mutations were never reached. Completion was **8/12**. The separate fifty-unit test killed six and missed six, with 12/12 completion. Only repeated, attributable assertion failures earn kill credit. The ten-unit verdict remains Proven.

This local StrykerJS pilot covers three changed comparisons in the pinned TypeScript fixture. Each campaign is limited to 20 distinct mutants and five additional minutes. The current inventory contains 12. See the [oracle](evidence/s2/oracle.md), [schema](evidence/s2/receipt.schema.json) and [verification and limitations](evidence/phases/s2-diff-mutation.md). The owner accepted this local pilot after the combined corrective retest.

## GitHub Action

The [Action consumer example](examples/action/README.md) describes the Node 24 evaluator, separate default-branch reporter, supported paths and required repository variables. Build with `npm run build:action`. Run `npm run test:action`, `npm run test:security` and `npm run check:bundle` for the local integration, adversarial controls and reproducibility check. The [P6 record](evidence/phases/06-action.md) identifies simulated, measured and outstanding hosted checks.

The evaluator and reporter now prove a unique merge base from bounded Git commit metadata and bind trees to those commits. An incomplete or ambiguous comparison stops evaluation. Detection v1.1.0 checks the exact direct assertion against the reviewed exclusive-tier seed and inclusive price. Only ten units changes from 100000 to 90000 paise. An eleven-unit test expecting 99000 passes on the seed and contradicts the claimed detection. Expecting 110000 at eleven or 1 at ten leaves detection Unproven even if a proposed change makes it pass.

## Frozen benchmark

Use accepted revision `030f49e7bfd39528cad0958f845a72dc584b1bfe` in a separate checkout for historical benchmark reproduction. P8 changes the installation lock and local fixture reader. The runner checks the current root lock and uses the original [comparison lock bytes](evidence/p3/fixture-lock.json.txt) for the two trusted snapshots. The published P3 receipt digests remain valid.

`npm run eval:labels` verifies the P2 commitment. `npm run eval:golden` records a new corrective evaluation and `npm run eval:repeat -- --runs 3` compares three new runs with the first corrective result. Results append to `evidence/evaluation/corrective/history/`. The [original evaluation](evidence/phases/07-benchmark.md) preserves the first three diagnostic discrepancies. The [corrective report](evidence/phases/07-corrections.md) records their resolution on the exposed cases.

## Local setup

Use Node.js 24 and npm 11. Run from the repository root:

```sh
npm ci
npm run verify
```

PowerShell users can substitute `npm.cmd` for `npm` if required by their
execution policy. Repository text checks out as LF, including on Windows with autocrlf enabled. The runtime check accepts canonical Node 24 release triples without leading zeroes. Use `npm ci` to recover a stale installed tree. The lockfile pins dependencies. Install lifecycle scripts
are disabled by default. Review any future package-specific script requirement
before enabling it.

| Command                | Purpose                                          |
| ---------------------- | ------------------------------------------------ |
| `npm run check:node`   | Validate the runtime                             |
| `npm run format:check` | Check project formatting                         |
| `npm run format`       | Apply project formatting                         |
| `npm run lint`         | Check TypeScript and JavaScript                  |
| `npm run typecheck`    | Strict TypeScript validation                     |
| `npm test`             | Run Vitest                                       |
| `npm run build`        | Compile scripts, fixture, core and CLI           |
| `npm run verify`       | Run all local checks, including the label freeze |

Run the P2 controls from the repository root:

- `npm run test:cpq` checks integer pricing boundaries and invalid inputs.
- `npm run test:scenarios` builds trusted disposable snapshots and executes the same selected assertion against base and head.
- `npm run eval:labels` checks the frozen data digest and development mappings.

Use a canonical Windows checkout for aggregate checks and retain the P2 Git objects locally. Standalone checks support directory aliases. See the [four business oracles](fixtures/mini-cpq/ORACLES.md), [benchmark protocol](eval/golden-prs/README.md), [reference runs](evidence/phases/02-oracles.md) and [review corrections](evidence/phases/02-corrections.md).

## First local receipt

Run from a trusted checkout with Git and a clean dependency install.

```sh
npm run test:contracts
npm run test:integration
npm run demo -- boundary
npm run demo -- already-green
```

Each demo accepts exactly one fixture name. It prints Markdown and saves `receipt.json` and `receipt.md` under a new `.receipts/reports/run-*` directory. A completed contradiction is advisory and exits 0. Invalid input, missing evidence, a timeout or failed cleanup exits 1. See the [boundary receipt](evidence/p3/boundary/receipt.md), [already-green receipt](evidence/p3/already-green/receipt.md), [structural schema](evidence/p3/receipt.schema.json) and [phase record](evidence/phases/03-local-receipt.md).

The evaluator creates a private local fixture repository per invocation. It checks the selected test blob and protected files around each of four detached worktree runs. Each attempt has a fresh Vitest process and a 30-second limit. Commit IDs and timings vary between runs. The test and production hashes are stable. The archived JSON includes the overlay manifest and evidence IDs. Use `parseReceipt` in `packages/core/src/contracts/receipt.ts` for cross-record checks and verdict recomputation.

Keep native runs limited to the two reviewed P3 fixtures and the pinned S1 and S2 demonstrations. The evaluator trusts the host and installed tools. Worktrees and Node permissions do not isolate untrusted code. No GitHub execution, public reporting or model calls are part of P3.

## Assess claims locally

```sh
npm run test:rules
npm run test:cpq
npm run test:integration
npm run eval:dev
npm run replay -- evidence/p4/mixed/receipt.json
npm run assess -- evidence/p3/boundary/receipt.json evidence/p4/claims.json
npm run verify
```

The development command verifies the P2 freeze, runs the two pinned comparisons again and evaluates 16 stipulated scenarios. Each run saves a development report and one receipt per scenario under a fresh `.receipts/reports/run-*` directory. The score includes verdicts, failure classes and case links. A mismatch exits nonzero. Routine verification runs the tests and checks the freeze. Run the development evaluation separately.

Use `replay` to validate and recompute an advisory without executing the submitted text. Use `assess` to apply new [explicit declarations](evidence/p4/claims.json) to a validated receipt. The example establishes the ten-unit fix and leaves detection by the absent eleven-unit test Unproven. Both commands accept repository-relative paths under `evidence/` or `.receipts/reports/` with forward slashes and filenames `receipt.json` and `claims.json`. Keep private inputs in ignored scratch space. A replay checks the recorded source profile, exact operand feasibility and evidence links. The recorded producer and disposable revision IDs remain unauthenticated. Use a fresh demo to observe execution. Stipulated data stays synthetic. Replacement declarations receive a new regression assessment with recorded optional measurements withheld.

The [explicit schema](packages/core/src/claims/explicit.ts) binds each atomic declaration to exact title or body offsets (zero-based UTF-16, end exclusive). Provide candidate case IDs and bounded examples with the exported target, arguments and expected return. Separate optional controls can contribute partial support for a fix. Split independent statements. Mark incomplete extraction with `complete: false`. Authors supply these annotations. The parser cannot verify their meaning against free-form prose.

Integrity checks compare eligible calls to the same target with identical typed arguments across the assessment, including cases omitted from a declaration. A repeatable direct head result can contradict a fix or feature even when the assertion expects another value. Positive regression proof still requires the referenced assertion and matching oracle.

Discovery accepts one static Vitest case per file in the fixture syntax, with a direct named import, literal arguments and a single `toBe`. Dynamic cases, shared setup, mocks, wrappers and ambiguous changes cannot establish a result. The native runner remains restricted to the two pinned tests. Stipulated examples exercise rules offline. A well-formed receipt alone cannot authenticate its source. See the [P4 evidence](evidence/phases/04-attribution.md) for the decision traces, score and limits.

## Extract and replay claims offline

```sh
npm run test:extraction
npm run eval:extraction:mock
npm run eval:extraction:mock -- --replay evidence/p5/source.json evidence/p5/recording.json evidence/p3/boundary/receipt.json
```

The mock command prints a JSON report with the extraction mode, validated claims, assessment and Markdown. It uses a fixed [source](evidence/p5/source.json), [recording](evidence/p5/recording.json) and the archived ten-unit observations. Replay checks the SHA-256 digest of the exact title and body, validates the recorded proposals again and recomputes decisions from the supplied receipt. Use the same path rules as `assess` with filenames `source.json`, `recording.json` and `receipt.json`. Keep private files under ignored scratch space. A digest detects changed text but cannot authenticate its author.

Each proposal must match a whole line and a case ID in the selected receipt. The supported forms include “Fix the price for 10 units to 90000 paise in test boundary/ten.” and “Test boundary/ten passes.” See the [proposal schema](evidence/p5/proposals.schema.json) and [phase evidence](evidence/phases/05-extraction.md) for the supported grammar. Missing lines produce a partial assessment. Proposals inside recognized Markdown fences or block quotations are rejected. Partial reports warn that surrounding prose can quote or negate an otherwise valid line. An invalid proposal rejects the batch, and an unavailable assessment exits 1. Use `npm run assess` for explicit declarations outside these forms.

The optional OpenAI adapter requires a caller-supplied transport, pinned model and key. It sends one bounded text request. The adapter checks reported usage against the 2048-token output budget. A dated rate table enables a USD estimate for valid usage attributed to the requested model, including refusals and rejected outputs. The CLI and verification scripts use offline inputs only. Live testing requires separate approval of the provider, data, secure credentials and spending cap.

The repository disables npm's update notifier. After building with the existing installation, run `node scripts/check-extraction-offline.mjs` on Windows to repeat the cold-cache check. It runs the documented extraction tests, mock and replay with fresh disposable caches and verifies source and compiled output. Positive controls exercise the Node network guard before the measurements.

For reported zero output tokens, the adapter and shared provider boundary reject nonempty returned text and withhold the estimate. An empty incomplete response can still account for input tokens. [Offline regression and historical reproduction](evidence/phases/05-m03.md).

## Verify the hosted demonstrations

Run `npm run verify:hosted` and `npm run verify:pages` with the approved repository, reviewed attempt and deployment records, and read-only credentials. Missing evidence fails the checks. Historical capture and signed-out checks are described in the [hosted verification record](evidence/release/hosted-verification.md).

## License

Receipts is available under the [MIT License](LICENSE). Bundled third-party code retains its own notices. See [Zod](packages/action/ZOD-LICENSE.txt) and the [dashboard dependencies](apps/dashboard/public/third-party.txt).

Gate C uses [corrected hosted verification](evidence/release/corrected-01/README.md). `npm run verify:hosted` requires the separate corrected policy and both complete pairs. The [Gate D recovery](evidence/release/corrected-01/RECOVERY.md) verified deployment 8962065284 at `b50e94f`. Use `npm run verify:pages` with the [corrected deployment record](evidence/release/corrected-01/pages.json). Keep the [first failure](evidence/release/corrected-01/PAGES.md), the [archived P9 ledger](evidence/release/historical-ledger/index.json) and both hosted pairs intact. Any further dispatch requires separate approval.
