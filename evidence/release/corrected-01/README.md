# Corrected hosted verification

This directory is reserved for the two corrected demonstrations. The historical P9 captures, projections and Pages inputs in the parent directory remain frozen. Use their historical checkout for reproduction. The static ledger and Pages check still describe P9.

Run from a reviewed checkout with Node 24, the locked dependencies, authenticated read access through GitHub CLI and `RECEIPTS_APPROVED_REPOSITORY=darshangm92/receipts`. The fixed `policy.json` pins the first verification commit after the accepted MIT revision. Add that record only after public CI and activation. The verifier checks the commit parent and trusted Action, lock and workflow blobs against GitHub.

For each authorized evaluation, use `npm run verify:hosted -- --capture boundary RUN 1` with the actual numeric run ID. Repeat with attempt 2 after the single rerun, then follow the same sequence for `already-green`. Wait for the corresponding successful reporter each time. Preserve the printed ignored directory, including the original ZIP, validated receipt and observation. Check the exact checkout, isolation probe, permissions, upload and owned comment before any rerun. A failed capture is not evidence of success.

Review the four captures before promotion. Version 2 of `hosted.json` wraps the strict attempt record and four publication bindings in matching order. Each binding identifies the evaluation, attempt, unique reporter run, checkout and observed comment update time. Each scenario retains two original receipt files and the second projection. Run `npm run verify:hosted` to reassess both pairs. Incomplete records fail closed. GitHub can remove the first archive on rerun. Verification then uses the archived receipt with the original upload log. Local ZIP retention is separate. Expired logs or unavailable second artifacts prevent fresh verification.

Only sanitized records belong here. Keep logs, original archives and private review material out of Git.
