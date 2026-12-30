# Progress

**Architecture guide · 31 December 2026.** The [README walkthrough](README.md#how-receipts-checks-a-claim) pairs the owner’s [architecture diagram](docs/architecture.svg) with the ten-unit regression. This documentation follows [v0.1.0](https://github.com/darshangm92/receipts/releases/tag/v0.1.0) at `d829903`. The diagram is available on main and is outside the release bundle.

**Gate D recovery, 30 December 2026.** [Deployment 8962065284](evidence/release/corrected-01/RECOVERY.md) succeeded at `b50e94fd0ec575b2e1ecafcc25658e4e0cb3d5b4` after [Linux CI](https://github.com/darshangm92/receipts/actions/runs/52769699609) passed 834 tests across 36 files. All 15 assets matched the approved inventory, actual archive and anonymous public responses. Signed-out Chromium passed at 1280 and 375 pixels. The [first deployment](evidence/release/corrected-01/PAGES.md) failed for an undetermined reason. The owner authorized one additional dispatch, now used. Release engineering and submission remain separate. Codex GPT-6, effort and token totals unavailable.

**Corrected hosted checkpoint.** [Two new demonstration PRs](evidence/release/corrected-01/RESULTS.md) produced four successful evaluation attempts and four successful advisory runs on trusted revision `c526d70854772c35173553c2b4064462b1719d0c`. Both comments updated in place. Ten units was Proven. Eleven units was Contradicted under detection 1.1.0. Local and Linux verification passed 793 tests across 35 files. The dashboard has since been promoted. No release or submission.

**Owner decisions on 30 December 2026.** The owner chose the [MIT License](LICENSE) and confirmed all development used Codex. The owner will complete the form and submit as soon as ready within the one-month window. The [evidence pack](evidence/release/codex-evidence-pack.md) maps the eight stages shown in the supplied screenshots. The [handoff](evidence/release/handoff.md#owner-submission-checklist) records the required fields and evidence limits without personal data. Dashboard promotion, release and submission remain separately gated.

Gate A integrated `788903e158cbd6329c6b61cfe3e10773ed1388c0` locally. Its 784 tests, 32 browser checks and 299-file reconstruction passed. That bundle predates the license. Gate B found remote main at `a99b0eb` and the historical Pages site at `e1073cd`. All 15 deployed assets matched historical builds. Fresh interactive navigation was unavailable. The owner supplied the form screenshots after signed-out access returned HTTP 401. No submission has been recorded.

**Historical local acceptance checkpoint.** On 30 December 2026 the owner accepted local executable `1934cef4479553f813ec1b8b5c00d83c42c2713b`, including S1 and S2, with documentation `0470ecb9a77b8994929dbe31734f0c351fc13023`. The independent corrective retest closed H1, H2, M1 and M2. It passed 784 tests across 35 files, 40 targeted transitions and 32 full Chromium tests. The [corrective report](evidence/phases/full-review-corrections.md) records the fixes and pilot measurements. Historical P7 reproduced separately. Codex GPT-6 reviewed the corrections, with exact variant, effort and token usage unavailable. Verify the integration candidate and record its own checksum. Corrected hosted evidence, deployment, publication and submission remain separately gated.

**Historical corrective builder checkpoint.** Local full-review corrective executable `1934cef4479553f813ec1b8b5c00d83c42c2713b` on `fix/full-review-evidence-integrity` descends directly from S2 `c0afffffa84e61cd6a79c2ae582566f18d529cdf`. The [corrective report](evidence/phases/full-review-corrections.md) covers independent historical attribution, unique merge-base verification, replay feasibility and destination-scoped browser checks. Builder checks passed 784 aggregate, 40 navigation repetitions and 32 Chromium tests. S1 and S2 measurements matched their normalized archives. Historical P7 reproduced separately. Codex GPT-6, exact variant, effort and token counts unavailable. Next is independent corrective retest and owner approval. Integration, fresh hosted checks, deployment, publication and submission remain separate gates.

**Historical P10 checkpoint.** P10 engineering verification passed. The [release handoff](evidence/release/handoff.md) lists the exact candidate, public deployment, checksum, independent reviews and outstanding owner decisions.

**Historical P6/P7 checkpoint.** The owner accepted P6 and approved [joint P6/P7 local sign-off](evidence/phases/06-corrections.md#independent-corrective-review-and-owner-sign-off). P6-M01 is resolved. The [accepted P7 benchmark](evidence/phases/07-corrections.md) remains intact. P8 is not authorized.

**Earlier acceptance checkpoint.** The owner accepted P4 and P5 after independent re-review. P5-M03 remains open with accepted risk for offline work. Resolve and retest it before enabling paid live extraction. See [P4 and P5 acceptance](#p4-and-p5-acceptance).

## Earlier checkpoints

The owner reported independent FAIL verdicts for P4 and P5 and authorized focused local corrections. See the corrective checkpoints below. The owner authorized P5 with “Start Building Phase 5” while the P4 review was pending. The [P4 evidence](evidence/phases/04-attribution.md) records the distinction between two real comparisons and 16 stipulated scenarios. P3 produced two [local receipts](evidence/phases/03-local-receipt.md). The [P2 corrections](evidence/phases/02-corrections.md) passed independent implementation review and fresh Windows verification (48/48), satisfying the owner's conditional P3 authorization.

| Checkpoint                                              | Verified result                                                                                                                                        |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Foundation d95a9a712354e7314e58045b2479f9e3ea9ec7df     | Independent CONDITIONAL PASS for P1 only. The original review is preserved in the owner's local docs directory.                                        |
| Corrections cf1f0dc94b11ecdceab2e962693bcb94c68d4793    | Fresh Windows checkout, autocrlf enabled, 140 packages and 18/18 tests. M-01, M-02 and L-01 through L-03 dispositioned.                                |
| P2 freeze 3fa7e55b5ac85d8a97cf985465f53cd7c699c5bc      | Original verification passed 34/34. The 18/6 split and 25 atomic labels are recorded. Current validation covers development and hashes reserved bytes. |
| P2 corrections b78c61030478c95c029cb23dd0ca17146f2acf54 | M-01 through M-03 and L-01 through L-04 resolved. I-01 limits blindness.                                                                               |
| P3 local CLI                                            | Windows 71/71 across 11 files. The bounded fix is Proven. The eleven-unit detection claim is Contradicted.                                             |

See the [foundation evidence](evidence/phases/01-foundations.md) and [P2 evidence](evidence/phases/02-oracles.md) for commands, digest, limits and review. Actual corrective/P2 model was Codex, GPT-6 family. Exact variant and effort unavailable.

Independent P3 review on 26 December 2026 verified `76a6d040aa13d71333fa5bb0a60d5d2195047d1a`. The fresh Windows clone passed 71/71 tests and both demos reproduced the archived verdicts. The local review in `docs/P3/INDEPENDENT_REVIEW.md` records two Low findings covering archived artifact references and the CLI's Zod dependency declaration. The owner accepted that review and authorized local closeout and P4. Both Low findings are resolved in the [closeout](evidence/phases/03-local-receipt.md#owner-approved-closeout). Contracts passed 8/8 with eight resolved references, integration 13/13 and verify 71/71. Source and clean-install compiled demos reproduced both verdicts with no remaining comparisons. The verified closeout is `a272fd0b4503e23bc2aeec4d7be2fff74dbd2203`.

## P4 local implementation

Codex (GPT-6 family, effort unavailable) implemented the §13 rules, explicit source spans, restricted case discovery, attempt classification, mixed summaries, replay, and bundle, combined and rounding pricing. Self-review corrected a currency-symbol transcription and incomplete multi-test detection support. No known blocking local findings remain.

- `npm run test:rules` passed 40/40, `npm run test:cpq` 34/34 and `npm run test:integration` 18/18. `npm run verify` passed 137/137 across 14 files including those tests, plus format, lint, types, build and freeze verification.
- `npm run eval:dev` matched 18/18 scenarios, 19/19 verdicts and conditions, and 15/15 links. Five claims were correctly unmapped. See the [matrix](evidence/p4/metrics.json) and [mixed receipt](evidence/p4/mixed/receipt.json). `npm run replay -- evidence/p4/mixed/receipt.json` and `npm run assess -- evidence/p3/boundary/receipt.json evidence/p4/claims.json` reproduced the mixed and missing-test controls.
- Reserved data stayed hash-only. The narrow local profile and prior disclosure limits remain. Resolve the P4 commit with `git log -1 --format=%H --diff-filter=A -- evidence/phases/04-attribution.md`. The P4 review remains pending. No external actions authorized.

## P5 extraction boundary

Codex (GPT-6 family, exact variant and effort unavailable) implemented explicit offline validation, source-bound mock and replay, and an optional OpenAI adapter with injected transport. The [phase record](evidence/phases/05-extraction.md) documents the supported sentence forms, diagnostic codes, self-review fixes and limitations. The verified P5 implementation is `ed3ee7a053d639988fd4b540a1308893729675f1`, based on P4 `8b5394fbf5bf9f6df9126c55ad72265b382c37ca`.

- Windows passed 54/54 extraction tests and 191/191 aggregate tests across 16 files. The compiled mock and replay matched the [saved report](evidence/p5/report.json) and decisions with zero fetch or socket connection attempts.
- The development evaluation matched 19/19 verdicts, 19/19 conditions and 15/15 links. Reserved bytes stayed hash-only. No known blocking local findings remain.
- The two claims share the same archived test. Only complete, independently matched sentences enter the rules. Live provider quality and costs remain unmeasured. Independent P4 and P5 review and owner decision precede P6.

A registry-backed advisory check and publisher review await separate authorization. Hosted Linux execution, organizer confirmation, external publication, paid extraction and submission remain outstanding.

## P4 corrective implementation

Starting checkpoint `612e16d9416a107c77fc9f9eec5ebf9edac0f0c9`. The [P4 corrective self-review](evidence/phases/04-corrections.md) records the reproduced false proof, direct counterexample, fixes and remaining measurement limits. Local verification passed 204/204, with all frozen development metrics preserved. The owner authorized P5 corrections. Independent corrective re-review and the P6 decision remain pending.

## P5 corrective implementation

Verified P4 corrective commit `d6bf94dd7a3a7e14fa6929fbf18e9942dab78c4f`. The [P5 corrective self-review](evidence/phases/05-corrections.md) records the source-mutation, npm TLS, token-budget and quoted-context reproductions, plus a cross-phase control for inconsistent setup and skip outcomes. Windows passed 94/94 extraction tests, 52/52 rules and 244/244 aggregate tests across 16 files. All development metrics matched the original P4 archive. The guarded fresh-cache tests, mock and replay and direct compiled checks recorded zero outbound attempts.

Verified P5 corrective commit `f2f6fc1d504de5405ba2e165cbfa3c4998270451`. Both corrective increments are ready for independent re-review. The owner retains the P6 decision. Live provider compatibility and actual billing, hosted verification, deployment and submission readiness remain unverified.

## P4 and P5 acceptance

The owner accepted both phases at documentation checkpoint `bf3cbe654e54a543cd3cbbba59ffb18b2fd5c446`. Independent local re-review returned P4 PASS and P5 CONDITIONAL PASS. P5 was accepted with the open risk below. The P4 decision includes the P5 adjustment that keeps a setup-then-skip peer diagnostic without suppressing independently supported claims.

Fresh Windows checkouts passed 204/204 tests at the [P4 correction](evidence/phases/04-corrections.md) and 244/244 at the [P5 correction](evidence/phases/05-corrections.md). Both matched the [development matrix](evidence/p4/metrics.json) with 19/19 verdicts and conditions and 15/15 links. Each run measured two Git comparisons and eight Vitest attempts. The other 16 scenarios used stipulated premises. All six network controls were blocked and the five measured extraction commands recorded zero wrapper or project attempts. The reserved set stayed sealed.

### P5-M03 — Medium · Open · Owner accepted risk

The simulated adapter accepted nonempty claim text with 100 input tokens, 20 cached tokens, zero output tokens and 100 total tokens. It marked usage as reported and estimated USD 0.00009 using fictional rates. This can understate estimated cost. The deterministic evidence verdict is unaffected.

Before enabling paid live extraction, validate usage against returned content in [the adapter](packages/cli/src/openai.ts) and [the shared extraction boundary](packages/core/src/claims/extraction.ts). Reject inconsistent usage and withhold its estimate. Keep valid zero-output accounting for empty incomplete responses. Retest both cases, the token limits, extraction suite, guarded offline driver and aggregate verification. This deferral permits local P6 and P7 work. Live requests and spending still require separate authorization.

The owner chose to keep `main` local for now. Next is P6 local Action integration, followed by P7 evaluation after the local P6 checks and rules freeze. Hosted verification, deployment and submission remain outstanding.

## P6 local Action integration

The owner authorized P6 and P7 from `c41ad057694573d8f6999a42abc2280fe608bc80`. The [P6 self-review](evidence/phases/06-action.md) records the packaged evaluator, permission matrix, tested reporter and bounded isolation profile. Tested on Windows with injected GitHub and two native harness controls. Linux container execution and hosted publication remain unverified. P5-M03 stays open with owner-accepted offline risk. Next is a durable rules freeze and first reserved evaluation, subject to the P6 commit and verified digest.

Verified P6 commit `5be13cb9b84b1eb8309812b08db6001285aeae6f`. The [P7 freeze](evidence/evaluation/rules-freeze.md) records the pre-exposure configuration.

## P7 frozen evaluation and independent review handoff

The scorer and rules were frozen before opening reserved inputs. All 47 recorded implementation and protocol hashes were checked after the fourth evaluation. The first score and three matching normalized replays are retained in [evaluation history](evidence/evaluation/history/). Each evaluation matched 25/25 verdicts, 22/25 conditions and 19/20 required links. The skip vocabulary, ambiguous case identity and stale diagnostic link require independent corrective review. No release, P7 PASS or P7 completion commit. Keep this working tree and the original evidence. Owner decision is needed on the diagnostic contract and corrective review before changing the benchmark or proceeding. P5-M03 remains open.

## P7 owner-authorized diagnostic corrections

P7-L01, P7-M01 and P7-M02 were corrected on the exposed cases. The three corrective repeats matched their first run, SHA-256 `d0d1d291550a23cfbbc901f5852c4a243889833c5f1f36da7daeb00f3b578ff2`. All verdicts and observations matched the originals. The [comparison](evidence/evaluation/corrective/comparison.json) records the changed reasons and restored stale-case link. The original scores, freeze, facts and evaluation history remain available. P5-M03 remains open for offline work. Next action is joint P6/P7 independent review.

Verified local P7 implementation commit `030f49e7bfd39528cad0958f845a72dc584b1bfe`. Joint review starts from P6 `5be13cb9b84b1eb8309812b08db6001285aeae6f` and this P7 commit.

## P7 acceptance and P6-M01 correction

The owner accepted P7 at `030f49e7bfd39528cad0958f845a72dc584b1bfe` after independent verification. The accepted results were 25/25 verdicts, 25/25 conditions and 20/20 links with three identical corrective repeats. The original and corrective histories and manifests remain intact.

From documentation checkpoint `39ec6b2b9f9195dd840fecd0dc3c3e0c48586fab`, the builder reproduced P6-M01 (Medium) and required exact DEFLATE consumption before publication. Only the archive reader diverges from the accepted corrective freeze. Historical evaluation requires the accepted P7 source. See the [reproduction and freeze impact](evidence/phases/06-corrections.md).

Builder self-review by Codex (GPT-6 family, effort unavailable) found 18/27 focused tests failing before correction and 27/27 passing afterward. Malformed archives produced zero injected writes after correction. Action passed 9/9, security 92/92, rules 68/68 and aggregate verification 365/365 in 23 files. The P2 digest and byte-for-byte Action rebuild checks passed.

P5-M03 remains open with owner-accepted risk for offline work only. P9 hosted Linux and GitHub verification remain pending. Next is independent P6-M01 corrective re-review followed by owner authorization for joint local sign-off.

Verified local corrective implementation `1e2f4413f39933c3f1f4b783d3c64a9b5ef69df4`. Review the changes from `39ec6b2b9f9195dd840fecd0dc3c3e0c48586fab` through this implementation.

## Joint P6/P7 local sign-off

The owner accepted P6 with correction `1e2f4413f39933c3f1f4b783d3c64a9b5ef69df4` and confirmed joint local sign-off with P7 at `030f49e7bfd39528cad0958f845a72dc584b1bfe`. Independent corrective review passed through documentation checkpoint `d8027ba2e91be891d4aac83603754e711076ff69`. The review reproduced the original publication defect, verified zero writes from malformed archives after correction and confirmed 365/365 aggregate tests across 23 files.

Both historical freezes remain unchanged. The authorized archive reader correction is the only new difference. Use the accepted P7 revision for historical reproduction. A new freeze for the corrected source requires separate authorization.

P5-M03 remains open with owner-accepted risk for offline work only. P9 hosted Linux and GitHub verification remain outstanding. Await separate owner authorization before starting P8.

## P8 local builder verification

The owner authorized P8 only from `64984fa2788a4002dcf0981a982fc12c1b73d538`. Verified implementation `de8f01f111189d6ba35c54cf932c5f2e05c5b40e` on local main. Review the range from the starting revision through this commit.

Codex (GPT-6 family, effort unavailable) completed builder self-review. The [P8 report](evidence/phases/08-dashboard.md) records the four pricing scenarios, two local comparisons, one synthetic receipt, browser evidence, six corrections and retests. Aggregate verification passed 415/415 in 24 files. Ledger passed 50/50 and Chromium passed 18/18 under `/receipts/`. The protected-main Pages workflow prepares a build only.

The original and corrective P7 manifests remain intact. P8 adds the reviewed root dependency lock and a separate installation check in the local fixture reader. The original comparison lock bytes remain pinned. Historical benchmark reproduction uses `030f49e7bfd39528cad0958f845a72dc584b1bfe`. P5-M03 remains an accepted offline risk.

Next is independent P8 review and owner acceptance. Hosted verification, deployment and submission remain outstanding. The owner's modified `.gitignore` and untracked review documents remain outside the implementation commit.

## P8 corrective work — verification incomplete

The owner authorized P8 corrective work only. The [corrective record](evidence/phases/08-corrective.md) documents the reproduced empty-index integrity bypass and Chrome favicon failure, local fixes, self-review and retests. Aggregate verification passed 416/416 and the ledger passed 51/51. Chrome 159 reported 18 individual successes but its runner was interrupted during cleanup. A clean install and the requested Chromium run remain unverified due to cache and network failures; no P8 corrective PASS or commit is claimed. The independent review and unrelated owner changes are preserved. Next: repeat the blocked checks and obtain independent corrective review before the owner decides acceptance. Hosted, deployed and submission readiness remain unverified.

The owner accepted the eight files matched to the independent corrective PASS, listing SHA-256 `89eae0258cb8252c03b4786c6b341a561323a15a57051c98c0e668181406e98b`. P8 closeout is `16240c2daad980583fa0c7eec76b734a6d7b7dc8`. Independent clean installation, 416 aggregate tests, 51 ledger tests and 18 Chromium tests passed.

## P5-M03 builder correction

Isolated from main at `ac1a88bbee52cdde2b6f9af652972bb736be5182`. Both boundaries reject nonempty output with zero tokens. Focused red 7/8 failed, green 8/8 passed. Guarded extraction 102/102 and aggregate 423/423 passed. Independent re-review and owner decision are pending. Resolve the exact correction with `git log -1 --diff-filter=A --format=%H -- evidence/phases/05-m03.md`. [Evidence and freeze comparison](evidence/phases/05-m03.md).

Verified P5 correction `7a23047ddf30886181b389f520af9b705270039c`. The owner approved public visibility for darshangm92/receipts, pushes, two same-repository PRs and reruns, owned comments, evaluator and image variables, protected main and demo base, Pages settings and project deployment with a USD 0 limit. GitHub confirmed the personal login, administrative access, private visibility and empty destination before changes. The default-branch reporter stays on main. Paid extraction, publishing a tag or release and contest submission remain outside this authorization.

## P9 hosted builder PASS

Deployment `e1073cd69fe6a2ccbf9236362a68a0f403cb0148` serves the [public dashboard](https://darshangm92.github.io/receipts/). Two real PRs, four evaluated attempts and 16 assertion observations produced Proven and Contradicted. Each bot comment retained its original ID. Hosted Linux measured isolation and job permissions. Signed-out Pages verification matched 15 files, two deep links, refreshes, evidence and test links. Windows passed 427 aggregate tests, 51 ledger tests and 18 Chromium tests. The [phase record](evidence/release/hosted-verification.md) includes the original ZIP retention limitation, simulated fork control, historical references and exact deployment record. Independent re-review and owner acceptance of P5-M03 and P9 remain pending. P10 engineering reproduction may proceed. Release publication and final submission retain separate authorization.

## P10 engineering handoff

P9 builder closeout `72d7317a0a9183d169902055f7d69c0edaeb8066`. The exact local release candidate is `1b7b36dea0086c6fe3a1d8487471816f3df6690b`. Its source bundle cloned successfully, installed 155 packages from the lockfile, passed 427/427 tests across 25 files and reproduced both CLI outcomes. Full release verification rechecked the hosted runs and the signed-out Pages build. The bundle-clone rehearsal rebuilt the identical SHA-256. The [handoff](evidence/release/handoff.md) records the checksum, build/deploy differences, public evidence and distinct readiness states. Independent re-review, owner acceptance and organizer fields remain open. No release publication or contest submission. Next owner action is to review the handoff and supply the official stage names, form requirements and deadline/timezone before final sign-off.

## P10 focused corrections

Starting checkpoint `959c01ccdd10b9b3cfbe2168d7adb2a0dfed3d36`. Independent recommendations were PASS for P1–P9 and CONDITIONAL PASS for P10. [Builder self-review](evidence/phases/10-corrections.md) records the marker-only failure, corrected full advisory checks, bundle-first instructions and historical freeze reconciliation. Focused hosted and documentation checks passed 35/35. The overlapping hosted, Action and security run passed 134/134. Bundle bytes matched. After a test-only union type error, type checking and focused lint passed. Next verify and package this exact candidate from a clean clone, then record its identity separately. No publication, deployment or submission authorized.

### Corrective candidate verified

Builder PASS at `9b2721cf28a8a7498324f900c7ae0cf4f80f630c`. The full-history clone passed locked installation, 459/459 tests across 26 files and both sequential release checks. Live read-only checks passed for the two advisories, four attempts and deployment at `e1073cd`. A separate clone of the [corrected handoff](evidence/release/handoff.md) verified the expected SHA, ancestry, historical bytes and clean status. This documentation checkpoint follows the executable candidate. Codex GPT-6, effort unavailable. Implementation token counts unavailable. Next is an independent corrective review in a fresh session. Owner acceptance, organizer clarifications, public distribution and final submission remain open.

### P10 advisory re-review handoff

Builder PASS for independent retest at `7ab3a4f136ae8852b4339eb676f2776f06f3854d` after the conditional review of `2561779`. [R1–R3 record](evidence/phases/10-r123.md) covers coherent terminal listings, safe command errors and immutable run identity. Intermediate `342de79` failed a live header check. The final fix handles mixed LF and CRLF from GitHub CLI. The new clean clone passed 494/494 tests and both release modes, including two live advisories, four attempts and signed-out Pages at the unchanged `e1073cd` deployment. [Delivery and external checksum](evidence/release/handoff.md) verified in a separate detached clone. This documentation checkpoint follows the executable. Codex GPT-6, effort unavailable. Builder session token counts unavailable. Next is independent corrective retest. Owner acceptance, organizer details, publication and submission remain open. No push, deployment, publication or submission.

### P10 accepted · 29 December 2026

The owner accepted P10 and authorized integration into main after the independent [release review](evidence/release/handoff.md#p10-acceptance). The reviewed executable is `7ab3a4f136ae8852b4339eb676f2776f06f3854d`. Its separate documentation checkpoint is `3c67ecf611c3bc750edfc96b9c76ccafe5050b10`. R1–R3 and P10-M01 are closed. P10-H01 and P10-L01 remain closed within the documented distribution and historical evidence limits. Organizer requirements and final submission approval remain open.

## S1 builder PASS · 29 December 2026

From accepted main `a99b0ebba2f869dd27169cbd8b4dd1912c2ca9b6`, the owner authorized local S1 work and a phase commit only. [Builder evidence and review](evidence/phases/s1-diff-coverage.md) records the source-remapped V8 pilot, CLI, optional receipt and local dashboard. The ten-unit regression remains Proven with 2/4 changed executable lines and 2/6 branch arms exercised. The broader control measured 4/4 and 4/6 separately. S2 remains not run.

Aggregate verification passed 522/522, coverage 28/28 and Chromium 19/19. The clean detached executable rehearsal at `4418d60baa728191fd77a9e499f7522959d3ad17` passed coverage and offline release checks. P7 run 0005 reproduced 25/25 historical verdicts separately. Isolated S1 pins restored the original Action bundle after drift. The [record](evidence/phases/s1-diff-coverage.md) includes the map and runner controls, limitations and reproduction commands. Codex GPT-6, effort and token totals unavailable. Next is independent review of the local S1 branch. No integration, hosted change, publication, submission or S2 approval.

## S1 corrective implementation · 29 December 2026

The independent review of `187b672c4ead417ae6177b63429ee0ab1393b04a` recommended FAIL. The [corrective report](evidence/phases/s1-corrections.md) records the seven reproductions and fixes, adversarial builder retest, S1 archive migration and limitations. Ordered transform identities, independent executable scope, raw counter and arm validation, test manifests, replay and URL diagnostics are local to S1. The genuine demonstration remains Proven with selected 2/4 lines and 2/6 arms, broader 4/4 and 4/6. Mutation was not run.

Builder checks passed locally with 102 coverage, 596 aggregate and 19 Chromium tests. Detached executable rehearsal `9f9e4ebe7981d01b3467bea0bc855f3cd1997301` passed offline. Historical P7 run 0005 reproduced 25/25 in isolation. The Action bytes match main. Codex GPT-6, effort and token usage unavailable. The owner authorized one corrective branch commit and local verification. See the final handoff for its SHA and clean rerun. Independent retest at that SHA and owner acceptance are next. Integration, remote work, publication, submission and S2 remain unauthorized.

## S1 final corrections · 29 December 2026

Independent retest of `9d880cd086fb4813644390ffd10b3ca1c73783f0` failed RH01 (residual M02), RL01 and RL02. The [final builder report](evidence/phases/s1-final-corrections.md) records independent per-group validation of known executions, formatting scope, dashboard announcements and the local verification procedure. The pinned archive is unchanged. Selected coverage remains 2/4 lines and 2/6 arms, broader 4/4 and 4/6. The regression remains Proven. Mutation was not run.

Coverage 122/122, aggregate 616/616, Chromium 23/23, detached executable rehearsal `eac3cb0ff1d8cc4be61dc8d0fdb055c6f0703e97` and separate historical P7 run 0005 passed. Codex GPT-6, exact variant, effort and tokens unavailable. The owner authorized one local branch correction. See `.receipts/s1-final-174432/checkpoint.json` and the handoff for the corrective SHA and exact checkout results. Next is independent retest followed by explicit owner acceptance. Only then resume the conditional S2 instructions at section 17 on a separate local branch. No integration, remote activity, deployment, publication or submission.

## S2 local mutation pilot · 29 December 2026

The first clean S2 aggregate run exposed concurrent S1 and S2 scratch allocation (730/731). S2-B02 moved mutation workers to their own checked directory and added an explicit parent check for 16 real trials. The initial checkout and failure log remain in the ignored handoff for comparison.

The owner subsequently requested starting S2 with combined verification. S1 remains at builder SHA `fd1e8c9bdcdeec6d2942996a8fed3fd6ea01dc3c`. The separate `feat/s2-diff-mutation` branch uses StrykerJS 10.3.0 switches and fresh supervised Vitest workers. The [S2 builder report](evidence/phases/s2-diff-mutation.md) covers 12 comparison mutants, the recorded receipt, CLI, dashboard, synthetic failure controls and the corrected cross-group stop check. The selected test killed five, survived three and did not reach four. The separate fifty-unit test killed six and survived six. Both full executions agreed. The regression remains Proven.

Builder checks passed with 115 mutation tests, 122 S1 tests, 731 aggregate and 30 Chromium tests. Detached rehearsal `6e47d1d2718ecc1bdc3a4e760a6a31ed873c1f37` passed. Historical P7 run 0005 matched 25/25. Action bytes unchanged. Codex GPT-6, exact variant, effort and token usage unavailable. The final branch SHA and clean rerun are in `.receipts/s2-implementation-184938/checkpoint.json`. Next is combined independent verification and owner review. Neither phase has independent PASS or acceptance recorded. No merge, push, publication, deployment, submission or further stretch work.
