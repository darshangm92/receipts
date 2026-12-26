# Phase 3 independent review

Reviewed commit `76a6d040aa13d71333fa5bb0a60d5d2195047d1a` on `main`, 26 December 2026 IST. Reviewer was Codex, GPT-6.2 Astra. The effort setting was unavailable. This session had the builder's evidence and prior status summary and performed independent execution and source review.

**PASS for the two trusted local fixtures.** All P3 acceptance criteria passed. The two Low findings are open and nonblocking. Owner sign-off is the remaining gate before P4.

## Reproduction

The review used a full-history local clone in `.receipts/p3-review-76a6d04`. All 70 tracked paths checked out with LF. The owner's starting checkout had an unstaged `.gitignore` edit and untracked review documents. The review used the committed source and lockfile. The environment was Windows x64, Node 24.15.0, npm 11.12.1, Git 2.55.0.windows.3 and Vitest 4.1.12. The initial offline install hit a sandbox cache permission error. The retry with local cache access installed 144 packages.

| Command in the review clone | Exit | Independent result |
| --- | ---: | --- |
| `npm.cmd ci --offline --no-audit --no-fund` | 0 | Clean install with lifecycle scripts disabled |
| `npm.cmd run test:contracts` | 0 | 8/8 passed |
| `npm.cmd run test:integration` | 0 | 13/13 passed |
| `npm.cmd run demo -- boundary` | 0 | Proven for the ten-unit fix |
| `npm.cmd run demo -- already-green` | 0 | Contradicted for the eleven-unit detection claim |
| `npm.cmd run verify` | 0 | Formatting, lint, strict types and build passed. Vitest passed 71/71 across 11 files, including CPQ and scenario regressions. Freeze verification matched the P2 digest, with 18 development scenarios and 19 expectations. |

## Comparison evidence

| Case | Base tip and merge base | Head | Selected Git blob |
| --- | --- | --- | --- |
| Ten units | `cd78b840d469fda05ce63fb978cbcca287fac95f` | `3f8715129ca2e675bed9f5d685d958b47ce5cd08` | `1ff13d972b3c617e3da79ae7caea3e0ac38e5660` |
| Eleven units | `bfb74cf78bcdc8dbb8742db7a6ca5efa73b7471a` | `c19aec03136fb2252460e496407afb2c1b4326ef` | `e9fd4679b414a3bc2398b5238b81985f92c59f0c` |

- **Revisions and overlay.** I queried each temporary source repository during its demo, resolved the head, its parent, their merge base and the selected test blob, and matched them to the emitted receipt. I independently hashed both test sources as Git blobs. The selected path was `scenarios/selected.test.ts` on each side.
- **Pricing observations.** At ten units, both base attempts returned 100,000 paise against 90,000 expected. Both head attempts returned 90,000. At eleven units, all four returned 99,000 against 99,000 expected. The pinned assertion at line 5 compares the return value of the named pricing call. The harness records the argument and actual return. The adapter checks the case identity, structured assertion and process exit before the rule consumes the observation.
- **Working-tree integrity.** A separate reviewer probe called `compare` for each scenario and wrapped the real Vitest collector. Immediately before and after each of eight attempts it compared the checked-out commit, tracked path inventory, Git blobs and working bytes with the independently read fixture sources. Production, harness, package manifest and lockfile matched on both sides. The selected test matched the source on both sides and appeared in the head commit alone. The inventory contained zero fixture helpers.
- **Receipt checks.** Both fresh and both archived JSON files passed the strict reader. The fresh receipts matched the archived records after removing run UUIDs, temporary revision IDs and durations. Each fresh Markdown file matched its renderer byte for byte. Archived Markdown matched after normalizing table formatting. Reversing the observations caused both archived receipts to be rejected.
- **Failure paths.** The integration suite exercised dirty fixture state, missing and invalid refs, traversal, unexpected helpers, config and lockfile drift, modified production and test bytes, timeout and forced cancellation. It checked comparison inventory and sibling preservation on drift. The adapter controls covered inconsistent pass/fail reports and mismatched call evidence.
- **Local artifacts.** Fresh JSON and Markdown pairs are under `.receipts/p3-review-76a6d04/.receipts/reports/run-LT170N` (boundary) and `run-kXVeJH` (already-green, same parent). Future runs generate different temporary revisions and directories. Run the two demo commands above to reproduce the observations.
- **Cleanup.** After verification and the independent probes, the clone had a clean Git status, one registered worktree, and zero entries in comparisons, scenarios and probes. The two saved reports remained available for inspection.

## Findings

1. **L-01 · Low · Archived artifact references.** At `evidence/p3/boundary.json:78` and `evidence/p3/already-green.json:78`, each observation names `receipt.json`. Resolving that filename beside the receipt succeeds for both fresh demos and fails for all eight archived observations. The values and verdicts still validate. Preserve each archived JSON in a scenario directory as `receipt.json`, or document a self-reference convention and implement it consistently for consumers. Retest by resolving every reference from its containing archive. Open.
2. **L-02 · Low · Undeclared CLI dependency.** `packages/cli/src/main.ts:3` imports Zod directly. The CLI manifest declares only core at `packages/cli/package.json:6`. Running `npm.cmd explain zod` in the clean install showed core as the sole declaring package. The current install makes the import work through workspace hoisting. Declare Zod in the CLI workspace or move argument validation into an exported core parser. Retest the clean install, compiled CLI and demos after disposition. Open.

The local profile trusts the host and installed tools. The lockfile delta adds two workspaces and pins Zod 4.6.7 with integrity. Hosted Linux execution, registry advisory checks and publisher review remain outside this review. Reserved benchmark files were handled only by the repository's freeze checks.
