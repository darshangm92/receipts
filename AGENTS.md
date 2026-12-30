# Receipts — repository instructions

**Mission.** Check whether specific PR claims have reproducible test evidence. Prioritize trustworthy regression comparisons, understandable limitations and safe GitHub automation. The owner has final approval. Read PLAN.md §§5–8 and the active phase in §§21–22 before work.

## Corrective verification

Read [the corrective report](evidence/phases/full-review-corrections.md) before retesting. Detection 1.1.0 derives the historical relationship from reviewed operands and the pinned pricing source. Keep the proposed assertion, head, legacy flags and artifact outside that oracle. Recheck commit parent completeness, candidate dominance, tree identity and the final live PR read across evaluator and reporter. Keep the 64-commit, 16-parent and 60-second bounds and fail closed on unresolved graphs. Preserve strict replay feasibility and distinguish recorded, stipulated and fresh execution. Verify the two destination-scoped transitions with `npm run test:e2e -- ledger.spec.ts --grep "quote to" --repeat-each=20` after the dashboard build. Use the separate approved P7 checkout only for historical benchmarking. Prior hosted checks do not cover the corrected executable.

## Start and recover

- Stage 0B contains only PLAN.md and AGENTS.md. Wait for **APPROVE PLAN — START PHASE 1** before initializing Git, installing dependencies, coding or creating other files.
- After approval, read PROGRESS.md if present, check the workspace and `git status --short --branch`. An empty non-repository is expected only before initialization. Compare the last verified SHA with actual history. Preserve unrelated changes. Resume from the earliest unverified acceptance criterion.
- After plan approval handle ordinary reversible local work and successful phase commits autonomously. Continue independent work around blockers. Ask once for grouped, scoped authorization before external account changes, sign-in, credential provisioning, public repo creation, pushes, remote PRs/comments, deployments, publishing releases, paid usage, destructive operations or final submission. Do not repeat previously granted permissions.
- Pause for material changes to architecture, security, budget, scope or acceptance criteria. Never request credentials in chat. Record outstanding approvals without storing credentials.

## Repository map and defaults

- `packages/core` owns Zod contracts, evidence adapters, deterministic pure rules and rendering. Keep GitHub and model SDKs outside decision code.
- `packages/cli` runs local evaluation, demos and replay. `packages/action` owns Node 24 entry points, GitHub events, API access and reporting.
- `fixtures/mini-cpq` contains pricing logic and scenarios. `eval/golden-prs` holds independent labels and metrics. `apps/dashboard` consumes sanitized static receipts.
- `tests/` contains cross-package checks. `evidence/` contains reviewed public material. `.receipts/` is ignored local scratch. Keep actual secrets, raw conversations and sensitive screenshots out of Git.
- Use Node.js 24 and npm 11 workspaces with one root lockfile. Discovery used Node 24.15.0 and npm 11.12.1 on Windows x64 PowerShell 5.1. Verify Linux hosted CI separately. Prefer platform-independent Node scripts, argument arrays and paths. Use `npm.cmd` if PowerShell blocks npm.ps1.
- Keep strict TypeScript, explicit boundary types, small modules and stable error codes. Avoid unchecked casts, implicit any, swallowed errors and mutable global state. Validate external data with versioned strict schemas. Minimize dependencies, review scripts, lock versions and inspect lockfile changes.

## Commands

**P1 through P8 commands are implemented and locally verified. P9 hosted and Pages commands have also passed against real runs and the deployed revision.** Use the accepted P7 revision for historical benchmark commands. Later commands are planned and become usable only when the named phase adds and verifies them. Run from the root. In each phase synchronize this table, PLAN.md and README.md with actual scripts. Do not mark missing commands as passing or add no-op scripts.

