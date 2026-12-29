# S1 final corrections and independent retest

**Local builder checks passed. Independent acceptance is pending.** The ten-unit test still catches the original price error. It misses the wholesale assignment and freight. The reader now rejects records that contradict either successful test group, even if the arithmetic looks right.

Started 29 December 2026 at 17:44:32 +05:30 on `feat/s1-diff-coverage`, from `9d880cd086fb4813644390ffd10b3ca1c73783f0`, child of `187b672c4ead417ae6177b63429ee0ab1393b04a`. Main `a99b0ebba2f869dd27169cbd8b4dd1912c2ca9b6` includes P10 `7ab3a4f136ae8852b4339eb676f2776f06f3854d`. Codex GPT-6 builder self-review. Exact variant, effort and token usage unavailable. Windows x64, Node 24.15.0, npm 11.12.1, TypeScript 5.9.3, Vitest and coverage-v8 4.1.12. No dependency or lock change. The [prior corrections](s1-corrections.md) and owner's local `docs/S1/INDEPENDENT_RETEST-9d880cd.md` document the failed retest. H01–H03, M01, M03 and L01 were independently closed there.

## Findings and fixes

**RH01 · High · residual M02.** At the starting revision, `packages/core/src/evidence/coverage/contract.ts` lines 143–171 and 191–200 prohibited some extra hits but allowed missing mandatory execution. Inclusion could compare only available arms. Starting with the pinned [receipt](../s1/receipt.json), preserve identities and recompute all totals after each change. The following injected cases passed parsing and Markdown before correction.

| Edit                                                                     | Previously accepted              |
| ------------------------------------------------------------------------ | -------------------------------- |
| Selected pricing L7 miss with both flags false, L8 still hit             | Complete 1/4, 1/6                |
| Suppress both initializers or both conditions and assignments            | Selected 1/4, broader 3/4 or 2/4 |
| All executable lines missed with all flags false                         | Both complete 0/4, 0/6           |
| Broader L8 flags [true,false] with selected timeout or pricing arm loss  | Broader complete 4/4, 3/6        |
| Selected timeout, broader pricing arms unavailable, L8 missed and L9 hit | Broader partial 3/4              |
| Broader freight L3 missed with no arms exercised                         | Broader complete 3/4, 3/6        |

The new `diff-coverage-integrity.test.ts` RH01 filter failed 19 checks before the fix. Fifteen parser cases and one CLI case admitted contradictions. Three existing rejections lacked the specific diagnostic. All 19 passed after correction. The full suite includes the 73 unrelated tests filtered out of this file during development.

`profile.ts` now names the decisions and conditional assignment in the reviewed hunks. The reader uses the same call bounds as `counters.ts`. The pinned selected test calls pricing at 10. The additional passing test calls pricing and freight at 50 and asserts 425000 and 0 paise. Initialization and condition run on every successful pricing call. Only the true wholesale path reaches L9. The raw checks also conserve entries, throws and returns. Known line states and every available flag must agree in **both directions**, separately for each group. Unknowns remain unknown. No provider values are filled in. Structural schema unchanged, with additional runtime checks. Parser and Markdown report `INFEASIBLE_COVERAGE`. CLI replay returns 1 and `INVALID_RECEIPT` without an assessment.

The former equality test at line 350 copied the entire selected result over broader, which would erase wholesale execution. A negative control now rejects that copy. The positive equality control retains the genuinely identical L7 observation and arms in each group while freight and L8–9 are unknown. Separate timeouts and equal unavailable groups remain valid.

**RL01 · Low.** At `package.json` lines 29–30, default Prettier also read the Git ignore rule for coverage output. All seven source files were ignored despite the formatter negation. Both npm commands now select `.prettierignore` explicitly. Its output, local, owner-document and immutable-data exclusions stand alone. `tests/integration/diff-coverage-format.test.ts` checks both commands and actual file information. Prettier 3.10.3 with the explicit path, ESLint and TypeScript each included 7/7. In the disposable clone an unformatted declaration appended to `contract.ts` caused ordinary `npm run format:check` to exit 1 naming only that file. Restored reviewed source and checked bytes. The owner's Git ignore edit is unchanged.

**RL02 · Low.** In `apps/dashboard/src/Coverage.tsx` lines 47–49 and 69–75 the old heading subtracted hits from a zero known denominator. On toggling back it announced “0 missed” with four unknowns. At 320 px the final letter of “unavailable” wrapped alone. The polite atomic heading now reports availability or known misses and unknowns. The score omits 0/0. `style.css` lets coverage columns stack. Branch loss stays explicit. Four `visual.spec.ts` cases substitute synthetic samples in the preview response only. No archived or deployed data changed.

## Genuine measurements

`npm run demo -- coverage-gap` produced a fresh head `f2ffe2675c3a1aaef92981571d76fb3af8bb2aff` and base tip and merge base `1ae7c1ac36a166615431ee764c00bf67cea79dc1`. At 10 units, expected 90000 paise, base 100000 twice and head 90000 twice. **Proven** under `direct-regression@1.0.0`. Mutation not run. Separate real V8 processes produced these ordered true/false counts, checked before Boolean reduction.

| Source         | Selected       | Broader         |
| -------------- | -------------- | --------------- |
| pricing L7     | hit [1,0]      | hit [2,0]       |
| pricing L8     | hit [0,1]      | hit [1,1]       |
| pricing L9     | miss           | hit             |
| freight L3     | miss [0,0]     | hit [1,0]       |
| Lines and arms | 2/4 (50%), 2/6 | 4/4 (100%), 4/6 |

