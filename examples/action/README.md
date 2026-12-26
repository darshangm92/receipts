# Consume the Receipts Action

The [evaluation workflow](../../.github/workflows/receipts-evaluate.yml) and [reporting workflow](../../.github/workflows/receipts-report.yml) are the consumer example. Keep the evaluation filename and workflow name. Install the pair on the protected default branch. Both files currently select `main`. Review the publisher and evaluator as trusted code.

For this repository, set `RECEIPTS_EVALUATOR` to the reviewed 40-character commit containing the packaged evaluator, and `RECEIPTS_IMAGE` to the reviewed 64-character digest of a compatible official Node 24 Debian Linux image. These are repository configuration variables. For a separate consumer repository, specify the trusted Receipts source repository on **all three checkout steps**, and use its reviewed full commit for the two reporter checkouts as well. Keep the consumer's workflow identity, repository, PR and run lookups in the consumer GitHub context. Protect those files, variables and action pins.

The supported target has `fixtures/mini-cpq/src/{pricing,policies}.ts` and one closed-grammar direct assertion in each changed `fixtures/mini-cpq/scenarios/<file>.test.ts`. A case reference is `<file>/<test-title>`. An example PR title is “Fix the price for 10 units to 90000 paise in test boundary/boundary.” Whole supported title/body lines use the P5 grammar. Other prose makes the assessment partial. Unsupported changes fail closed.

The evaluator prepares reviewed dependencies on the host, reads bounded Git blobs through the API, and feeds one case and one side's production files to each fresh container on stdin. The archive contains observations, immutable references and digests. The reporter independently reconstructs each case and its claims from GitHub before applying the rules. To reproduce on GitHub, rerun the evaluation while the PR text and revisions still match. The advisory links the exact source, attempt and observation download.

Local checks use injected GitHub responses. Deployment, repository configuration, a real runner image and a successful hosted update require the P9 integration check.