| From | Purpose | Commands |
| --- | --- | --- |
| P1 | Establish lockfile once, then clean installation | `npm install`, `npm ci` |
| P1 | Formatting, lint and types | `npm run format:check`, `npm run lint`, `npm run typecheck` |
| P1 | Unit tests, build and aggregate checks | `npm test`, `npm run build`, `npm run verify` |
| P2 | CPQ tests, scenario controls and frozen labels | `npm run test:cpq`, `npm run test:scenarios`, `npm run eval:labels` |
| P3 | Contracts, integration and demos | `npm run test:contracts`, `npm run test:integration`, `npm run demo -- boundary`, `npm run demo -- already-green` |
| P4 | Rules and development evaluation | `npm run test:rules`, `npm run eval:dev`, `npm run replay -- evidence/p4/mixed/receipt.json`, `npm run assess -- evidence/p3/boundary/receipt.json evidence/p4/claims.json` |
| P5 | Offline extraction only | `npm run test:extraction`, `npm run eval:extraction:mock` |
| P6 | Action packaging, mocks, security and drift | `npm run build:action`, `npm run test:action`, `npm run test:security`, `npm run check:bundle` |
| P7 | Frozen suite after rules freeze | `npm run eval:golden`, `npm run eval:repeat -- --runs 3` |
| P8 | Development servers, separately | `npm run dev:cpq`, `npm run dev:dashboard` |
| P8 | Browser setup, build and Playwright | `npx --no-install playwright install chromium`, `npm run build:dashboard`, `npm run test:ledger`, `npm run test:e2e` |
| P9 | Authorized hosted checks | `npm run verify:hosted`, `npm run verify:pages` |
| P10 | Clean release verification | `npm run verify:release` |
| S1 optional | Diff coverage controls | `npm run test:coverage`, `npm run demo -- coverage-gap` |
| S2 optional | Mutation controls | `npm run test:mutation`, `npm run mutate:cpq`, `npm run demo -- surviving-mutant` |

S1 commands are implemented for the pinned local coverage-gap fixture. Keep the selected and broad processes separate. Recheck the pinned transform identities, TS hunks, ordered decision spans and invocation bounds when reviewing a fixture or dependency change. Validate required and forbidden execution per group, even when peer evidence is absent. Preserve both genuine V8 redirection controls in `npm run test:coverage`. See [S1 corrections](evidence/phases/s1-corrections.md) for replay compatibility and [final corrections](evidence/phases/s1-final-corrections.md) for retesting.

The source directory `packages/core/src/evidence/coverage/` matches the root coverage-output ignore pattern. Both npm formatting commands explicitly use `.prettierignore`. Keep generated data out of that scope and explicitly stage only reviewed source files.

The owner requested combined S1 and S2 review. S2 commands are included in the accepted local history. See the [mutation report](evidence/phases/s2-diff-mutation.md). Keep StrykerJS generation in the trusted child, compare ordered candidates and generated switch digests, and isolate the selected and additional wholesale tests. Preserve two original and two dry controls per group. Recheck [the oracle](evidence/s2/oracle.md) before changing the pinned profile. Keep the full campaign out of aggregate verification. The independent feature reviews recommended PASS. Independent corrective retesting passed at `1934cef`. The owner accepted local engineering including S1 and S2. Reverify hosted operation on matching trusted code before promotion.

Keep installation, live provider requests, remote writes and deployment out of routine verification scripts. `npm run eval:extraction:live` requires explicit approval of data, provider, budget and secure credentials. No live traffic in deterministic CI.

## Evidence invariants

