# P8 quote calculator and receipt history

**Local builder PASS · 27 December 2026.** Codex (GPT-6 family, exact model and effort unavailable) performed implementation and self-review. The approved objective was to let a reviewer “Trace displayed evidence to its originating receipt, test case, rule and source where available.” The starting revision was `64984fa2788a4002dcf0981a982fc12c1b73d538`. The [durable checkpoint](../../PROGRESS.md) records the implementation commit. Independent review and owner approval are pending.

## Reproduction and interpretation

Use Node 24.15.0 and npm 11.12.1 from the root. Run `npm ci`, `npx --no-install playwright install chromium`, `npm run build:dashboard`, `npm run test:ledger`, `npm run test:e2e` and `npm run verify`. PowerShell can use the .cmd launchers. The [README](../../README.md) has both dev entry points. This is a local static demonstration with advisory decisions.

The [quote](../../fixtures/mini-cpq/src/Quote.tsx) calls the existing fixture functions. At ₹100 per unit, the inclusive discount produces ₹900, ₹900 and ₹990 for 9, 10 and 11 units. The bundle gives ₹2 off the accessory only when both items are selected. The combined example shows ₹1,000 → ₹900 → ₹855. The rounding example keeps 13.5 paise until the final half-up result of 14 paise.

- [Boundary](../p3/boundary/receipt.json) recorded two base mismatches at ₹1,000 and two head passes at ₹900 against ₹900 expected. The [test](../../fixtures/mini-cpq/scenarios/boundary.ts) distinguishes the exclusive and inclusive thresholds. Claim `boundary-1` is Proven.
- [Already green](../p3/already-green/receipt.json) recorded ₹990 on all four attempts against ₹990 expected. The [test](../../fixtures/mini-cpq/scenarios/already-green.ts) passes on the defective base. Claim `already-green-1` is Contradicted because it asserts detection. Both use direct-regression v1.0.0 and two attempts per side cannot exclude all flakes.
- [Mixed](../p4/mixed/receipt.json) contains two stipulated feature claims, with head outcomes only. Its visible synthetic label and missing base cells reflect that source. It contributes to history but never to quote matches. Nine units have no matching local receipt.

## Data and security review

The [promotion script](../../scripts/public-ledger.ts) pins three source hashes, validates P3 and replays P4 offline. It projects claim, rule, case, assertion and provenance fields into a [reviewed index](../../apps/dashboard/public/ledger/index.json) with three content-addressed JSON files and two SHA-256-named plain-text test sources. Original receipts remain in evidence. Coverage and mutation are explicitly not run. The local UUIDs identify fixture runs. No GitHub URLs, hosted runs or timestamps were available for these sources.

The [index schema](08-browser/index.schema.json) and [record schema](08-browser/record.schema.json) describe structure. The [Zod contracts](../../apps/dashboard/src/ledger.ts) also enforce reference, uniqueness and consistency constraints. The [loader](../../apps/dashboard/src/load.ts) checks a reviewed nonempty index digest, paths, identity, provenance and record digests. It rejects redirects, limits files to 64 KiB and displays errors on incomplete loads. An empty index yields an empty history. All visible counts use validated claims and distinct receipt IDs. No verdict is computed in React. The browser trusts the deployed application and verified build. A digest alone cannot authenticate the host.

The [build check](../../scripts/check-dashboard.ts) matched all six published data files byte for byte, checked the asset base and scanned the two bundles. The nine production files were HTML, CSS, JavaScript, the index, three records and two test sources. Inspected the output for raw logs, private paths, secret markers, untrusted HTML and execution adapters. The JS was 329.97 kB before compression and 100.51 kB gzipped. The [Pages workflow](../../.github/workflows/pages.yml) is a manual build check for protected main, with pinned actions and read-only contents. Hosted execution, publication and deployment remain outside P8.

## Verification

Windows x64, PowerShell 5.1, Chromium 161.0.8219.4. React and React DOM 19.3.1, React types 19.3.4 and DOM types 19.3.0, Playwright 1.66.1, axe-core 4.14.1 and direct Vite 8.4.5. The root lock added 129 lines. All previously locked non-root entries match. Installation scripts remained disabled. A disposable clean install of 155 packages reproduced the lock bytes.

| Command                                        |    Exit | Result                          |          Duration |
| ---------------------------------------------- | ------: | ------------------------------- | ----------------: |
| `npm ci` in disposable directory               |       0 | 155 packages                    |             8.8 s |
| `npx --no-install playwright install chromium` |       0 | Chromium available              |             2.3 s |
| `npm run dev:cpq`                              | Started | 5173 HTTP 200, Quote calculator |   315 ms to ready |
| `npm run dev:dashboard`                        | Started | 5174 HTTP 200, Receipt history  |   316 ms to ready |
| `npm run build:dashboard`                      |       0 | 9 files, reviewed bytes         |             2.7 s |
| `npm run test:ledger`                          |       0 | 50/50                           |             2.8 s |
| `npm run test:e2e`                             |       0 | 18/18                           | 13.4 s Playwright |
| `npm run verify`                               |       0 | 415/415 in 24 files             |     35.6 s Vitest |
| `npm run test:cpq`                             |       0 | 34/34                           |             2.8 s |
| `npm run test:scenarios`                       |       0 | 8/8                             |             9.2 s |
| `npm run test:contracts`                       |       0 | 102/102                         |             3.8 s |
| `npm run test:rules`                           |       0 | 68/68                           |             3.6 s |
| `npm run test:security`                        |       0 | 92/92                           |             3.8 s |
| `npm run test:action`                          |       0 | 9/9                             |             5.4 s |

