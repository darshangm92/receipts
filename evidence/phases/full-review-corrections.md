# Full-project corrections · builder self-review

**Local scope.** The independent review failed the baseline and integrated project. It recommended PASS for the S1 and S2 feature changes separately. This report records corrective work, with independent retest and owner acceptance pending. No promotion, release, hosted operation or submission.

| Starting point              | Commit                                     |
| --------------------------- | ------------------------------------------ |
| Accepted P7 benchmark       | `030f49e7bfd39528cad0958f845a72dc584b1bfe` |
| Historical P10 executable   | `7ab3a4f136ae8852b4339eb676f2776f06f3854d` |
| Accepted main               | `a99b0ebba2f869dd27169cbd8b4dd1912c2ca9b6` |
| S1 final correction         | `fd1e8c9bdcdeec6d2942996a8fed3fd6ea01dc3c` |
| Integrated S2 starting tree | `c0afffffa84e61cd6a79c2ae582566f18d529cdf` |
| Corrective executable       | `1934cef4479553f813ec1b8b5c00d83c42c2713b` |

All five starting commits exist in ancestor order. The four findings affect the inherited P10, main, S1 and S2 paths. Reproductions here used the S2 tree on a dedicated local branch. The historical 124609-byte Action digest was `eea6f7e07f35d5d252faba21ed87ac8f0c2d547f31afa04f4347ea608a403775`. The local 126735-byte Action is `0d6e521764bb5407051e4aaebd6ae4f03466f160d1bb7a779001cb57d7467b4e`. The lock, dependencies, evaluation histories, public ledger and workflow permissions are unchanged.

## H1 · High · Attribution of historical detection

The old Action inferred a defective example from a defective module. A deliberately wrong head and proposed oracle could agree and receive credit. We ran trusted original pricing and injected paired observations through collection and reporter reassessment. No proposed program ran. Before implementation we fixed expectations from the exclusive seed and inclusive business rule. Only ten changes tier.

| Units |     Observed seed | Proposed expectation and stipulated head | Before       | Corrected detection v1.1.0 | Reason and status                |
| ----- | ----------------: | ---------------------------------------: | ------------ | -------------------------- | -------------------------------- |
| 9     |             90000 |                                    90000 | Contradicted | Contradicted               | base-already-green, completed    |
| 10    |            100000 |                                    90000 | Proven       | Proven                     | intended-assertion, completed    |
| 11    |             99000 |                                    99000 | Contradicted | Contradicted               | base-already-green, completed    |
| 9     |             90000 |                                       42 | Proven       | Unproven                   | unsupported-oracle, inconclusive |
| 10    |            100000 |                                        1 | Proven       | Unproven                   | unsupported-oracle, inconclusive |
| 11    |             99000 |                                   110000 | Proven       | Unproven                   | unsupported-oracle, inconclusive |
| 10    |      1 (injected) |                                    90000 | Proven       | Unproven                   | inconsistent-base, inconclusive  |
| 11    | 110000 (injected) |                                    99000 | Proven       | Unproven                   | inconsistent-base, inconclusive  |

The maintained [Action controls](../../tests/action/history.test.ts) use claim-1, case `boundary/boundary` and evidence IDs under that case with suffixes `base-1`, `base-2`, `head-1`, `head-2`. The original diagnostic used `review/boundary`. IDs never determine eligibility. A separate named-test claim remains Proven. [Rules](../../tests/rules/attribution.test.ts) check conflicting peers, substitutions, exclusions and failure classes.

[History](../../packages/core/src/evidence/history.ts) compares the pinned pricing digest, exact typed direct call, safe integer paise oracle and old return. [Attempts](../../packages/core/src/runners/attempts.ts) derive the relation internally. The [decision rule](../../packages/core/src/rules/attribution.ts) requires stable eligible evidence, including all references for complete support. A wrong or unverified oracle cannot confer credit. A confirmed unaffected example passing on the seed directly refutes detection. A simulated pass at ten with the correct price is impossible on that seed. Its former contradiction assertion now checks inconsistency alongside a genuine eleven-unit contradiction. Fix and feature claims still concern the declared behavior.

