# Phase 1 — Reproducible foundations

Objective: establish a reproducible TypeScript workspace and verify its runtime,
formatting, lint, type, test and build commands.

Status: local verification passed.

## Observations

- Node 24.15.0, npm 11.12.1, Windows x64.
- Initial installation succeeded. ESLint 9 reported deprecation. Registry
  metadata confirmed updated TypeScript ESLint accepts ESLint 10. Updated to
  ESLint 10.17.0 and @eslint/js 10.0.1, then repeated checks.
- `npm ci --offline` installed 140 packages from the lockfile and cache.
  Offline npm output reported zero findings. Advisory coverage and freshness were unknown.
- `npm run verify` passed all six checks: runtime, formatting, lint, strict
  types, Vitest (one file, nine tests), and compilation.
- Runtime tests rejected six unsupported or malformed version inputs and
  accepted three supported inputs. The compiled entry point also ran
  successfully with Node 24.15.0.
- Versions: TypeScript 5.9.3, Vitest 4.1.12, Prettier 3.10.3,
  TypeScript ESLint 8.77.0 and Node types 24.19.5.

## Self-review

The implementation model performed a self-review; independent review was not
performed for this phase. The deprecated linter finding was corrected and its
replacement installed and verified. Runtime validation has explicit error
handling; build output and local data are ignored. Install lifecycle scripts
are disabled. The lockfile is authoritative for reproducible setup.

No blocking findings remain from the completed local checks. Hosted Linux
execution and application behavior remain future verification tasks.

Reviewed baseline: d95a9a712354e7314e58045b2479f9e3ea9ec7df. The subsequent independent review in local docs/INDEPENDENT_REVIEW.md gave CONDITIONAL PASS for P1 only. Its initial installed tree failed at Vitest startup resolving rolldown/parseAst. No tests ran in that attempt. Clean reinstall restored 9/9 on the LF checkout. The CRLF trial failed formatting.

## Corrective checkpoint

M-01: a new local Windows clone with no working tree, core.autocrlf=true and a checkout of the staged tree (git read-tree --reset -u) reported i/lf and w/lf for all 20 tracked paths. Offline clean installation added 140 packages. Aggregate verification passed formatting, lint, strict types, build, runtime and 18/18 tests in two files. M-02: no live audit was performed. A dated advisory and publisher check remains pending authorization.

L-01 and L-02: 14 predicate inputs and four child process cases cover both entry points, success output and simulated wrong-major diagnostics/exit 1. The build runs explicitly before tests because install scripts are disabled. L-03: the actual review SHA and status are now recorded. Self-review by Codex (GPT-6, effort unavailable). I-01 follows in P2. The initial restricted corrective install failed reading the cache (EPERM). Authorized offline clean reinstall succeeded.

Committed corrective SHA: cf1f0dc94b11ecdceab2e962693bcb94c68d4793. A second fresh local Windows clone of that exact commit with core.autocrlf=true confirmed all 20 paths LF, 140 packages installed offline and 18/18 tests with aggregate exit 0. An initial local clone attempt stopped on Git ownership validation before checkout. The successful run used repository-specific command-local safe.directory settings.
