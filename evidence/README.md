# Codex evidence index

[Gate D recovery](release/corrected-01/RECOVERY.md) covers the successful public deployment, signed-out checks and [asset manifest](release/corrected-01/assets.json). The [original failure](release/corrected-01/PAGES.md) and [corrected hosted results](release/corrected-01/RESULTS.md) remain separate records.

The [full-review corrective report](phases/full-review-corrections.md) covers the inherited H1, H2, M1 and M2 findings, corrected executable, verified scope and builder handoff. Public deployment and historical results remain separate.

The local [S2 builder report](phases/s2-diff-mutation.md) connects the [mutation oracle](s2/oracle.md), [recorded campaign](s2/receipt.json), [schema](s2/receipt.schema.json), [selected test](s2/mutation-320.png) and [wholesale comparison](s2/wholesale-1280.png). The independent review recommended PASS for both feature deltas. The combined corrective retest passed and the owner accepted both local pilots.

This index records actual engineering checkpoints for the contest evidence pack.

The [accepted release pack](release/codex-evidence-pack.md) covers P1–P10. The separate [S1 builder record](phases/s1-diff-coverage.md) links the measured local receipt, historical dashboard captures, evaluation log and review findings. The [S1 corrective record](phases/s1-corrections.md) covers the seven findings at `187b672` and the replacement local archive. The [final corrections](phases/s1-final-corrections.md) address the failed retest of `9d880cd` and describe how to verify the new candidate independently.

| Checkpoint             | Evidence                                                             |
| ---------------------- | -------------------------------------------------------------------- |
| Discovery and planning | [Approved plan](../PLAN.md), [repository instructions](../AGENTS.md) |
| Phase 1                | [Foundation record](phases/01-foundations.md)                        |

P2 evidence: [oracle and freeze checkpoint](phases/02-oracles.md).

The [P2 review corrections](phases/02-corrections.md) supersede the historical file counts.

The [P3 local comparison](phases/03-local-receipt.md) links the two measured receipts and their test-only overlay manifests.

The product owner approved the plan and requested Phase 1. The model selector
screenshot supplied during planning showed GPT-6.3 Astra High. Actual Phase 1
implementation uses GPT-6.2 Sol, with reasoning effort unconfirmed. Store
sanitized prompt summaries and reviewed results here. Official intermediate
lifecycle stage names remain to be confirmed.

The [P4 attribution report](phases/04-attribution.md) separates live local comparisons from stipulated development examples.
