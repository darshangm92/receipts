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
  npm reported zero known vulnerabilities in its audit output.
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

Resolve the baseline commit with `git log -1 -- evidence/phases/01-foundations.md`.