1. AI may extract claims only. Validate quotes against source spans, reject invented details, log extraction errors and keep mocks identifiable. Never treat model output as observed evidence or permit it to choose a verdict.
2. Pin actual PR head, base tip and merge base. Compare identical eligible test blobs against separate revisions. Verify the overlay manifest and unchanged base production, configuration and dependencies. Never introduce head production code into base. Use disposable, bounded runs with cleanup restricted to known scratch paths.
3. Tie each verdict to case IDs, direct observations, rule version and reasons. Test names and line hits alone do not prove relevance. Separate stable assertion failures from crashes, missing APIs, skips, configuration errors, timeouts and flaky results.
4. Apply PLAN.md §13 by claim type. Missing evidence cannot contradict a claim. Preserve unavailable, inconclusive, not applicable and not run states. Never claim exhaustive proof. Keep reporting advisory unless separately authorized.
5. Optional coverage must be source-mapped and attributable. Keep invalid, timed-out, excluded, uncovered, unevaluated and suspect-equivalent mutants out of credited kills. Publish denominators, exclusions and completion.
6. Keep expectations independent. Freeze labels before predictions. After P2 freeze, keep eval/golden-prs/holdout out of development, prompt examples and tuning. Routine verification hashes its bytes only. Open it for evaluation only after the P7 rules freeze. Never fabricate results, report unexecuted tests as passing, weaken assertions to pass, disable failing tests without an approved reason, change expected labels to fit results, or present simulations as live evidence.

## Security requirements

- Treat PR code, descriptions, filenames, logs, model text and artifacts as untrusted data. Never interpolate them into shell commands or workflow scripts. Redact and escape output. Restrict links and reject path escapes, unsafe archives, unexpected schema versions and oversized inputs.
- No automatic fork execution. Enforce eligibility and least privilege. Keep untrusted code in credential-free, resource-limited, network-disabled disposable isolation. Worktrees alone provide no security boundary. Native local execution is only for trusted fixtures. Fail closed if isolation is unavailable.
- Never execute PR code in privileged jobs. Use a pinned trusted evaluator and separate default-branch reporter. Validate run, workflow, repository, PR, SHAs, attempt and payload independently. Recompute verdicts and render safe output. Only update an owned comment for the current PR. Never run downloaded artifacts, trust supplied destinations or share privileged caches.
- Never expose credentials, commit secrets or local environment files, or publish raw logs or private material. Review the staged diff for leaks. Use trusted builds and reviewed data for Pages.

## Phase completion and Git

- Add positive, negative, boundary and failure-path checks with each change. Run the phase commands, applicable regression suites and `npm run verify`. Do not skip a failing requirement silently. Keep acceptance evidence with actual counts, limitations and reproduction steps.
- Review correctness, security, reliability, maintainability, tests, performance, evidence, regression risk and documentation. Prefer separate review contexts when supported. Label self-review honestly. Record severity, file location, impact, fix and retest. Resolve blocking findings before PASS.
- Maintain PROGRESS.md after approval with phase, completed work, latest verified commit, decisions, results, defects, limitations, approvals and next action. Record actual model and effort where known and link sanitized phase evidence. Never invent screenshots, timestamps or reviewer identities.
- Inspect `git diff`, `git diff --check`, then stage intended paths explicitly and review `git diff --cached` and `git diff --cached --check`. Preserve unrelated work. Never overwrite user changes, backdate commits, manufacture history or rewrite published history without permission.
- Commit each passing phase with a meaningful `type: description` message. Never create a misleading completion commit. Verify `git rev-parse HEAD` and final status. Record the hash in the phase report and subsequent durable checkpoint. Report status, implementation, verification counts and evidence, findings, Git details, owner action and next phase. Distinguish local, hosted, deployed and submission-ready states.

P9 read-only commands are implemented and passed. Their local injected controls and actual hosted outcomes are tracked in evidence/release/hosted-verification.md. P10 implements `npm run verify:release` for clean release candidates. Add `-- --local` for the offline rehearsal. See the judge guide in evidence/release/. Keep live checks separate from npm run verify.

Gate C uses [corrected hosted verification](evidence/release/corrected-01/README.md). `npm run verify:hosted` requires the separate corrected policy and both complete pairs. The [Gate D dashboard report](evidence/release/corrected-01/PAGES.md) records corrected hosted PRs #3 and #4, the [archived P9 ledger](evidence/release/historical-ledger/index.json) and the failed Pages deployment. The repository includes the corrected dashboard and two local pilots. The public site still serves P9. Use the versioned corrected Pages record only after a successful deployment. Another dispatch needs separate approval.
