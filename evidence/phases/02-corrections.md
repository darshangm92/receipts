# P2 correction record · 23 December 2026 IST

The owner requested local remediation and conditional progression after clean checks and review. Codex (GPT-6 family, exact variant and effort unavailable) used local Git, TypeScript and process probes. A separate fresh Codex context reviewed the implementation to check the evidence independently. Its disposition was PASS after the import retest. The builder ran the full suite. No blocking finding remains in this local scope.

## Corrected inventories (L-03, Low)

Count with `(git ls-tree -r --name-only <SHA>).Count` in PowerShell. These inventories supersede the earlier one-file undercounts in the P1 review and foundation record. Test results stand.

| Revision                                             | Paths |
| ---------------------------------------------------- | ----: |
| d95a9a712354e7314e58045b2479f9e3ea9ec7df             |    19 |
| cf1f0dc94b11ecdceab2e962693bcb94c68d4793             |    21 |
| 3fa7e55b5ac85d8a97cf985465f53cd7c699c5bc (P2 freeze) |    40 |

## Review and retest

- M-01 (Medium) affected both scripts/check entry points. Alias execution previously skipped work. Source and compiled junction probes now assert exact stdout, stderr and status for success, simulated Node 25 (1), missing files (1) and imports (silent, 0). The reviewer found a Low residual in scripts/entry.ts where eval arguments could trigger a spurious path lookup or execution. Native main detection with an older-runtime fallback and positional import tests fixed it. The reviewer reproduced and retested this independently.
- M-02 (Medium) and L-01 (Low) affected scripts/scenario-builder.ts. Unknown names now fail before writes. scripts/scratch.ts checks real directories and captured identities through cleanup. Tests reject both redirected ancestors, refuse a swapped allocation and check sibling preservation, missing inputs, runner ENOENT and successful teardown. This assumes a cooperative local host without hostile concurrent swaps.
- M-03 (Medium) and L-02 (Low) affected scripts/check-labels.ts. The verifier requires the P2 Git blobs, exact pin and approved SHA-256 `14a944fe26c23a68335635b1e77404291f8ad58711a19637f5269217db06b3a1`. Lazy fetch and replacement objects are disabled. Missing history via an absent GIT_DIR produced FREEZE_VERIFICATION_FAILED and exit 1. Synthetic controls reject coordinated replacement, unsupported types, foreign references, missing required links and normalized duplicates. Development validation found 18 scenarios and 19 expectations. The recorded six reserved scenarios were hash-only. P7 must independently reconcile both partitions. Stipulated examples are distinct from executed controls. No predictions were scored.
- L-04 (Low) affected tests/scenarios.test.ts and fixture pricing tests. Pre/post assertions pin selected bytes, indexed defective production and config, working config and the one-operator production change. At ten the base assertion failed with 100000 against 90000 and head passed. At eleven both passed at 99000. The last safe quantity 1000799917193 and next overflow are tested. Independent checks included the four source hashes and BigInt comparison for 1–10000 and both transition inputs.
- I-01 (Informational) limits blindness because aggregate labels were already public and the freeze author saw both partitions. Do not infer targets. Carry the limitation into metrics.

## Windows replay

Fresh local `git clone --no-hardlinks --no-checkout` at P2, `git config core.autocrlf true`, then `git read-tree -mu 20f0c84c16a048bfc0a209f59f56ddd4a569851c` in the empty checkout of the staged implementation before documentation. All 44 paths were LF per `git ls-files --eol`. For later replay check out the correction commit directly with full history.

Node 24.15.0, npm 11.12.1 and Git 2.55.0.windows.3. The initial restricted npm cache read failed EPERM. With cache access, `npm.cmd install --offline --no-audit --no-fund` and `npm.cmd ci --offline --no-audit --no-fund` each added 141 packages. No lock drift. `npm run` tasks check:node, format:check, lint, typecheck, test, build, test:cpq (13/13), test:scenarios (8/8), eval:labels and verify all exited 0. Test and verify each passed 48/48 in seven files including four nested Vitest runs. No run directories remained. Older Node 24 fallback, hosted Linux, current advisories and publisher checks remain unverified.
