# Hand-derived mutation oracle

Frozen before the Stryker pilot, from S1 builder revision `fd1e8c9bdcdeec6d2942996a8fed3fd6ea01dc3c`. The separate price-at-ten assertion expects 90000 paise. The additional wholesale test expects 425000 paise at fifty, then free shipping. If the price assertion fails, shipping cannot execute. Columns below are one-based inclusive starts. Each expression ends immediately after the two digits.

| Changed condition                   | Replacement | Selected at 10 | Additional test at 50        |
| ----------------------------------- | ----------- | -------------- | ---------------------------- |
| pricing 7 column 19, quantity >= 10 | > 10        | kill 100000    | survive                      |
| same                                | < 10        | kill 100000    | survive, wholesale overrides |
| same                                | true        | survive        | survive                      |
| same                                | false       | kill 100000    | survive, wholesale overrides |
| pricing 8 column 7, quantity >= 50  | > 50        | survive        | kill 450000                  |
| same                                | < 50        | kill 85000     | kill 450000                  |
| same                                | true        | kill 85000     | survive                      |
| same                                | false       | survive        | kill 450000                  |
| freight 3 column 10, quantity >= 50 | > 50        | no coverage    | kill 5000                    |
| same                                | < 50        | no coverage    | kill 5000                    |
| same                                | true        | no coverage    | survive                      |
| same                                | false       | no coverage    | kill 5000                    |

Only EqualityOperator and ConditionalExpression on these three changed binary comparisons are in scope. Twelve candidates, no intended exclusions within this inventory. L9 assigns a constant and has no supported comparison. The arithmetic product on unchanged L11 would give a different price under division, but is excluded by the diff. No changed arithmetic expression exists. The L7 constant true is distinguishable at one unit. Survival alone cannot establish equivalence.

Synthetic controls only: an invalid expression is invalid, a deadline overrun is timeout, divergent attempts or an unrelated failure are inconclusive, an out-of-policy candidate is excluded, an identity-preserving rewrite is suspected equivalent pending review, and a budget-deferred job is unevaluated. None earns credit. No coverage requires a verified absence of execution with passing controls.
