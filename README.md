# Receipts

AI agents say the tests pass. Receipts makes them show it.

Receipts is a regression-first GitHub Action project that will evaluate whether
pull request claims are supported by reproducible test evidence. The initial
target is TypeScript and Vitest with a CPQ-inspired pricing demonstration.

## Current development

P1 and P2 are locally verified. P2 implements the quantity-tier fixture and freezes the independent benchmark before verdict development. See [PLAN.md](PLAN.md)
for the approved roadmap, [AGENTS.md](AGENTS.md) for repository instructions and
[PROGRESS.md](PROGRESS.md) for verified progress.

## Local setup

Use Node.js 24 and npm 11. Run from the repository root:

```sh
npm ci
npm run verify
```

PowerShell users can substitute `npm.cmd` for `npm` if required by their
execution policy. Repository text checks out as LF, including on Windows with autocrlf enabled. The runtime check accepts canonical Node 24 release triples without leading zeroes. Use `npm ci` to recover a stale installed tree. The lockfile pins dependencies. Install lifecycle scripts
are disabled by default. Review any future package-specific script requirement
before enabling it.

| Command                | Purpose                                          |
| ---------------------- | ------------------------------------------------ |
| `npm run check:node`   | Validate the runtime                             |
| `npm run format:check` | Check project formatting                         |
| `npm run format`       | Apply project formatting                         |
| `npm run lint`         | Check TypeScript and JavaScript                  |
| `npm run typecheck`    | Strict TypeScript validation                     |
| `npm test`             | Run Vitest                                       |
| `npm run build`        | Compile scripts and fixture production           |
| `npm run verify`       | Run all local checks, including the label freeze |

Run the P2 controls from the repository root:

- `npm run test:cpq` checks integer pricing boundaries and invalid inputs.
- `npm run test:scenarios` builds trusted disposable snapshots and executes the same selected assertion against base and head.
- `npm run eval:labels` checks the frozen data digest and development mappings.

Use a canonical Windows checkout for aggregate checks and retain the P2 Git objects locally. Standalone checks support directory aliases. See the [four business oracles](fixtures/mini-cpq/ORACLES.md), [benchmark protocol](eval/golden-prs/README.md), [reference runs](evidence/phases/02-oracles.md) and [review corrections](evidence/phases/02-corrections.md).