The reporter derives the digest from independently retrieved base bytes. Neither the payload nor the extractor selects a profile. A legacy stipulated boolean carries no authority. Synthetic assessments remain hypothetical. The older direct-regression 1.0.0 contract remains scoped to its two pinned examples. Its reader and collector now enforce the seed premise before granting historical credit. Existing valid local records retain their versions. Generic detection reassessments report 1.1.0. A stored stipulated decision must match recomputation. The [offline mock reference](../../scripts/extraction-reference.ts) projects only the new version and replay disclosure onto the preserved P5 archive for exact comparison.

## H2 · High · Comparison ancestry

A five-node criss-cross with two best ancestors gave Proven or Weak depending on the single compare answer. [Graph controls](../../tests/action/ancestry.test.ts) now reject either answer before case collection, validation or publication.

[Ancestry](../../packages/action/src/ancestry.ts) uses the API answer as a candidate. From each tip it visits every parent path until it meets that candidate or reaches a root. Both traversals must reach the candidate. Any other common node is either behind that cut, hence older, or visible in both traversals. For every visible shared node it proves reachability from the candidate. A competing best ancestor cannot satisfy that test. This permits unique divergence and redundant older parents without fetching the entire repository or requiring linear history.

Each resolution allows one compare and up to 64 distinct commit reads, at most 16 parents per node and a shared 60-second deadline. Existing transport limits allow up to three attempts on selected transient errors, 15 seconds each within the signal. Missing or malformed metadata, duplicate parents, observed cycles, ambiguity, timeout, cancellation or exhaustion fail closed. The trusted repository API must supply complete parent lists and correct commit identities. We verify the requested SHA and each selected root tree identity. No privileged PR checkout or new permission. Local Git retains `merge-base --all`.

[Snapshot](../../packages/action/src/snapshot.ts), [API](../../packages/action/src/github.ts) and [reporting](../../packages/action/src/report.ts) enforce the same check at evaluation, validation and publisher revalidation. Publication also refreshes the PR, including both tips and text, immediately before writing. The read/write interval remains non-atomic. A local child exercised the actual bundle with injected HTTP responses and no external requests. An independent local enumeration checked all 1,024 ordered five-node DAGs and five possible responses per graph against the maximal common ancestors. All 822 valid answers were accepted and 4,298 others rejected.

## M1 · Medium · Imported receipt integrity

Both eleven-unit base attempts were changed to 110000 and marked as mismatches. Regenerating the decision, reason, check and priority produced exit 0 and Proven under the original reader. The exact forgery now exits 1 with INVALID_RECEIPT and no advisory. Testing regenerated decisions found the same feasibility gap for boundary, S1 and S2.

The [receipt refinement](../../packages/core/src/contracts/receipt.ts) checks all four operand values against the independent price profile in addition to strict structure, identities, ordering, links, selection pins, decisions and optional evidence. Both possible reviewed heads agree on the selected inputs. Structural JSON schemas remain unchanged. Runtime checks are required. [Contract controls](../../tests/contracts/feasibility.test.ts) cover simultaneous substitutions and both attempts. The [replay adapter](../../packages/core/src/evidence/replay.ts) reports recorded v1 provenance with fresh and authenticated both false. The advisory and Markdown disclose limits. Consistent new run and commit identifiers remain possible. Editable digests cannot establish producer identity or authenticate optional measurements. Curated ledger promotion and workflow validation retain separate checks.

## M2 · Medium · Navigation synchronization

The URL changed before React replaced the quote. Holding one hash notification exposed both previous Contradicted badges. The old strict locator failed and the destination became correct on dispatch. [Navigation controls](../../apps/dashboard/e2e/ledger.spec.ts) now scope the main landmark by the exact level-one claim heading, verify the receipt link, claim ID and provenance, then inspect the verdict, case, expected amount, attempts, evidence IDs, rule, reason, source bytes and reproduction command. Delayed loading, rapid changes, hosted and local history, focus, direct reload and browser history use the ordinary configuration. No application change, added sleep, retry, timeout increase or scheduler override.

