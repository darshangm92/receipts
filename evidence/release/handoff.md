# Release handoff

**Gate D failed.** [Deployment evidence and recovery](corrected-01/PAGES.md) distinguish the corrected repository dashboard from the still-historical public site. A second dispatch requires explicit authorization.

**Corrected hosted checkpoint.** [Two new demonstration PRs](corrected-01/RESULTS.md) produced four successful evaluation attempts and four successful advisory runs on trusted revision `c526d70854772c35173553c2b4064462b1719d0c`. Both comments updated in place. Ten units was Proven. Eleven units was Contradicted under detection 1.1.0. Local and Linux verification passed 793 tests across 35 files. The [historical dashboard](https://darshangm92.github.io/receipts/) has not been promoted. See the Gate D result above. No release or submission.

## Owner submission checklist

On 30 December 2026 the owner chose to submit personally as soon as the project and evidence are ready. The owner attended on 22 December 2026. The form requires both starting and submitting within one month. The first repository commit is dated 23 December. The screenshots give no exact cutoff hour or timezone. The owner confirmed Codex-only development and selected [MIT](../../LICENSE), reporting no competition-specific license. The license applies to the current project source. Keep third-party notices with distributed code.

The following fields come from the owner's single-page form screenshots. Keep personal fields, raw conversations and the screenshots out of Git.

1. The owner confirms the Google response email and supplies their name, Codex registration email and workshop attendance date privately.
2. Enter the project title and [public repository](https://github.com/darshangm92/receipts). Check public access to source, commit history, AGENTS.md and tests. Verify that the project is new, individual and free of confidential employer code, customer data and credentials.
3. Prepare one supported [Codex Evidence Pack](codex-evidence-pack.md) file of at most 10 MB. The form asks for the full chat and response history, timing, models, reasoning effort, token usage and capabilities. Reconcile the summary with available project records privately. Redact sensitive material and disclose any missing records or telemetry. Verify the accepted file type before upload. The repository summary alone does not provide a complete transcript.
4. Supply a live project URL or runnable release link and clear [setup instructions](judge-guide.md). Verify the exact public revision and accessible evidence. The historical [dashboard](https://darshangm92.github.io/receipts/) predates the accepted corrections.
5. The owner reviews the single file and links, uploads the file, submits the form and keeps the emailed response copy. No automatic submission or account action is authorized.

The local A1 commit `788903e158cbd6329c6b61cfe3e10773ed1388c0` and earlier packages predate this license. A distribution containing these updates needs its own revision and checksum. The following checkpoints preserve the evidence available at each date.

## Local corrective candidate

Use [the corrective report](../phases/full-review-corrections.md) for the new executable and offline rehearsal. The prior P10, hosted and Pages records below describe earlier revisions. The independent retest passed on `1934cef` and the owner accepted local engineering including S1 and S2. The corrected hosted examples now have a separate [verification record](corrected-01/RESULTS.md). Public dashboard deployment and release remain pending.

P9 used evaluator `0c685272067616582d6e94cd63a9a1cf506b490a`. Pages was verified at `e1073cd69fe6a2ccbf9236362a68a0f403cb0148`. Neither record verifies the accepted corrections. Review distribution rights and the owner checklist above before public promotion.

## P10 acceptance

The owner accepted P10 on 29 December 2026 after an independent **PASS** for `7ab3a4f136ae8852b4339eb676f2776f06f3854d`. The matching handoff checkpoint is `3c67ecf611c3bc750edfc96b9c76ccafe5050b10`. Use the [supplied bundle](judge-guide.md#supplied-bundle) or the [conditional public checkout](judge-guide.md#conditional-public-checkout) to reproduce that executable.

The independent review used Codex GPT-6 with effort unavailable. A clean detached clone passed 494 tests across 27 files, including the 70 focused tests. All 46 advisory and provenance controls and 17 diagnostic controls passed. Both release modes reproduced the supplied bundle byte for byte. The authorized full check verified four hosted attempts, both current advisories and signed-out Pages at `e1073cd`. The [corrective findings](../phases/10-r123.md#corrective-worklist) are closed. The [original ZIP limitations](hosted-verification.md) and [freeze chronology limits](../phases/10-corrections.md) still apply.

Acceptance covers integration into main. The existing deployment remains separate. Organizer requirements and final submission approval are still open. Earlier handoffs below describe the state at each checkpoint.

## R1–R3 retest candidate

Give the reviewer the [supplied bundle](judge-guide.md#supplied-bundle), adjacent `SHA256SUMS` and **this later checkpoint separately**. The executable is `7ab3a4f136ae8852b4339eb676f2776f06f3854d`. The owner copy is `.receipts/p10-r123/handoff/7ab3a4f/receipts.bundle`, 1,347,692 bytes, SHA-256 `22e780265a4da11cfdd132063aaea848e47abb72ecd31b62d77baae6a1db0d4b`. Check the external hash before cloning. The documentation checkpoint is the commit introducing [the corrective record](../phases/10-r123.md), identifiable with `git log -1 --format=%H --diff-filter=A -- evidence/phases/10-r123.md`. The older handoff inside the bundle predates these results.

Builder PASS for independent retest. Both release modes produced identical bytes. The detached bundle clone verified 248 paths, 33 reachable commits, P2/P7 ancestry, strict object integrity and a clean tree. The clean source clone passed 494 tests, both demos and read-only hosted and signed-out Pages verification. The existing deployment remains `e1073cd69fe6a2ccbf9236362a68a0f403cb0148`. No new release is available through [conditional public checkout](judge-guide.md#conditional-public-checkout). Independent retest, owner acceptance, publication and organizer gates remain open. No submission.

The sections below retain the previous delivery records and their historical review states.

## P10 corrective distribution

**Executable candidate** `9b2721cf28a8a7498324f900c7ae0cf4f80f630c`, child of `959c01c`. Supply this checkpoint separately with the owner's `.receipts/release-handoff/9b2721c/receipts.bundle` and adjacent `SHA256SUMS`. The bundle is 1,336,335 bytes. SHA-256 is `b92fe6ace12145323297af39f8ed4d063167743f9e9abe61f05738c64c88003d`. Git verified complete history. A fresh clone checked out exactly that detached HEAD with 30 commits, 245 tracked files and clean status. The original delivery remains intact.

This later documentation commit is outside the bundle. Resolve it in the owner checkout with `git log -1 --format=%H -S9b2721cf28a8a7498324f900c7ae0cf4f80f630c -- evidence/release/handoff.md`. Give judges the executable SHA above for checkout. [Corrective test ledger and limitations](../phases/10-corrections.md)

Clean installation, 459 tests, both CLI results, both release modes, the rebuilt Action, four hosted attempts, two complete current advisories and signed-out Pages passed. Public main was `72d7317a0a9183d169902055f7d69c0edaeb8066`. The matching dashboard remains deployed from `e1073cd69fe6a2ccbf9236362a68a0f403cb0148`. No corrective commit was pushed or deployed. Independent corrective review and owner sign-off are pending. Submission is blocked and has not occurred.

Use the [supplied bundle](judge-guide.md#supplied-bundle) with its external checksum and the candidate SHA from the matching later checkpoint. The [conditional public checkout](judge-guide.md#conditional-public-checkout) is unavailable until owner-authorized publication and independent verification. At correction start, public main was P9 `72d7317`, Pages served `e1073cd`, and neither local P10 revision below was on main. No P10 release has been published.

The independent review recommended PASS for P1–P9 including P5-M03, CONDITIONAL PASS for P10 and CONDITIONAL PASS overall. Owner acceptance and independent review of the correction remain separate decisions. Confirm the organizer gates below, attachment formats and limits, eligibility and any video or social requirements before submission.

## Original candidate and checkpoint

The following record describes the original candidate and decisions at `959c01ccdd10b9b3cfbe2168d7adb2a0dfed3d36`. Its checksum applies only to `1b7b36d`.

| Item          | Verified revision                          | Evidence                                                                                                                                              | Owner action                                                                                                  |
| ------------- | ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| P5-M03        | `7a23047ddf30886181b389f520af9b705270039c` | [Defect reproduction, offline driver and both freeze comparisons](../phases/05-m03.md)                                                                | Independent corrective re-review and sign-off. Paid extraction remains disabled.                              |
| P9            | `72d7317a0a9183d169902055f7d69c0edaeb8066` | [Original attempts, captured receipts, permissions and isolation](hosted-verification.md)                                                             | Independent review and owner acceptance.                                                                      |
| Pages         | `e1073cd69fe6a2ccbf9236362a68a0f403cb0148` | [Successful deployment](https://github.com/darshangm92/receipts/actions/runs/52202980836) · [Live dashboard](https://darshangm92.github.io/receipts/) | Publicly reachable and checked signed out.                                                                    |
| P10 candidate | `1b7b36dea0086c6fe3a1d8487471816f3df6690b` | [Judge guide and release notes](judge-guide.md) · [Codex Evidence Pack](codex-evidence-pack.md)                                                       | Confirm organizer details and complete independent release review. Owner controls publication and submission. |

The executable handoff is a full-history Git bundle. Its SHA-256 is `66f7fb9b53183f4f9aaeb81a89f7ed9f5730920b1d99dfea07410c27684015c0`, with 1,199,499 bytes and 240 tracked paths at the candidate. The owner workspace contains `.receipts/release-handoff/1b7b36d/receipts.bundle` and its adjacent `SHA256SUMS`. The checksum was verified again after copying. A separate clone from the delivered bytes checked out the exact candidate. The package includes the Action, its Zod notice, dashboard license notices, fixtures, lockfile and judge instructions. That historical bundle had no project-wide license grant. No new registry-backed advisory audit was performed.

The candidate differs from deployed Pages in the release verifier, npm script, Zod notice, release and judge documents, progress records and deployment metadata. Dashboard sources, index, linked evidence and runtime dependencies match the deployed revision. The CLI reproduced Proven and Contradicted with four observations each. The guarded extraction accounting check and frozen P7 metrics remain at the revisions above.

## Engineering verification

Windows x64, Node 24.15.0 and npm 11.12.1. Each clean install used the repository lock, disabled lifecycle scripts and a populated local tarball cache. Both installed 155 packages. The initial aggregate command overlapped the tail of the first installation and exited 0. For the acceptance result, a fresh clone of the delivered bundle ran `npm.cmd ci` to completion and then `npm.cmd run verify` sequentially. All 427 tests across 25 files passed, alongside formatting, lint, type checking, builds, label hash checks and byte-for-byte Action verification. The packaged Action is 124,609 bytes with SHA-256 `eea6f7e07f35d5d252faba21ed87ac8f0c2d547f31afa04f4347ea608a403775`.

Full `npm.cmd run verify:release` from the clean candidate exited 0 in approximately 194 seconds. Both CLI demos reproduced, the bundle verified and cloned, and the recorded hosted attempts and signed-out deployment passed again. A dirty-checkout control failed as expected. Nine independent signed-out HTTP checks returned 200 for the repo, two PRs, four attempt links, deployment run and project URL. The signed-out browser also checked both claim routes after reload and each pinned test link. [Ten-unit public receipt](hosted-ten.png) · [Eleven-unit public receipt](hosted-eleven.png)

Builder self-review used Codex GPT-6, effort unavailable. Implemented, locally verified, externally verified and deployed each have evidence at the revisions above. The deployable dashboard and public PR evidence are available to judges now. P10 engineering verification passed. Full phase acceptance and submission readiness are pending.

The bundle-clone local release rehearsal also exited 0. Both CLI results matched again and its rebuilt 1,199,499-byte bundle had the same SHA-256 as the delivered artifact.

## Historical P10 organizer and owner gates

The [challenge](https://www.geeksforgeeks.org/build-with-codex-access-code) and [programme FAQ](https://www.geeksforgeeks.org/build-with-codex) confirm the public deliverables and general eligibility. The owner’s workshop confirmation supports the workshop date. The form returned HTTP 401 signed out, and the in-app browser host was unavailable. Automatic approval review rejected opening a link from the private Starter Kit email because it would disclose personalized tracking parameters. An organizer-provided public or sanitized kit can close the six intermediate stage names, evidence template and form fields. The exact contest deadline, timezone, relationship to the certificate cutoff and any additional restrictions still need confirmation. The 22 January 2027 date is an estimate.

Implemented features and local, hosted and deployed checks each have recorded evidence. Submission readiness awaits the missing organizer details, independent reviews and owner sign-off. No release tag, published GitHub Release or contest submission has been made. The P10 engineering candidate and this checkpoint are local handoff material.
