# Benchmark freeze v1

Inputs and expected labels were authored from PLAN §§13, 15 and 16 before any predictions. Each premise describes stipulated conditions for a future evaluation. The two executable quantity controls have separate reference runs. One mixed scenario has two atomic claims.

Each scenario ID is unique across partitions. Within it, claim IDs join to expectations; caseRefs identify candidate cases, and links identify the expected claim-to-case mapping. Mapping to a skipped or failed case can still explain an unavailable observation. An empty link list means no applicable case can be identified. Each expectation records scope through its claim, a reason, and the decisive failure class or condition. Optional S1/S2 annotations are specifications only.

The development partition contains 18 cases. Six reserved control variants live under holdout. Keep them out of prompts, tuning, development evaluations and published examples until the rules freeze at P7. This is a repository convention with limited blindness for anyone who has read the data. The P2 author reviewed both partitions. Future evaluators should use a fresh context.

The P2 commit pins freeze.sha256. Hash the four UTF-8 files in the order listed in scripts/check-labels.ts. For each, include the relative path, NUL, original LF bytes and NUL. Run `npm run eval:labels` for a read-only check. It compares the commitment and validates development rows without parsing the holdout. Review any proposed correction independently, document oracle provenance and retain the prior digest and scores. Do not regenerate a digest to clear a verification failure.