Each group matched the reviewed archive, excluding pricing 6 and 10 and freight 1, 2 and 4, one deleted line and zero unknown. Both real generated-row 9/11 redirect controls still produced misleading raw L9 counts (1 selected, 2 broader). Transform identity rejected the pricing map, leaving L9 unknown and results partial. These controls test the pinned provider and sources only.

## Local verification and builder review

Run from a clean non-shallow checkout of the corrective SHA. Use `npm ci` with the repository's disabled install scripts. Offline runs used `--offline --no-audit --no-fund` with the existing cache. Overlapping counts below are separate observations. All completed commands in the table exited 0.

| Command                                                                    | Result                                                                                                                                                                                                         |
| -------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run test:coverage`, `npm run demo -- coverage-gap`                    | 122/122 and the measurement above                                                                                                                                                                              |
| `npm run test:contracts`, `npm run test:integration`, `npm run test:rules` | 110/110, 145/145, 68/68                                                                                                                                                                                        |
| `npm run test:security`, `npm run test:action`, `npm run check:bundle`     | 92/92, 9/9, byte match                                                                                                                                                                                         |
| `npm run test:ledger`, `npm run build:dashboard`, `npm run test:e2e`       | 51/51, five reviewed records and assets checked, 23/23 Chromium in 27.2 s                                                                                                                                      |
| `npm run verify`                                                           | 616/616 across 30 files, 63.65 s overall. Formatting, lint, strict types, builds, 18 development scenarios, 19 expectations, six reserved hashes and bundle passed                                             |
| `npm run verify:release -- --local`                                        | Detached executable rehearsal in a disposable full clone at `eac3cb0ff1d8cc4be61dc8d0fdb055c6f0703e97`, 173 packages, 272 tracked files. Verified source bundle and two P3 results with four observations each |

**Replay.** Run `npm run replay -- evidence/<case>/receipt.json` for `s1`, `p3/boundary`, `p3/already-green` and `p4/mixed`. Observed priorities Proven, Proven, Contradicted and Contradicted. Only S1 reported recorded coverage. Run `npm run assess -- evidence/<case>/receipt.json evidence/p4/claims.json` for `p3/boundary` and `s1`. Ten Proven, eleven Unproven, no transfer. Exact legacy Git bytes from `187b672:evidence/s1/receipt.json` migrated and replayed with 2 and 4 hits. Whitespace, reserialization, edits and oversized input failed. Current archive SHA-256 `a311900b9907a1973ca0e52e4e70bbb05ca0d7bb4b2c98c8b0ab91787787bc17` unchanged.

**Adversarial self-review.** Independently enumerated all 1,024 combinations of four complete line flags and six arms per group with the peer intact and totals recomputed. Exactly one passed per group, matching the source oracle. Nine saved contradictions including copied files failed in parser, Markdown and replay. Four partial or unavailable controls passed. Matrix tests isolate peer loss, false and true arm suppression, partial omissions, missing maps, invalid counters, unknown-to-miss and exclusion attempts. Verified group substitution, source identity, version, extra field, denominator, legacy and size defenses. Blank/comment, deletion and unchanged rename controls retain N/A. A zero-executable diff cannot represent the fixed dashboard example. The dashboard uses the same parser and pinned build digest. No reported measurement authenticates an arbitrary writer or proves exhaustive testing.

**Browser review.** At 320, 375, 768 and 1280 px inspected screenshots and checked responsive width, source wrapping, visible focus, Tab, Space, polite updates, stable Proven and configured axe rules. Selected or broader timeouts, both unavailable, missing freight maps and branch loss keep uncertainty visible. The initial four synthetic checks failed at `visual.spec.ts:113` because the test assumed focus starts on main after a direct load. Low, harness only. Added assertions for all header links before the history link and checkbox. All 23 then passed with zero unexpected, skipped or flaky results. No full Vitest suite skips. No manual screen-reader or hosted verification.

**Historical P7 only.** Separate non-shallow `030f49e7bfd39528cad0958f845a72dc584b1bfe`, lock SHA-256 `54576dcb2496211e1e1581c856a26ea6ed2b9bc427875e40de83d26d249bcabe`. Initial cache EPERM (−4048), identical install succeeded with scoped cache access, 144 packages. One `npm run eval:golden`, run 0005 started 2026-12-29T12:16:22.842Z, P7-corrective-1, Node 24.15.0, base `5be13cb9b84b1eb8309812b08db6001285aeae6f`, rules manifest `571596db164259880aed6e97574ae1d2ab0c0b9a8fc8dd1ac97c1754a97a1cf2`. Historical match 25/25, zero complete-row mismatches, normalized SHA-256 `d0d1d291550a23cfbbc901f5852c4a243889833c5f1f36da7daeb00f3b578ff2`. No reserved inputs used for development.

**Scope and next gate.** No unresolved blocking builder finding. Rules, labels, historical results, public records, workflows and Action behavior unchanged. Main, both previous S1 revisions and local Action match at 124609 bytes, SHA-256 `eea6f7e07f35d5d252faba21ed87ac8f0c2d547f31afa04f4347ea608a403775`. The change adds bounded comparisons to the existing reader. Trusted host, pinned fixtures and installed tools remain prerequisites. No new native execution path or privilege. No live service, publication or submission. README, AGENTS, PLAN, PROGRESS and the evidence index point to this handoff.

The executable checks took about 11 minutes from startup through rehearsal. Exact commit, total elapsed time and clean rerun are recorded after commit in the local `.receipts/s1-final-174432/checkpoint.json`. Logs and exit records are adjacent. See `red-probe.log`, `red-matrix.log`, `green-matrix.log`, `local-audit.log`, `negative-format.log`, `local-scope.log` and `pre/.receipts/visual/`. Recheck the table, replay commands, both real redirects, all seven original findings and three retest findings independently at the corrective SHA. Require independent PASS and explicit owner acceptance before S2.