Both dev servers were stopped after the browser probes. Direct counts overlap with the aggregate. Formatting, lint, types, build, label integrity and Action bundle drift passed. The [sanitized Playwright report](08-browser/playwright.json) retains test titles, results and timing. The full local HTML report is in `.receipts/playwright-report/index.html`.

## Browser inspection

The [browser suite](../../apps/dashboard/e2e/visual.spec.ts) checked 1280×900, 768×1024, 375×812 and 320×740. It also tested text enlargement at 640×900 with a confirmed 32 px root font. Reviewed wrapping, alignment, comparison tables, links and visible keyboard focus. No horizontal overflow, console failures or axe violations were observed in the tested views. The scan covered selected WCAG A and AA rules. Screen reader and physical-device testing remain unverified.

- Calculator on [desktop](08-browser/desktop-quote.png), [tablet](08-browser/tablet-quote.png), [mobile](08-browser/mobile-quote.png) and with [enlarged text](08-browser/enlarged-quote.png).
- Receipt history on [desktop](08-browser/desktop-history.png) and [mobile](08-browser/mobile-history.png).
- [Proven](08-browser/desktop-proven.png), [Contradicted](08-browser/mobile-contradicted.png), [expanded trace](08-browser/desktop-trace.png), [keyboard focus](08-browser/keyboard-focus.png) and [missing receipt](08-browser/missing.png).

## Builder findings and retests

| ID     | Severity | Location and observed impact                                                                                                                   | Correction and retest                                                                                                                                  |
| ------ | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| P8-M01 | Medium   | `packages/core/src/git/files.ts:36` pinned the previous root lock. New dependencies would block local comparisons.                             | Retained original comparison bytes and separately pinned the current installation. Both fixture integration cases and lock compatibility tests passed. |
| P8-M02 | Medium   | `apps/dashboard/vite.config.ts:7` returned HTTP 200 HTML for a missing JS asset.                                                               | Disabled SPA fallback. The production asset probe returned 404 and direct fragment routes passed.                                                      |
| P8-L01 | Low      | `apps/dashboard/vite.config.ts:6` shared a dependency cache. Concurrent dev servers collided on rename.                                        | Per-mode caches. Both pages returned 200 with local data.                                                                                              |
| P8-L02 | Low      | `apps/dashboard/src/style.css:231` allowed Reset to split across lines.                                                                        | Fixed button shrinking. Desktop, tablet and mobile inspection confirmed one line.                                                                      |
| P8-L03 | Low      | `apps/dashboard/e2e/ledger.spec.ts:174` reused a fragment without reloading. `fixtures/mini-cpq/e2e/quote.spec.ts:6` matched two live regions. | Reloaded per injected payload and named the quote status. The first 13/16 run became 16/16 after corrections.                                          |
| P8-L04 | Low      | `apps/dashboard/e2e/visual.spec.ts:97` initially applied a lower-specificity enlargement rule. The screenshot showed normal text.              | Used the root selector, relative sizing and an explicit 32 px assertion. The targeted test and final 18/18 run passed.                                 |

## Historical integrity

Compared each manifest entry by SHA-256 against accepted P7, P8 start and the final tree. Both manifests are byte-identical across these revisions.

- Original 47 entries. Six pre-existing P7 corrections affected `eval/golden-prs/golden.ts`, `packages/cli/src/replay.ts`, and `packages/core/src/` files `contracts/assessment.ts`, `evidence/replay.ts`, `render/advisory.ts` and `rules/attribution.ts`.
- Corrective 51 entries. All match accepted P7. The only change at P8 start was the authorized P6-M01 correction in `packages/action/src/archive.ts`.
- Both manifests now differ from the P8 start in `package-lock.json` for the UI dependencies and `packages/core/src/git/files.ts` for the dual lock check. No unexpected drift. The archived [fixture lock](../p3/fixture-lock.json.txt) retains SHA-256 `54576dcb2496211e1e1581c856a26ea6ed2b9bc427875e40de83d26d249bcabe`.
- P2 hash verification returned `14a944fe26c23a68335635b1e77404291f8ad58711a19637f5269217db06b3a1`. Rehashing the stored normalized JSON using the original compact serialization returned `d0d1d291550a23cfbbc901f5852c4a243889833c5f1f36da7daeb00f3b578ff2`. No benchmark rerun or refreeze. Historical reproduction requires `030f49e7bfd39528cad0958f845a72dc584b1bfe`.

P5-M03 remains an accepted offline risk. Independent P8 review should focus on source attribution, integrity failures, responsive navigation and the fixture lock split. The owner retains approval.
