# boundary · Proven

Local trusted fixture · Advisory · One claim · completed

boundary-1 — The inclusive ten-unit tier now totals 90000 paise.

Case `boundary/ten` at `scenarios/selected.test.ts:5` calls `src/pricing.ts#quantityTotal`. Values are in paise.

| Evidence | Side | Attempt | Input | Expected | Actual | Outcome  |
| -------- | ---- | ------: | ----: | -------: | -----: | -------- |
| base-1   | base |       1 |    10 |    90000 | 100000 | mismatch |
| base-2   | base |       2 |    10 |    90000 | 100000 | mismatch |
| head-1   | head |       1 |    10 |    90000 |  90000 | pass     |
| head-2   | head |       2 |    10 |    90000 |  90000 | pass     |

Rule `direct-regression@1.0.0` · `base-mismatch-head-pass`. Keep the boundary test.

- Base tip and merge base `1d4ff192c5d53356ac8a8aaa8e32370eb8b87148`
- Head `6422318369a6533ac661fa42846e4ffdead2a6e5`
- Identical test blob `1ff13d972b3c617e3da79ae7caea3e0ac38e5660`

Two attempts per side cannot exclude all flakes. Coverage and mutation were not run.

Reproduce with `npm run demo -- boundary`.
