# Business oracles v1

All amounts are integer paise. These fixture policies specify bounded examples.

| Family   | Policy and hand calculation                                                                                                                                                                                                                                                         |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Quantity | One unit costs 10,000. For positive integral quantities from 10 inclusive, each unit costs 9,000. Quantities 9, 10 and 11 therefore cost 90,000, 90,000 and 99,000. Reject nonpositive, fractional, nonfinite or unsafe quantities and totals outside the safe integer range.       |
| Bundle   | Discount eligibility requires parent AND selected accessory. With neither, parent only, or accessory only, discount is zero. Both selected enables the accessory discount. For an illustrative 10% accessory discount on 2,000 paise this gives 0, 0, 0 and 200 paise respectively. |
| Combined | Apply 10% then 5% to 100,000. The intermediate value is 90,000 and the final value is 85,500. Adding percentages incorrectly gives 85,000.                                                                                                                                          |
| Rounding | Keep exact intermediate fractions, then round positive half-paise up once on the final line. Three units at 5 paise with 10% off yield 13.5 paise, rounded to 14. Truncating gives 13 and rounding each unit gives 15.                                                              |

Only quantity pricing executes in P2. Other examples are written specifications.

P4 implements bundle, combined and rounding in [policies.ts](src/policies.ts). The original quantity module remains pinned. The combined calculation carries both discounts through to a single final half-up rounding step.