## Verification and builder self-review

Windows x64, Node 24.15.0 and npm 11.12.1. Use the original lockfile with `npm.cmd ci --offline --no-audit --no-fund --ignore-scripts`. Check out the executable above in a separate non-shallow clone. Command groups overlap.

| Local gate                                                                                                             | Observed evidence                                                                                                                                                                                                                                                                                                                                                                          |
| ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `npm run verify`                                                                                                       | 784/784 in 35 files, including 53 additions over S2. Formatting, lint, strict types, builds, label freeze and bundle comparison passed.                                                                                                                                                                                                                                                    |
| Focused Vitest selections                                                                                              | Action, security and rules 203 before adding the packaged publisher control. Action entry file 8/8 including that control. Contracts, replay integration and ledger 186/186.                                                                                                                                                                                                               |
| `npm run build:action`, `npm run check:bundle`                                                                         | Exact bytes. Standalone child used the actual bundled publisher against mocks. Zod license matched installed text.                                                                                                                                                                                                                                                                         |
| `npm run eval:dev`                                                                                                     | 18 scenarios, 19/19 verdicts and conditions, 15/15 links, no mismatches. Two genuine comparisons, remainder stipulated.                                                                                                                                                                                                                                                                    |
| `npm run eval:extraction:mock`, `node scripts/check-extraction-offline.mjs` after build                                | Two claims, six intentional blocks, no blocked calls across five monitored source and compiled runs including 102/102 extraction tests.                                                                                                                                                                                                                                                    |
| `npm run test:coverage`, `npm run test:mutation`                                                                       | 122/122 and 115/115. Both real V8 redirection tests retained, including independent group, ordering and formatter checks.                                                                                                                                                                                                                                                                  |
| `node node_modules/vitest/vitest.mjs run tests/mutation tests/integration/diff-coverage.test.ts tests/scratch.test.ts` | 150/150 with ordinary scheduling. Separate real cancellation and shortened shared budget controls withheld both groups at 0/12. Twelve injected stop sequences passed.                                                                                                                                                                                                                     |
| `npm run replay -- <receipt>` and `npm run assess -- <receipt> evidence/p4/claims.json`                                | Both passed for P3 boundary and already-green, P4 mixed, S1 current and byte-pinned 187b672 legacy, S2 and both fresh stretch runs. Replacement claims withheld optional measurements. Altered legacy bytes failed. Stipulated timeout stayed inconclusive and Unproven.                                                                                                                   |
| `npm run build:dashboard`, `npm run test:e2e -- ledger.spec.ts --grep "quote to" --repeat-each=20`, `npm run test:e2e` | 20/20 per transition and 32/32 full Chromium, two workers, no skips, retries or flaky outcomes.                                                                                                                                                                                                                                                                                            |
| Historical `npm run eval:golden`                                                                                       | Separate full-history P7 checkout only. Appended run 0005 reproduced 25/25 decisions, zero complete-row mismatches. The complete normalized array matched SHA-256 `d0d1d291550a23cfbbc901f5852c4a243889833c5f1f36da7daeb00f3b578ff2` and all three [archived repeats](../evaluation/corrective/history/run-0004/repeat.json). The exposed cases establish historical reproducibility only. |

Automated browser checks covered 320, 375, 768 and 1280 px, enlarged text, keyboard focus, loading, offline retry, malformed records, accessible announcements and axe checks. Visual inspection of fresh desktop already-green and narrow boundary screenshots found the expected provenance, single verdict and readable attempt tables. The narrow mutation capture visibly distinguished the score, completion and focused wholesale control. No manual screen reader test.

### Optional evidence

