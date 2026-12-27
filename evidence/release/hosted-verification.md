# P9 hosted verification

Owner-approved destination [darshangm92/receipts](https://github.com/darshangm92/receipts). The repository was private and empty. The owner approved public visibility, two same-repository demos on a separate protected base, advisory comments and reruns, protected main and Pages at zero spend. Main retains the inclusive ten-unit fixture. The evaluator permits the configured base only. Its trusted workflow and privileged reporter are on main.

## Reproduction

Use Node 24 and npm 11. Configure the named repository in `RECEIPTS_APPROVED_REPOSITORY` and supply an existing read token privately in `GH_TOKEN`. Run from a trusted checkout with the lockfile installed. The two verification commands perform reads only.

1. Pin the numeric repository ID, base branch, reporting branch, trusted evaluator SHA and Linux image digest in `evidence/release/policy.json`. The variables on GitHub must match.
2. After the default-branch reporter finishes, run `npm run verify:hosted -- --capture boundary RUN 1`. Save the resulting capture and validated receipt from ignored scratch before the rerun. Repeat after attempt 2, and do the same for `already-green`. Capture requires the exact advisory rendered from the downloaded artifact, published by the GitHub Actions bot on that PR.
3. Promote reviewed captures to `evidence/release/hosted.json`, with version 1, policy and two demos. Each demo has its scenario name and two measured attempt objects in time order. Archive the reviewed receipt bytes. Run `npm run verify:hosted` against the original attempts while artifacts are downloadable. It verifies repository, PR, workflow, revisions, fixture bytes, archive, receipt, recomputed verdict and current owned comment.
4. Inspect actual permissions and the benign isolation probe in the run logs. The probe uses the evaluator's container arguments and a host-only marker. It requires measured memory, swap, CPU and PID limits, loopback-only networking with a denied outbound connection, absent host marker and credential names, read-only mounts, non-root UID, seccomp, dropped capabilities and no new privileges. Retain a bounded summary. Keep simulated fork checks labelled.
5. After reviewed ledger promotion and protected deployment, record version 1, GitHub deployment ID and deployed commit in `evidence/release/pages.json`. Run `npm run verify:pages` from the checkout matching the deployed build, with Chromium installed. It compares every public asset, both hosted records, their evidence routes and refresh in an unsigned browser context.

## Checkpoint

P6 and P7 have owner acceptance, and P8's independently reviewed correction was accepted at `16240c2daad980583fa0c7eec76b734a6d7b7dc8`. Verified P5 correction `7a23047ddf30886181b389f520af9b705270039c`. The integration at `f426c865958230396c02ea218299fbde36e9caaf` passed installation and project checks on [hosted Linux](https://github.com/darshangm92/receipts/actions/runs/52143049596). This project CI run carries no PR observations.
