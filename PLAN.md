# Receipts — engineering and release plan

*AI agents say the tests pass. Receipts makes them show it.*

**Stage 0B · 23 December 2026 · Owner approved**

The owner approved local implementation. See §21 and PROGRESS.md for implemented commands and verified checkpoints. Dates are targets in IST.

## 1. Executive summary

Show two PRs that change the same pricing condition. Both pass on head. One test catches the original boundary error and the other passes on the broken code. A reviewer can open one comment, inspect the exact assertion outcomes and reproduce the comparison locally.

Ship a Node 24 GitHub Action, a local CLI, a small CPQ application, a labelled benchmark and a static receipt viewer. The first working CLI demonstration is due 30 December. The owner will submit as soon as the project and evidence are ready within the challenge window. Diff coverage and mutation analysis are independently optional after the regression release is secure.

## 2. Problem and product vision

A successful workflow says little about whether a PR's tests detect the claimed defect. Receipts separates what the author said, what ran and what the observations support. It can assess AI-authored and human-authored PRs. “Proven” always refers to a specific claim, named examples, revisions and ruleset. Passing examples cannot establish correctness for every input.

## 3. Target users and use cases

| User | Decision supported |
| --- | --- |
| Reviewer | Inspect whether the new assertion distinguishes the defective and fixed revisions. |
| Author or coding agent | Identify a missing boundary, weak assertion or incompatible test setup and rerun locally. |
| SDET | Compare false verdicts, reproducibility and execution cost across labelled scenarios. |
| Judge or hiring manager | Follow a real PR from description to evidence, then inspect the development and review record. |

## 4. Verified contest requirements