Fresh `npm run demo -- coverage-gap` and `npm run demo -- surviving-mutant` matched their full archived records after checking revision bindings, omitting ephemeral IDs and durations, and independently checking the different S1 and S2 installation lock hashes. Both preserved the Proven regression.

| Group    | Lines | Arms | Unknown | Excluded | Deleted |
| -------- | ----- | ---- | ------- | -------- | ------- |
| Selected | 2/4   | 2/6  | 0       | 5        | 1       |
| Broader  | 4/4   | 4/6  | 0       | 5        | 1       |

| Test alone | Killed | Survived | No coverage | Score | Completion |
| ---------- | ------ | -------- | ----------- | ----- | ---------- |
| Selected   | 5      | 3        | 4           | 5/8   | 8/12       |
| Wholesale  | 6      | 6        | 0           | 6/12  | 12/12      |

One full campaign. `mutate:cpq` resolves to the identical entry and argument. Checked 12 ordered generated identities and switched digests, two original and two dry controls per group and two trials per candidate. Other classification counts were zero. Limits remain one worker, 20 candidates, 300 seconds shared and 30 seconds per child. No five-minute soak. Existing S1-H01 through H03, M01 through M03, L01, RH01, RL01, RL02 and S2-B01/B02 controls remain in scope. No optional observation was used to choose a regression verdict.

### Failure review

- H1 and H2 red tests exposed unsupported credit and order-dependent comparison. H1's stricter premise also blocks impossible direct detection. M1's separate reader tests exposed additional coordinated operand substitutions. Fixed and retested above.
- The historical extraction comparison initially rejected the new version and replay disclosure. The reference now accounts for those two differences only. Historical bytes and labels are intact.
- The first browser launch lacked sandbox access to installed Chromium. The next found the previous preview port occupied. The isolated preview was stopped and the timing control reproduced the strict error. A malformed selection ran no tests. The first expanded navigation run had two over-scoped row lookups and an incorrectly encoded ellipsis. The row filter is relative to the row and the loading assertion uses a Unicode escape. All four targeted checks then passed. The gate's promise type and formatting were corrected after lint and format checks. An early network guard lacked compiled output after the formatting stop. The full guard passed after the build.
- The sandbox initially denied offline cache access. Locked installations succeeded with local cache access. Git ownership for sandbox-created clones used process-scoped exceptions only. No owner Git configuration changes.

### Release boundary

The full-history detached clone of `1934cef4479553f813ec1b8b5c00d83c42c2713b` passed a locked offline installation, `npm run verify` (784/784 in 35 files) and `npm run verify:release -- --local`. The two genuine demos produced four observations each. Boundary returned 100000 twice then 90000 twice (Proven). Already-green returned 99000 four times (Contradicted). Replay and replacement assessment both succeeded for each fresh record. The 298-file source bundle has SHA-256 `ee528f690d4b51aecf5c1daafa7853d7696970257fe9a8a5573d6c3157fe7290`. Reconstructing it in another clone reproduced the exact commit, tree and Action digest. Strict Git object checks passed. Both checkouts were clean with no disposable workers left. The subsequent documentation checkpoint is separate from this executable.

Builder self-review covered oracle independence, mixed claims, failure status, stale mappings, observed graph completeness, publication races, resource limits, serialized evidence, denominators, replay compatibility, bundle freshness, UI provenance and worker cleanup. No unresolved Critical or High finding in these local controls. This is bounded engineering evidence for a cooperative fixture. It cannot authenticate arbitrary execution, exclude every flake, or establish production reliability.

Independent retest and owner approval remain open. Keep integration, new hosted evaluator and reporter verification, dashboard promotion, release publication and competition submission separately gated. The [historical deployment](../release/hosted-verification.md) did not run these bytes. Confirm repository access, real GitHub response shapes, permissions, isolation, run identities, same-comment reruns and rendered content on the approved revision before promotion. Organizer details and owner sign-off remain outstanding. Codex GPT-6, exact variant, effort and token usage unavailable.
