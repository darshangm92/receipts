# already-green · Contradicted

Local trusted fixture · Advisory · One claim · completed

already-green-1 — The eleven-unit test detects the old tier defect.

Case `already-green/eleven` at `scenarios/selected.test.ts:5` calls `src/pricing.ts#quantityTotal`. Values are in paise.

| Evidence | Side | Attempt | Input | Expected | Actual | Outcome |
| -------- | ---- | ------: | ----: | -------: | -----: | ------- |
| base-1   | base |       1 |    11 |    99000 |  99000 | pass    |
| base-2   | base |       2 |    11 |    99000 |  99000 | pass    |
| head-1   | head |       1 |    11 |    99000 |  99000 | pass    |
| head-2   | head |       2 |    11 |    99000 |  99000 | pass    |

Rule `direct-regression@1.0.0` · `base-already-green`. Test the defective input.

- Base tip and merge base `12f3f1f2d5e15f1fc4b9661072e54bf616cd5b5b`
- Head `780bddba14ca316d084446936059659b1521e076`
- Identical test blob `e9fd4679b414a3bc2398b5238b81985f92c59f0c`

Two attempts per side cannot exclude all flakes. Coverage and mutation were not run.

Reproduce with `npm run demo -- already-green`.