Checked 23 December 2026. The [GfG programme FAQ](https://www.geeksforgeeks.org/build-with-codex) describes an invitation programme for working software professionals with at least one year of full-time experience. It ties certification to attendance, building with Codex and successful submission. The [official challenge](https://www.geeksforgeeks.org/build-with-codex-access-code) describes a solo project addressing a real problem, using Codex throughout eight lifecycle stages from Understand to Automate.

- Supply a public GitHub repository with commit history and AGENTS.md, a Codex Evidence Pack covering stages and models, and either a live URL or a runnable release. The owner wants a live dashboard as well.
- The published window is one month after the workshop. The owner confirmed 22 December 2026. **22 January 2027 is a calendar estimate.** Neither the cutoff time, timezone nor month-counting convention has been verified. On 30 December the owner replaced the January planning targets with submission as soon as ready. The FAQ's shorter certificate window may differ.
- Judging awards 30 points for lifecycle depth, 25 for use of Codex capabilities, 20 for model and effort choices, 15 for the working result and engineering craft, and 10 for originality and problem value.

**30 December update from the owner’s [submission form](https://docs.google.com/forms/d/e/1FAIpQLScmhNGybHj5MBDIqfYy_u_bZWBR7xec9_VbiInaSVbRYESVjg/viewform) screenshots.** Start and submit a new individual project within one month of the workshop. Keep the project public and free of confidential employer code, customer data and credentials. Supply source, history, AGENTS.md and tests, a [Codex Evidence Pack](evidence/release/codex-evidence-pack.md) covering all eight stages, and a live URL or runnable release with clear setup instructions. The form accepts one supported evidence file up to 10 MB. Its extensions are unspecified in the screenshots. GitHub Actions, scheduled tasks, skills and Codex PR review are optional.

The owner requires Codex-only development, confirms Receipts was developed entirely in Codex, and selected the [MIT License](LICENSE). The owner reports no competition-specific license. The owner alone handles the [submission checklist](evidence/release/handoff.md#owner-submission-checklist), upload and final submission.

## 5. Approved decisions and assumptions

Owner selections are recorded below. Detailed policies, numeric limits and acceptance targets in this plan are proposals for plan approval. No selection authorizes external writes or paid usage.

| Answers | Decision |
| --- | --- |
| 1A, 2A | Owner submits as soon as ready within the challenge window. Use the confirmed VS Code Codex extension model list and log actual settings. |
| 3C, 4A | Regression-first MVP. Node 24, npm workspaces, strict TypeScript, Vitest, Vite, React, Playwright. |
| 5A | Optional OpenAI Structured Outputs adapter. Offline operation by default. Separate spending approval. |
| 6A, 7A | Isolated worktrees with test-only overlay. Explicit references plus deterministic relevance checks. |
| 8A | If stretch work fits, use source-remapped Vitest V8 diff coverage and bounded StrykerJS. 3C governs release scope. |
| 9A, 10A | Advisory verdicts. Automatically evaluate eligible same-repository PRs only, isolate code and separate reporting. |
| 11A, 12A | Four CPQ rule families. Target 24 independently labelled scenarios including a reserved holdout. |
| 13A, 14A, 15A | Pages with curated JSON, personal public `receipts` repo after approval, phase evidence and independent review where available. |

Planning assumptions include a small CLI sharing the core, Linux GitHub-hosted runners and a narrow Vitest compatibility profile. The first supported target uses plain TypeScript pricing functions with deterministic inputs, a pinned test harness and no external services. Validate the profile against a second tiny non-CPQ example before describing wider compatibility.

## 6. MVP scope

1. Accept a PR title and body plus immutable Git revisions. Parse explicit claims offline or consume separately extracted, validated claims. Resolve test IDs and production symbols.
2. Evaluate eligible changed Vitest cases against both revisions. Record structured assertion failures, stable passes, skips and inconclusive runs. Produce versioned JSON and Markdown via CLI and Action.
3. Publish one updatable advisory PR comment. Link the run, downloadable artifact, relevant source and reproduction instructions.
4. Deliver the four CPQ examples, golden evaluation, security checks, browser-tested static ledger, runnable release and evidence pack. Provide an optional live extraction adapter with mock contract tests. Real model performance remains unmeasured until separately authorized.

**Minimum viable submission if time contracts.** Preserve the public history, agent instructions, eight-stage evidence, runnable CLI and Action, two real contrasting boundary PRs, tested report publishing, independently labelled regression controls and security boundaries. Use a runnable tagged release if Pages is unavailable. Obtain owner agreement before dropping any agreed MVP acceptance criterion. A fallback submission can leave the portfolio project incomplete.

## 7. Stretch features

After protecting the release candidate, use spare time for S1 diff coverage, then S2 changed-line mutations. Each has independent acceptance checks. Only publish measured data. Keep the original ruleset available and show optional evidence alongside regression findings. If time runs short, record a deferral and retain explicit “not run” states. Further adapters, historical trends and automatic ledger promotion are future work.

## 8. Explicitly excluded scope

No Salesforce org, Apex execution, universal language support, arbitrary PR install scripts, external fork execution, merge enforcement by default, automated merging, model-assigned verdicts, exhaustive semantic proof, hosted database, automatic contest submission or public posting of private chats. Do not claim to defeat malicious tests that deliberately simulate valid outcomes.

## 9. Architecture and component responsibilities

| Boundary | Owns | Must remain independent of |
| --- | --- | --- |
| `packages/core` | Zod contracts, claim normalization, diff and overlay policy, runner interfaces, classification, mapping, pure verdicts and renderers | GitHub authentication, model SDKs in the decision layer |
| Core adapters | Git, worktrees, Vitest observations, optional coverage and mutation collectors, text-only extraction adapter | Final verdict authority |
| `packages/cli` | Local inputs, replay, reproducible demos and artifact output | GitHub login for offline evaluation |
| `packages/action` | Node 24 entry points, event validation, job orchestration, GitHub metadata, upload and comment updates | CPQ-specific verdict shortcuts |
| `fixtures/mini-cpq` | Pricing library, quote UI, business examples and reproducible patch pairs | Engine internals |
| `eval/golden-prs` | Labelled cases, holdout protocol, metrics and drift reports | Generating expected labels from observed engine output |
| `apps/dashboard` | Static, accessible receipt history, claim detail and source links | Secrets, raw logs and arbitrary HTML |

Keep a one-way dependency from consumers to core. Export browser-safe contracts separately from Node adapters. Prefer small modules over separate packages for each check. Bundle the Action during a trusted release build and check distribution drift. Keep its execution separate from the target's Node installation.

## 10. Repository directory structure

Planned layout, introduced incrementally.

```text
Receipts/
  PLAN.md  AGENTS.md  PROGRESS.md  README.md
  package.json  package-lock.json  tsconfig.base.json
  .github/workflows/       ci, evaluate, report, pages
  packages/
    core/src/              contracts, claims, git, runners, evidence, rules, render
    cli/src/               evaluate, demo, replay
    action/                action.yml, src, dist
  apps/dashboard/          src, public/ledger, e2e
  fixtures/mini-cpq/       src, tests, scenarios, e2e
  eval/golden-prs/         cases, labels, holdout, metrics
  tests/                   integration, security, contracts
  scripts/                 verification and release utilities
  evidence/                index, phases, reviews, evaluation, release
  .receipts/               ignored local runs and temporary reports
```

## 11. Data flow and execution lifecycle

```mermaid
flowchart TD
  A[PR metadata and pinned revisions] --> B{Eligible?}
  B -->|No| C[Record reason and skip execution]
  B -->|Yes| D[Validate claims and test references]
  D --> E[Diff merge base to head]
  E --> F[Base plus test overlay]
  E --> G[Head with same tests]
  F --> H[Classify repeated observations]
  G --> H
  H --> I[Map claims to evidence IDs]
  I --> J[Pure rules and versioned receipt]
  J --> K[Artifact and advisory comment]
  K --> L[Reviewed ledger promotion]
```

1. Capture repository ID, PR number, base tip, actual PR head, event, run ID and attempt. Resolve the merge base after bounded history fetch. Use it as the comparison base to isolate the PR. Record all three SHAs. Never silently use the synthetic merge commit. Missing or ambiguous ancestry is inconclusive.
2. Preserve original text and offsets privately for validation. Publish only a safe, redacted excerpt and source reference. Resolve explicit claim IDs, test path, full title, input/output example and target symbol against observed metadata. Reject invented quotes or ambiguous IDs.
3. Parse NUL-delimited Git paths and zero-context hunks with rename detection. Permit added/modified regular test files under configured roots. For modified files, identify changed cases by comparing case definitions and execution IDs. Mark ambiguous shared edits unsupported. Reject path escapes, links, submodules, case collisions and unexpected file kinds.
4. Create detached worktrees in unique scratch space. Overlay only the selected head test blobs on base. Verify hashes of both test sets and that production, manifests, helpers, lockfiles and configuration on base remain unchanged. Record an overlay manifest. Reject incompatible harness or dependency changes. Never import production fixes through test helpers.
5. Run exact selected cases separately under a trusted Vitest configuration and frozen dependencies. Each run uses a fresh process, sandbox and writable scratch space. Collect structured runner results, assertion sites, counts, expected/actual values where safe, and the invoked target. Repeat twice per side for proposed strong evidence. Disagreement indicates suspected flakiness. Two matching attempts do not exclude all flakes.
6. Distinguish assertion mismatch from compile, import, dependency, missing API, setup, collection, configuration, crash, timeout and environment errors. Zero tests, skipped cases and unexpected IDs are inconclusive. An exit code alone never proves detection.
7. Evaluate per claim, render and archive. Guard comment updates with PR concurrency, fresh SHA checks and a stable marker on a bot-owned comment. Retry transient failures within bounds. Clean only recorded worktrees and scratch directories in a finally path. Surface cleanup failures and cancel child process trees safely.

### Optional measurements

**S1.** Intersect changed head lines with executable locations from source-remapped coverage for each selected test group. Include unexecuted source files. Count unique changed executable lines hit at least once divided by all mapped changed executable lines. Exclude comments, blank lines, removed lines and unchanged rename content. Retain rename paths and deletion counts. Show branch hits separately where mapping is reliable. Report a zero denominator as N/A. Unmapped or incomplete reports remain partial with known and unknown counts. Verify maps against hand-labelled examples. [Vitest coverage](https://vitest.dev/guide/coverage.html)

**S2.** Compare StrykerJS with a custom TypeScript AST mutator. Prefer its [Vitest runner](https://stryker-mutator.io/docs/stryker-js/vitest-runner/) for isolation, per-test selection and established operators. Prove line targeting and test attribution on a pilot before expansion. A custom engine would give finer control at higher validation cost. If the pilot fails, defer and seek approval before replacement. Use a clean passing control and changed executable ranges only. Select mutants deterministically, including comparisons, arithmetic and Boolean boundaries. Example cases include switching an inclusive tier to exclusive and reversing eligibility.

Count only repeatable relevant assertion kills and verified survivors in the scored set. Display killed / (killed + survived), or N/A when empty. Separately report invalid, timeout, no coverage, excluded, potentially equivalent and unevaluated counts and scored / eligible completion. Assign one primary outcome per mutant. Require review for equivalence suspicions and preserve raw outcomes. [Stryker's standard metric](https://stryker-mutator.io/docs/mutation-testing-elements/mutant-states-and-metrics/) counts timeouts as detected. Preserve its report separately. Partial scores cannot strengthen a verdict.

## 12. Claim and evidence data contracts

Use strict, versioned Zod schemas at every boundary. Publish JSON Schema for consumers, test round trips and reject unknown major versions. IDs are stable within a run. Validate uniqueness, reference integrity, lengths, ranges and enums. Deny unexpected fields in model and reporting inputs.

| Record | Required information |
| --- | --- |
| Claim v1 | ID, title/body source, exact excerpt and offsets, type, testability, target, input and expected observation if specified, declared test references, required evidence kinds, extraction mode |
| Observation v1 | ID, kind, revision, case ID, attempt, target, outcome, failure category, assertion location, safe expected/actual summary, duration, artifact reference |
| Check v1 | ID, claim IDs, collector version, status, evidence IDs, exclusions and reason codes. Optional raw coverage counts or mutant outcomes. |
| Decision v1 | Claim ID, rule ID and version, verdict, relevant evidence IDs, confidence limitations, rationale and next action |
| Receipt v1 | Schema version, evaluator release, source kind, repository/PR/run identity, SHAs, configuration digest, tool versions, selection manifest, extraction status, claims, observations, checks, decisions, overall assessment and reproduction parameters |
| Ledger v1 | Receipt ID, source kind, date, PR and SHA, safe summary, relative JSON path, digest, source run and artifact links |

Check states are completed, unavailable, inconclusive, not applicable and not run. Record the observed outcome separately. Keep execution status independent of verdict. Distinguish workflow, local, synthetic and replayed provenance. For extraction record mode, model if used, prompt/schema version, errors, token usage if available and redactions. Exclude secrets, raw environment, private prompts and unsanitized logs.

The comment contains a scope statement, overall counts, one row per claim, base/head results, optional measurement states, reasons, suggested next steps and trusted links. Bound long comments and link to the complete safe receipt. Archive `receipt.json` even for partial evaluations where safe. When extraction fails completely, report an assessment unavailable with no invented claims.

## 13. Initial verdict decision matrix

**Proposed v1 policy for approval.** Evaluate atomic statements separately. A “fix” describes an observable result. “This test catches the old bug” makes an additional historical claim. Require a stable test ID, bounded example and direct observation of the claimed operation for strong evidence. For the supported profile, link a direct call to the named exported function and its asserted return value using a restricted test syntax and trusted instrumentation. Record revision, module, actual call arguments and result. A named test, matching words, a mocked target or a hit in setup alone is insufficient. Unsupported wrappers and dynamic tests lower confidence.

| Claim | Proven within stated scope | Weak or Unproven | Contradicted |
| --- | --- | --- | --- |
| Specific regression fixed | Same relevant assertion on the stated example fails for the intended reason on base and passes on head, repeated consistently | Both pass with a relevant head example → Weak for the fix. Missing or incompatible base and no other support → Unproven | Repeatable direct head observation violates the stated expected result |
| Test detects previous defect | Stable base assertion mismatch plus head success and matching target | Partial mapping → Weak. No eligible test → Unproven | Exact referenced test consistently passes on the defective base under equivalent conditions |
| New behaviour | Relevant head example directly establishes the bounded result. No base failure required | Some examples only → Weak. No relevant execution → Unproven | Stable direct head result conflicts with the example |
| Refactor preserves a named example | Same relevant result on both revisions with a real assertion | Partial cases → Weak. Broad equivalence without bounded evidence → Unproven | Repeatable differing results for a specified preserved case |
| Named tests pass | Every named case ran successfully on head with stable identity | Skipped/partial scope → Weak if some support, otherwise Unproven | A named case repeatedly fails an assertion on head |
| Documentation, ambiguous or unsupported | No automatic Proven in v1 for prose correctness | Unproven with explicit unsupported reason, no inappropriate regression requirement | No automatic contradiction from missing evidence |

Apply integrity and comparability checks first. Discard invalid observations. Conflicting repetitions are inconclusive. Then apply direct reliable contradiction, complete required support, partial relevant support, otherwise Unproven. Independent valid head evidence can still support a head-only claim when base setup fails. Never infer that missing tests disprove the fix. Split conjunctions or record unmet scope. Additional unrelated passing cases cannot upgrade a verdict.

**Overall advisory summary.** Show counts and highest review priority, ordered Contradicted, Unproven, Weak, Proven. Show “all evaluated claims supported” only for a nonempty all-Proven set with complete extraction and required checks. Show partial or unavailable when appropriate. A runner error or failed publication has its own visible diagnostic and may fail the operational job. Verdicts alone never block merging by default. Offer an explicit opt-in policy for reliable contradictions after the owner approves calibration and enablement. Use no aggregate weights or implicit percentage gates.

## 14. Security and trust boundaries

Follow [GitHub secure use](https://docs.github.com/en/actions/reference/security/secure-use), [workflow event semantics](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows) and [untrusted checkout guidance](https://docs.github.com/en/actions/reference/security/securely-using-pull_request_target). Recheck at integration. Node 24 is a supported [JavaScript Action runtime](https://docs.github.com/en/actions/reference/workflows-and-actions/metadata-syntax).

```mermaid
flowchart LR
  E[PR event] --> P[Read-only eligibility and revision checks]
  P -->|Eligible| T[Disposable Linux runner]
  T --> S[Restricted test containers]
  S --> T
  T --> A[Untrusted observations artifact]
  A --> V[Default-branch workflow_run validator]
  G[GitHub API run and PR identity] --> V
  V --> R[Trusted rules and renderer]
  R --> W[Comment-only publisher]
  P -->|Fork or unsupported| U[Explicit skipped assessment]
```

- **Eligibility.** Use `pull_request` for evaluation. Require same repository ID, approved base, eligible author/branch policy and supported paths. Forks receive a skipped summary without executing code. Changes to CI policy, harness, dependencies or evaluator are outside automatic target evaluation. Test those changes separately in project CI. Never execute PR code via `pull_request_target` or `workflow_run`.
- **Evaluator.** Deny permissions by default, grant only contents read and necessary read metadata. Use a trusted pinned Action and harness, full commit pins for dependencies, an ephemeral GitHub-hosted Linux runner, no persisted checkout credentials, shared writable caches, secrets or privileged sockets in test containers. Feed source snapshots without Git metadata to a non-root, network-disabled container. Use read-only mounts, bounded scratch, dropped capabilities, no new privileges, memory, process and time limits. Keep credentials and runner command files out of the sandbox. Keep fixture dependencies frozen and prepared outside it. No fallback to unrestricted execution if isolation fails. Local native mode is for trusted fixtures only.
- **Trusted reporting.** A default-branch `workflow_run` job validates repository, event, expected workflow ID/path and trusted workflow content, run attempt, conclusion, artifact identity and size. Independently resolve a unique same-repo PR, current base/head and metadata via GitHub. Fail closed on stale, ambiguous or missing associations. Never take a destination PR, URL, verdict or Markdown directly from an artifact. Validate a single bounded JSON payload, safe archive paths, decompression limits, schema, check counts and links. Recompute decisions with trusted code. Use actions read, contents read and PR read for validation as needed. Only the final publisher gets PR write for the comment. No untrusted checkout, code, cache or shell in privileged jobs.
- **Extraction.** Offline is default. If enabled, run text-only extraction in a separate trusted context with no tool access or PR checkout. Validate against the exact PR text and never execute returned commands. Bind extraction to the same text revision as the evidence. Changes to descriptions invalidate stale mappings. Use environment-protected credentials after explicit approval. Do not put a repository-wide API secret in a project where untrusted same-repo workflow edits can access it.
- **Output.** Use fixed executables and argument arrays, reject unsafe refs, escape Markdown and HTML, suppress mentions and workflow commands, allowlist trusted URLs, sanitize errors and redact personal or secret-like content. Serve validated plain data. Audited promotion into Pages is separate from report generation.
- **Limits proposed for a small fixture.** Start with 10 cases per PR, 30 seconds per test process, 10 minutes per evaluation, 1 MiB uncompressed receipt, 2 GiB RAM and 128 processes per sandbox. S2 adds at most 20 mutants and five minutes. These bound resource consumption and allow repeat checks. Measure before adjustment. Report every omitted item. Do not silently sample and claim completeness.

**Residual risks.** Worktrees do not isolate processes. Same-repo contributors with workflow write access are a separate trust concern. Protect workflow paths, secrets and deployment environments before enabling automation. Schema and provenance checks cannot detect every fabricated assertion, altered runner or hostile test. Containers share the host kernel. Limit guarantees to supported cooperative repositories and preserve evidence origin. Reject suspect runs before publication. No general fork safety claim.

## 15. Test and evaluation strategy

Write expected decisions and business oracles before implementing the rules. Use Vitest unit tests, decision tables, boundary and property tests, temporary Git integration repositories, API mocks, schema compatibility checks, Playwright and actual hosted workflow runs. Exercise malformed artifacts, injection strings, path traversal, symlinks, stale SHAs, interference between tests, permissions, cancellation, reruns, cleanup and missing data. Test the evaluator independently of mini-CPQ business results.

**24 scenarios.** Use 18 development cases and six reserved cases, separated by scenario family or input variant. Include effective and already-green regressions, vacuous assertions, unrelated code, incomplete changed-line execution, a surviving mutation, misleading prose, unsupported claims, partial support, direct contradiction, feature, refactor, documentation, flaky tests, infrastructure failure and mixed verdicts. Add eight controls covering a missing API, setup failure, timeout, skip, renamed file, duplicate titles, prompt injection and stale evidence. Label optional observations separately so stretch omissions cannot inflate passing counts.

Record independently reasoned claim labels, expected links, failure classes and scope before seeing predictions. Freeze a reviewed label manifest with a Git revision and digest. Keep reserved inputs out of tuning and prompt examples. Open the holdout only after rules freeze, report it separately and log every subsequent evaluation. Public cases offer limited blindness. Require a documented oracle correction and independent review for label changes. Preserve previous scores and replace exposed holdouts for future releases.

| Metric | Calculation and treatment |
| --- | --- |
| Extraction | Match each atomic claim once by source span, meaning and type. Precision = correct / predicted. Recall = correct / labelled. F1 = harmonic mean. Missing output contributes missed claims. Report refusals and schema errors / requests. |
| Mapping | Correct claim–case links / predicted links and / expected links. Report unmapped claims. |
| Verdict accuracy | Exact matches / all labelled atomic claims, including expected Unproven. Missing decisions count as misses. Publish confusion matrix and per-class counts. |
| False positives and negatives | For each class, FP / actual negatives and FN / actual positives. Also report incorrect Proven / predicted Proven and incorrect Contradicted / predicted Contradicted, with raw counts. |
| Regression detection | Correct detections / confirmed regression-positive cases. False alarms / negative controls. Inconclusive positive runs count as misses. Report inconclusive rate separately. |
| Diff correctness, S1 | Compare reported executable and hit sets separately with hand-labelled locations. Report exact fixture matches / eligible fixtures, missing and extra lines, incomplete maps and N/A counts. |
| Mutation effectiveness, S2 | Verified kills / scored mutants and completion per §11. Also compare expected kills and survivors with observed outcomes on seeded controls. |
| Reliability and runtime | Completed valid assessments / eligible attempts. Report failed, cancelled, timed-out and excluded counts. Show median and p95 wall time for completed runs with sample size, cold/warm context and timeout counts. |
| AI usage and cost | Actual billed input, cached and output tokens by model and pricing date. Total cost and cost / successful extraction, including failed attempts in total cost. Separate mock, replay and paid runs. |

Zero denominators are N/A. Keep deterministic, live AI, development and reserved results separate. Record exclusions before evaluation. Compare repeated runs after removing volatile timestamps, IDs and durations.

**Proposed release checks, subject to plan approval.** Require all deterministic project tests to pass, all 24 expected scenario outcomes under the approved rules, three identical normalized replays, zero incorrect Proven or Contradicted decisions on the labelled set and zero unresolved critical/high security findings. Exact agreement is a specification check on a small controlled set. It is not a population accuracy estimate. Any miss triggers investigation and a withheld release, never automatic relabelling. Require two contrasting real PRs and one successful comment update. Track runtime against the execution budget. Report live AI metrics without a release threshold until authorized and calibrated. No percentage-based merge gate.

## 16. CPQ demonstration strategy

Use integer minor currency units, explicit rounding and table-driven examples. Define these as fixture policies, without claiming Salesforce parity.

| Scenario | Business oracle | Seeded defect or weak test |
| --- | --- | --- |
| Quantity tier | 10% off at 10 units. At ₹100 each, quantities 9, 10 and 11 total ₹900, ₹900 and ₹990. | Exclusive threshold misses 10. A test at 11 already passes on base. |
| Bundle eligibility | Accessory discount requires both a parent product and the selected accessory. | OR replaces AND. Include each product alone. |
| Combined pricing | Apply 10% then 5% sequentially to ₹1,000 for ₹855. | Adding rates incorrectly yields ₹850. |
| Rounding | Round positive half-paise up once at the specified final calculation boundary. | Truncation or premature per-unit rounding changes the final total. |

Use versioned scenario patches or fixture snapshots in disposable repositories. Keep the ordinary project suite green. For real PRs, publish clearly labelled demonstration branches from an authentic common baseline. Both PRs contain the same fix. One test uses quantity 10 and the other uses 11. Playwright enters quantities and selections, checks displayed totals and keyboard operation, then follows evidence from the ledger to the corresponding result. Browser tests validate user journeys. They do not substitute for the selected Vitest regression observations.

## 17. Dashboard and deployment strategy

Use [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) with a Vite project base path and refresh-safe routes. [Vercel](https://vercel.com/docs/deployments/environments) offers useful preview deployments but adds account setup and another publication boundary. Keep it as a fallback requiring owner approval.

- Promote sanitized, reviewed receipts from identified workflow runs to a versioned static index and immutable per-run JSON by a reviewed change. Include run ID, attempt, head SHA, digest and provenance. Never publish arbitrary PR artifacts directly. Keep links to durable snapshots when Actions artifacts expire.
- Separate workflow evidence, local demonstrations and synthetic examples visually and in filters. Default to real receipts when available. Display the numerator, denominator, provenance and missing-data reason for each measurement.
- Provide history, search, verdict filters, detail links, side-by-side base/head observations, assertion evidence, recommendations and GitHub links. Include loading, empty, malformed, offline and missing-record states. No silent fallback to sample data.
- Test desktop and mobile layouts, keyboard navigation, visible focus, non-colour verdict indicators, readable contrast and accessible names. Build and deploy only from a protected trusted revision. Verify the public URL signed out.

## 18. Codex evidence collection strategy

After approval, start a private working record and a sanitized public index. For discovery record the actual brief, contested assumptions, organizer sources and owner choices. The screenshot shows GPT-6.3 Astra High selected in VS Code. It does not establish which model executed earlier work. Preserve the original screenshot privately and request a cropped capture/export at milestones when runtime history is unavailable.

For every phase record objective, relevant prompt excerpt, actual model and effort, why selected, Codex capability used, reviewed changes, mistakes and corrections, command outcomes, artifact paths, dates and actual Git SHA. Label self-review explicitly. Reference commits from the next record or a generated release index to avoid self-referential hashes. Do not stage raw conversation exports, access links or identifying account data.

Use an interim evidence index for discovery, architecture, building, testing, debugging, review, release and automation. These are project checkpoints. Map them to all eight official names when supplied. Capture a real failing control, its correction, PR rerun, dashboard inspection and release reproduction. Verify links and redact every public artifact.

## 19. Dependencies and cost considerations

Use npm workspaces and a committed lockfile. Offline audit advisory coverage is unknown. A dated registry-backed check and publisher review await authorized connectivity. Minimize runtime dependencies. Use Node built-ins for Git/process boundaries, Zod for data, Vitest and Playwright for testing, React/Vite for UI, official GitHub toolkit APIs for Action plumbing and an optional OpenAI SDK adapter. Lock trusted builds, review lifecycle scripts and pin workflow dependencies. No services or installations are needed for planning.

| Extraction option | Reliability, security and operations |
| --- | --- |
| [Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs) | Preferred live provider. One bounded text request with a schema, independent Zod and source-span checks, no tools. Handle refusal, truncation, rate limits and invalid semantics. API access required. Easy to mock locally. |
| [Codex Action](https://github.com/openai/codex-action) | Supports output schemas, API key or supported OIDC setup. Useful for Codex automation, adds CLI and sandbox setup, likely more startup work. No measured latency advantage assumed. Restrict to trusted text-only jobs if ever adopted. |
| Offline | Explicit structured PR section for real declared claims. Deterministic recorded/mock outputs only in labelled evaluation. No free-text inference when extraction is unavailable. Never silently replace failed live extraction with synthetic claims. |

Both live paths can incur charges. No API entitlement is inferred from VS Code or workshop access. [Published standard short-context pricing](https://developers.openai.com/api/docs/pricing/) on 23 December lists GPT-6 Luna at $0.10/M input and $0.50/M output tokens. An illustrative 100 × (2,000 input + 500 billable output) costs $0.045 before retries, taxes or other charges. Confirm model access, schema support, current prices, prompt data consent and an explicit cap before use. Keep paid operations disabled. Confirm Actions, storage and Pages allowances before publishing. Stop before any charge.

## 20. Risks, mitigations and fallback approaches

| Risk | Mitigation and fallback |
| --- | --- |
| Overstated evidence or malicious test behaviour | Narrow eligibility, exact references and control cases. Suppress unsupported strong verdicts and disclose trust limits. |
| Base drift, flaky cases or inconsistent environments | Pin revisions and harness, repeat in isolation, retain diagnostics and report inconclusive. |
| Docker unavailable locally | Native runs only on trusted fixtures. Require hosted Linux isolation verification before external readiness. Never run untrusted code locally as a workaround. |
| Workflow changes, forged artifacts or stale reports | Independent run association, trusted publisher, race checks and negative tests. Withhold publication if identity is uncertain. |
| Missing key, quota or model access | Keep offline declarations and tested mocks. Label live evaluation unverified. |
| Contest ambiguity or delayed approvals | Confirm form early, finish runnable path first, protect submission buffer and defer stretch work. |
| Tooling incompatibility, time or cost overrun | Pilot optional adapters separately. Stop on limits, preserve partial outcomes and request approval for material substitutions. |

## 21. Phase-wise implementation plan

**Reading the phase cards.** Each card and its matching row in §22 form one phase specification. The row supplies implementation and review models, effort, rationale, independent review priority and economical alternative. P1 through P8 commands are implemented and locally verified. P9 hosted and Pages commands have also passed against real runs and the deployed revision. Historical benchmark commands require the accepted P7 revision. Later commands are planned. Run from the repository root. Use `npm.cmd` in PowerShell if script execution policy requires it. Command lists run in order. Planned npm scripts must be implemented and documented by their introducing phase. Never report a planned command as executed.

**Common phase contract.** Read AGENTS.md, the card and prior evidence. Check Git status and prerequisites. Implement, test, review, correct and rerun. Inspect the diff and staged content. Update applicable docs, evidence and PROGRESS.md. Each phase after P1 also runs `npm run verify` for formatting, lint, strict type checking, unit tests and build. Verify scripts must find real checks. No empty success placeholders. PASS requires the card criteria, documented review under §22 and all required checks passing. Otherwise report INCOMPLETE or BLOCKED, preserve results and continue independent work. Commit only successful, cohesive increments and report the actual hash. Approval applies to local work only.

### P1 — Reproducible foundations · 23–24 Dec

- **Objective and reason.** Establish one verifiable local build before features and a durable source of engineering evidence.
- **Prerequisites and scope.** Explicit plan approval. Recheck empty folder and Git identity. Initialize main only if needed. Add npm workspaces, strict TS, lint, format, Vitest, lockfile, ignores, a real Node/version compatibility check and positive/negative tests. Start progress tracking and a sanitized decision index.
- **Files.** Root package and tool configs, lockfile, .gitignore, README.md, PROGRESS.md, scripts/, tests/, evidence/, PLAN.md and AGENTS.md.
- **Tests and commands.** `node --version`, `npm --version`, `npm install`, `npm ci`, `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run verify`, `git diff --check`. Manually inspect tracked files and test unsupported Node major handling.
- **Acceptance and done.** Clean install and verification succeed on Node 24. A wrong major is rejected. PASS only with real tests and no sensitive/generated clutter staged.
- **Evidence, risks and owner.** Record versions, commands, review and baseline commit. Avoid unrelated scaffolding and shell-specific scripts. Owner supplies missing contest material when available. No remote required.
- **Git commit.** `chore: establish reproducible TypeScript workspace and engineering checks`

### P2 — Business oracle and benchmark freeze · 25–26 Dec

- **Objective and reason.** Make the defect and expected outcomes independently inspectable before engine development.
- **Prerequisites and scope.** P1. Implement the quantity rule, defective snapshot, two corrective scenarios and scenario builder. Document four business oracles. Define 24 cases, expected verdicts, links, failure reasons and held-out variants. Freeze labels under review.
- **Files.** fixtures/mini-cpq/{src,tests,scenarios}/, eval/golden-prs/{cases,labels,holdout}/, scripts/, evidence/.
- **Tests and commands.** `npm run test:cpq`, `npm run test:scenarios`, `npm run eval:labels`. Check 9/10/11, invalid quantities, duplicate IDs and changed labels. Manually inspect each expected verdict.
- **Acceptance and done.** PASS when both heads pass, only the boundary case detects the seed on base, all 24 expectations are justified, and 18/6 partitions have no duplicate scenarios.
- **Evidence, risks and owner.** Store oracle table, reference runs, manifest digest and review. Prevent leaked holdout data and unexpected failures in normal CI. Owner resolves disputed business rules only.
- **Git commit.** `test: seed CPQ boundary regressions and freeze independent evaluation labels`

### P3 — First local receipt · 27–30 Dec

- **Objective and reason.** Demonstrate the core value early with a real base/head comparison.
- **Prerequisites and scope.** P2. Add v1 contracts, fixture input validation, Git revision resolution, isolated test overlay, structured Vitest adapter, narrow regression rule, CLI and Markdown/JSON rendering. Implement the direct pricing-call evidence path.
- **Files.** packages/core/src/{contracts,git,runners,evidence,rules,render}/, packages/cli/, tests/{contracts,integration}/.
- **Tests and commands.** `npm run test:contracts`, `npm run test:integration`, `npm run demo -- boundary`, `npm run demo -- already-green`. Manually compare both receipts with base file hashes. Exercise dirty workspaces, missing refs, traversal, bad config and forced cancellation.
- **Acceptance and done.** PASS when the same test blobs run on both sides, no base production bytes change, contrasting receipts match the two labels, no scratch worktrees remain and both receipts validate.
- **Evidence, risks and owner.** Save sanitized receipts, overlay manifest and cleanup checks. Prevent accidental inclusion of the fix. Local trusted fixtures only. No owner action.
- **Git commit.** `feat: reproduce base and head regressions through a local receipt CLI`

### P4 — Claim attribution and verdict engine · 31 Dec–2 Jan

- **Objective and reason.** Prevent false proof and distinguish missing evidence from contradiction.
- **Prerequisites and scope.** P3. Implement explicit claim parsing, case discovery, symbol and assertion matching, repeated execution, failure taxonomy, all §13 rules, mixed claims, replay and advisory summary. Expand the CPQ library with bundle, combined and rounding rules.
- **Files.** packages/core/src/{claims,evidence,rules,runners,render}/, packages/cli/, fixtures/mini-cpq/, tests/, eval/golden-prs/.
- **Tests and commands.** `npm run test:rules`, `npm run test:cpq`, `npm run test:integration`, `npm run eval:dev`, `npm run replay -- evidence/p4/mixed/receipt.json`, `npm run assess -- evidence/p3/boundary/receipt.json evidence/p4/claims.json`. Check unrelated assertions, shared setup, missing API, dynamic cases, inconsistent retries, documentation and refactors. Review mixed results manually.
- **Acceptance and done.** PASS when the 18 development scenarios match frozen outcomes, missing evidence never becomes contradiction, and irrelevant tests cannot create Proven. Leave the holdout sealed.
- **Evidence, risks and owner.** Store decision table traces and development confusion matrix. Reject overbroad claims. Owner approval needed for a material rule change.
- **Git commit.** `feat: attribute observed test evidence and explain deterministic claim verdicts`

### P5 — Extraction boundary · 3–4 Jan

- **Objective and reason.** Accept natural-language inputs when enabled while keeping evaluations reproducible offline.
- **Prerequisites and scope.** P4. Implement isolated provider interface, explicit offline mode, schema-constrained OpenAI adapter, local mock/replay, source-span checks, bounded requests, diagnostics and cost recording.
- **Files.** packages/core/src/claims/, packages/cli/, tests/contracts/, eval/golden-prs/, evidence/.
- **Tests and commands.** `npm run test:extraction`, `npm run eval:extraction:mock`. Use `npm run eval:extraction:mock -- --replay evidence/p5/source.json evidence/p5/recording.json evidence/p3/boundary/receipt.json` to revalidate the recording. Inspect a multi-claim example. Simulate refusals, schema drift, fabricated quotes, prompt injection, missing keys and timeouts.
- **Acceptance and done.** PASS when offline tests make zero network calls and every invalid or unverifiable claim is rejected or flagged. Provider output cannot supply evidence, commands or verdicts.
- **Evidence, risks and owner.** Save sanitized mock report and provider limitations. Later live command `npm run eval:extraction:live` requires separate owner consent for data, credentials and spend. Exclude it from default verification.
- **Git commit.** `feat: validate source-linked claims through offline and optional live providers`

### P6 — Action and trust boundaries · 5–7 Jan

- **Objective and reason.** Turn local verification into safe, repeatable PR automation.
- **Prerequisites and scope.** P4 and P5 contracts. Build Node 24 bundles, read-only evaluator, container runner, separate trusted reporter, artifact validation, advisory summary and idempotent comment integration. Add project CI and Action consumer example. Configure no external accounts.
- **Files.** packages/action/action.yml, packages/action/src/, packages/action/dist/, .github/workflows/, tests/security/, tests/integration/, scripts/, README.md.
- **Tests and commands.** `npm run build:action`, `npm run test:action`, `npm run test:security`, `npm run check:bundle`. Review permissions manually. Test forged metadata, stale runs, fork skip, malformed archives, disabled isolation, redaction and concurrent comment updates with fake APIs.
- **Acceptance and done.** PASS for local integration only if the packaged Action loads, no privileged job runs PR code, invalid artifacts cannot publish, rerun updates one owned comment and missing isolation fails closed. Actual hosted checks are mandatory in P9.
- **Evidence, risks and owner.** Save permission matrix, adversarial results and bundle hash. Check credential and artifact trust assumptions. Request the grouped publication checkpoint once the local security review passes, without blocking independent work.
- **Git commit.** `feat: package the Node 24 action and separate evaluation from reporting`

### P7 — Benchmark and reliability audit · 8–9 Jan

- **Objective and reason.** Measure decision reliability on unseen cases and identify release blockers.
- **Prerequisites and scope.** P5, P6 local checks and frozen rules. Run all labelled scenarios and three normalized replays. Produce extraction, mapping, verdict, runtime and reliability metrics. Verify second non-CPQ target.
- **Files.** eval/golden-prs/{metrics,cases}/, tests/integration/, tests/security/, scripts/, evidence/evaluation/.
- **Tests and commands.** `npm run eval:labels`, `npm run eval:golden`, `npm run eval:repeat -- --runs 3`, `npm run test:security`. Manually inspect every mismatch and compare the recorded label digest to P2.
- **Acceptance and done.** PASS when §15 deterministic criteria hold, denominators reconcile, holdout results are separately visible and missing measurements have reasons.
- **Evidence, risks and owner.** Archive first-run and subsequent metrics, timing distribution and defects. Do not reuse exposed cases as unseen. Owner must approve any acceptance or oracle change.
- **Git commit.** `test: benchmark verdict accuracy and reproducibility against frozen scenarios`

### P8 — Quote UI and receipt dashboard · 8–11 Jan

- **Objective and reason.** Let a reviewer understand the pricing defect and inspect evidence without reading source.
- **Prerequisites and scope.** P4 contracts and local receipts. Can progress while P6–P7 or remote approval are pending. Build the quote calculator, responsive ledger and details, validated safe data loader, provenance filters, navigation and Pages build. Use distinctly labelled local data until P9.
- **Files.** fixtures/mini-cpq/{src,e2e}/, apps/dashboard/{src,public/ledger,e2e}/, playwright.config.ts, scripts/, .github/workflows/pages.yml.
- **Tests and commands.** `npx --no-install playwright install chromium`, `npm run build:dashboard`, `npm run test:ledger`, `npm run test:e2e`. For manual checks use `npm run dev:cpq` and `npm run dev:dashboard` in separate terminals. Inspect narrow and desktop views, keyboard flow, bad data, offline loading, direct links and visible focus.
- **Acceptance and done.** PASS when Playwright verifies the quote boundaries and evidence journey, all visible metrics resolve to receipt data, and missing records cannot silently become examples.
- **Evidence, risks and owner.** Keep screenshots, accessibility findings and Playwright report. Check deployment subpath and public-data redaction. No publication required for local completion.
- **Git commit.** `feat: show CPQ scenarios and traceable claim evidence in an accessible dashboard`

### P9 — Hosted verification and live demonstration · 12–14 Jan

- **Objective and reason.** Establish that automation, security boundaries and publication work on actual GitHub infrastructure.
- **Prerequisites and scope.** P6–P8 and explicit grouped authorization for public personal repo, pushes, demo branches/PRs, bot comments, workflow runs, Pages settings and deployment. Verify the intended account, repository availability and service costs first. Use real review branches, run and rerun both examples, promote sanitized evidence and deploy the dashboard.
- **Files.** .github/workflows/, apps/dashboard/public/ledger/, tests/security/, evidence/release/, README.md.
- **Tests and commands.** `gh auth status`, `gh repo view`, `gh pr list --state all`, `gh run list --limit 20`, `npm run verify:hosted`, `npm run verify:pages`. Verification scripts use approved repository metadata and recorded run IDs. Inspect actual job permissions, denied network and host access, fork skip policy, receipt links, one edited comment, current SHA and signed-out live view.
- **Acceptance and done.** PASS only with two real PRs demonstrating different evidence, a stable comment ID across a rerun, downloadable valid JSON, measured isolation checks and a reachable accurate public URL. Label any simulated fork check as simulated.
- **Evidence, risks and owner.** Capture PR/run/artifact links, screenshots, provenance, isolation probes and deployed SHA. Missing approval or inaccessible GitHub leaves external verification blocked. Continue local release preparation.
- **Git commit.** `docs: publish verified demonstration receipts and hosted validation evidence`

### P10 — Release and contest handoff · 15–18 Jan

- **Objective and reason.** Make the build reproducible by a judge and verify submission completeness.
- **Prerequisites and scope.** P7–P9 for full release. Prepare clean checkout instructions, limitations, release artifact, security review, evidence index and official stage crosswalk. Revalidate any optional work included. Target candidate by 16 January.
- **Files.** README.md, AGENTS.md, PROGRESS.md, evidence/{index,phases,reviews,evaluation,release}/, scripts/, release notes.
- **Tests and commands.** `npm ci`, `npm run verify`, `npm run verify:release`, `npm run verify:hosted`, `npm run verify:pages`, `git status --short --branch`. Reproduce from a clean checkout and inspect the packaged output, public links and redactions manually.
- **Acceptance and done.** PASS only when §§23–24 hold for the approved release scope. Record each readiness state separately. Keep contest submission pending owner action.
- **Evidence, risks and owner.** Save checksums, final reports, release URL if authorized and evidence pack. Owner confirms missing organizer facts, release publishing if outside earlier authorization, and final contest submission.
- **Git commit.** `docs: finalize reproducible release and Codex evidence pack`

### S1 — Optional relevant-test diff coverage

- **Objective and reason.** Show changed executable lines actually exercised by selected tests.
- **Prerequisites and scope.** Stable P7 baseline and schedule slack before candidate freeze. Implement §11 mappings, optional receipt data and dashboard drill-down. Preserve original rule outcomes.
- **Files.** packages/core/src/evidence/coverage/, tests/integration/, eval/golden-prs/, apps/dashboard/, evidence/.
- **Tests and commands.** `npm run test:coverage`, `npm run demo -- coverage-gap`, `npm run eval:golden`. Manually compare mapped lines, comments, renames, deletions and missing maps with hand-labelled fixtures.
- **Acceptance and done.** PASS only when all eligible control sets match, omitted execution is visible and partial maps cannot produce an unqualified 100%. Otherwise defer outside the release.
- **Evidence, risks and owner.** Store annotated diff, source-map version and test attribution. Guard against broad suite coverage. Request approval if release timing or policy changes.
- **Git commit.** `feat: attribute changed-line coverage to selected regression tests`

Implementation record for the approved local pilot is in [S1 evidence](evidence/phases/s1-diff-coverage.md). See the [corrective implementation](evidence/phases/s1-corrections.md) and [final corrections and independent retest handoff](evidence/phases/s1-final-corrections.md). Both S1 commands run on this branch. Run the historical evaluation separately at `030f49e7bfd39528cad0958f845a72dc584b1bfe` as documented in README.md. The owner accepted both local pilots at the corrective checkpoint in PROGRESS.md.

### S2 — Optional changed-line mutation pilot

- **Objective and reason.** Demonstrate whether relevant tests detect altered business rules.
- **Prerequisites and scope.** S1 and spare time. Pilot §11 selection, Stryker adapter, control run, limits, raw outcomes, normalized score and receipt drill-down.
- **Files.** packages/core/src/evidence/mutation/, fixtures/mini-cpq/scenarios/, tests/integration/, apps/dashboard/, evidence/.
- **Tests and commands.** `npm run test:mutation`, `npm run mutate:cpq`, `npm run demo -- surviving-mutant`, `npm run eval:golden`. Inspect an inclusive boundary kill, a survivor, timeout, invalid, equivalent-suspect and exhausted budget.
- **Acceptance and done.** PASS only with reproducible kill/survivor controls, correct counts and bounded execution. Unscored outcomes must never become kills. Rerun affected P7–P10 checks before inclusion.
- **Evidence, risks and owner.** Archive raw and normalized outcomes and time measurements. Defer if attribution or budget fails. Alternative mutation tooling requires approval.
- **Git commit.** `feat: report bounded mutation evidence for changed pricing rules`

Implementation record for the local comparison pilot is in [S2 evidence](evidence/phases/s2-diff-mutation.md). The owner requested proceeding from the S1 builder SHA for combined verification. Combined independent corrective retesting passed and the owner accepted local engineering. Hosted promotion remains separately gated. The three S2 commands above run locally. Use the historical P7 checkout separately for the frozen benchmark.

## 22. Model allocation and review strategy

The supplied VS Code screenshot confirms the model names below and shows GPT-6.3 Astra High selected. The runtime advertises the proposed High, Medium and Low settings for these models. Verify each setting in the extension when used. This is a recommendation, not an automatic model switch or a record of usage. If unavailable, record the actual available choice and effort. Avoid switching just to accumulate model names.

All names in this table have the GPT- prefix. A fresh review context is preferred for every phase. “Critical” marks the highest-value independent reviews. If unavailable, perform and label a separate self-review pass. Economical choices are intended to reduce usage, with no assumed subscription quota or price guarantee.

| Phase | Implementation and effort | Review and effort | Economical implementation | Rationale and independent review priority |
| --- | --- | --- | --- | --- |
| P1 | 6.2 Sol Medium | 6.2 Astra Medium | 6 Luna Medium | Routine configs and clean installation. Standard. |
| P2 | 6.2 Astra High | 6.3 Astra High | 6.2 Sol High | Independent business oracles and label bias. Critical. |
| P3 | 6.3 Astra High | 6.2 Astra High | 6.2 Sol High | Git isolation, process cleanup and causal comparison. Critical. |
| P4 | 6.3 Astra High | 6.2 Astra High | 6.2 Sol High | Rule conflicts and false strong verdicts. Critical. |
| P5 | 6.2 Sol High | 6.3 Astra High | 6.2 Sol Medium | Schema, refusal and injection handling. Critical. |
| P6 | 6.3 Astra High | 6.2 Astra High | 6.2 Astra High | Trust boundaries and workflow privileges. Critical. |
| P7 | 6.2 Astra High | 6.3 Astra High | 6.2 Sol High | Holdout leakage, metrics and failure analysis. Critical. |
| P8 | 6.2 Sol Medium | 6.1 Terra High | 6 Luna Medium | UI implementation and visual/accessibility review. High. |
| P9 | 6.3 Astra High | 6.2 Astra High | 6.2 Sol High | Hosted provenance, permissions and deployment. Critical. |
| P10 | 6.2 Sol Medium | 6.3 Astra High | 6 Luna Medium | Documentation with independent evidence audit. High. |
| S1 | 6.2 Astra High | 6.3 Astra High | 6.2 Sol High | Mapping accuracy and denominator correctness. High. |
| S2 | 6.3 Astra High | 6.2 Astra High | 6.2 Sol High | Mutation attribution and timeout classification. Critical. |

Use lower effort for routine edits and reserve high effort for ambiguous logic, security and debugging. Record actual review context, model if known, severity, location, observable impact, correction and retest. Resolve blockers before completion. Review for correctness, test strength, security, reliability, maintainability, runtime, evidence integrity, regression risk and documentation drift.

## 23. Release and contest submission checklist

- [ ] Reconfirm official form, exact deadline, eligibility, all eight stage names, restrictions, evidence format and any additional requirements.
- [ ] Secure owner authorization for external operations. Confirm intended personal public repo, genuine commit chronology, AGENTS.md and clean setup.
- [ ] Reproduce the CLI and Action from a clean checkout. Check bundled Action freshness, pinned dependencies, security review and safe defaults.
- [ ] Verify contrasting PRs, same-comment rerun, valid artifacts, links, runtime measurements and sanitized ledger.
- [ ] Publish and verify Pages after approval. Prepare runnable release and record exact revision and checksums.
- [ ] Publish evaluation results, exclusions, sample sizes, known limitations, unverified AI status and optional check status.
- [ ] Review Codex Evidence Pack against rubric. Include verified stage mapping, actual models and effort, prompts, defects, reviews, demo instructions and screenshots.
- [ ] Remove secrets and personal material. Check all public links without privileged access. Obtain owner approval for the final release. Leave the form, upload and submission to the owner. Record submission confirmation only after it exists.

### Local full-review correction record

The [builder report](evidence/phases/full-review-corrections.md) records implementation of sections 11-15 for the corrected candidate. The hosted path checks immutable parent data before using a comparison base. Detection 1.1.0 requires an independent historical price oracle, distinct from an ordinary fix. The pinned fixture reader checks operand feasibility separately from record authenticity. The existing structural schemas remain compatible. Navigation checks wait for the named receipt. No changes to the frozen labels, historical benchmark, permissions or external authorization.

## 24. Overall definition of done

| State | Required evidence |
| --- | --- |
| Implemented | Approved regression-first features, runnable CLI and bundled Action, optional provider, fixture, benchmark and dashboard exist. Stretch work is explicitly included or deferred. |
| Locally verified | Clean setup, relevant suites, benchmark, repeatability, review and accepted deterministic checks pass with traceable outputs. |
| Externally verified | Eligible real PRs, isolation probes, workflow identity, comment update, artifacts and supported skip behaviour verified. |
| Deployed | Approved public repository and working Pages URL verified against the intended release revision. |
| Submission-ready | Earlier states, or an explicitly owner-approved fallback, plus verified rules, complete evidence pack, public runnable result and owner sign-off. |
| Submitted | Owner-authorized completion has an authentic confirmation. |

Current local status is recorded in PROGRESS.md. Approval authorizes Phase 1 and the subsequent local workflow within agreed scope. Spending, sign-in, remote changes, deployment, irreversible operations and submission retain their separate approval boundaries.

P9 hosted and Pages verification passed at the revisions in evidence/release/hosted-verification.md. P10 implements the full clean-candidate release command and a local-only rehearsal. The judge guide in evidence/release/ documents inputs, outputs and the distinction between engineering verification and owner submission.

Gate C uses [corrected hosted verification](evidence/release/corrected-01/README.md). `npm run verify:hosted` requires the separate corrected policy and both complete pairs. The [Gate D dashboard report](evidence/release/corrected-01/PAGES.md) records corrected hosted PRs #3 and #4, the [archived P9 ledger](evidence/release/historical-ledger/index.json) and the failed Pages deployment. The repository includes the corrected dashboard and two local pilots. The public site still serves P9. Use the versioned corrected Pages record only after a successful deployment. Another dispatch needs separate approval.
