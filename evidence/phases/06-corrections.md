# P6-M01 compressed member validation

The independent review identified a Medium defect in [archive.ts](../../packages/action/src/archive.ts) lines 87–93. At [report.ts](../../packages/action/src/report.ts) lines 292–298 the trusted reporter accepted the resulting receipt for publication. The builder reproduced it on the unchanged production source at `39ec6b2b9f9195dd840fecd0dc3c3e0c48586fab` with Node 24.15.0 and npm 11.12.1 on Windows x64.

## Reproduction before the fix

The new [security tests](../../tests/security/archive.test.ts) ran first. `vitest run tests/security/archive.test.ts` exited 1 with 18 failures and 9 passes. Six reader calls failed to throw and twelve injected `publish()` calls resolved and wrote comments. The fixture rebuilt sizes, offsets, signed descriptors when present and the artifact size and SHA-256 from each modified member. No external requests were made.

Both DEFLATE layouts gave the same measurements. Each cell shows declared / consumed bytes. The PATCH probe starts with a valid owned comment and advances to attempt 2.

| Member            | Attempt 1        | Attempt 2        | Before correction     |
| ----------------- | ---------------- | ---------------- | --------------------- |
| Valid             | 464 / 464        | 465 / 465        | POST then PATCH       |
| Extra zero byte   | 465 / 464        | 466 / 465        | POST then PATCH       |
| Five extra bytes  | 469 / 464        | 470 / 465        | POST then PATCH       |
| Second stream     | 928 / 464        | 930 / 465        | POST then PATCH       |
| Last byte removed | 463 / incomplete | 464 / incomplete | Z_BUF_ERROR, no write |

## Correction and retest

Raw inflate returned the first complete stream. The output length and CRC still matched, and the archive digest covered even the surplus bytes. On Node 24.15.0 a direct probe with `rejectGarbageAfterEnd: true` still accepted trailing input. With `info: true`, `engine.bytesWritten` reported 8 for an 8-byte stream supplied in buffers of 8, 9, 11 and 16 bytes.

The reader now validates the returned engine and buffer and requires the consumed byte count to equal the declared compressed size. It raises `ARCHIVE_CONTENT` on surplus input before parsing or publication. Inflation remains in memory with `maxOutputLength: raw`. Stored data, archive bounds, digest, layout, header, descriptor, length and CRC checks are unchanged.

After the fix, the same probes rejected all surplus and concatenated streams. Truncation still failed with `Z_BUF_ERROR`. Malformed inputs produced zero POST or PATCH calls, including on a newer attempt with an existing owned comment. Valid inputs retained both writes on successive attempts. Repeating an identical valid publication left exactly one comment.

| Local command                               | Exit | Result                                                                      |
| ------------------------------------------- | ---: | --------------------------------------------------------------------------- |
| `vitest run tests/security/archive.test.ts` |    0 | 27/27 after correction                                                      |
| `npm run build:action`                      |    0 | Rebuilt standalone Action                                                   |
| `npm run test:action`                       |    0 | 9/9 in 2 files                                                              |
| `npm run test:security`                     |    0 | 92/92 in 3 files                                                            |
| `npm run test:rules`                        |    0 | 68/68 in 2 files                                                            |
| `npm run verify`                            |    0 | 365/365 in 23 files, runtime, formatting, lint, types and build             |
| `npm run eval:labels` within verify         |    0 | 18 development scenarios, 19 expectations, 6 reserved scenarios hashed only |
| `npm run check:bundle` within verify        |    0 | Fresh independent build matched byte-for-byte                               |

The [bundle](../../packages/action/dist/action.mjs) is 124475 bytes, SHA-256 `46640a0b972499ba2c841de89da3f0b4655eceb4b5628b4333defff3d3742e3a`. The additional security file takes security from 65 to 92 tests and the aggregate from 338 to 365. Three valid publication tests cover stored and DEFLATE with and without a signed descriptor. The other 24 cover two DEFLATE layouts, four mutations and three paths (reader, first POST, newer PATCH).

## P7 owner acceptance and freeze impact

The owner accepted P7 after independent verification. Development matched 19/19 verdicts, 19/19 conditions and 15/15 links. Exposed reserved matched 6/6, 6/6 and 5/5 respectively. Combined results were 25/25, 25/25 and 20/20. Incorrect Proven was 0/6 and incorrect Contradicted was 0/3. All three corrective repeats matched.

Both the [original](../evaluation/freeze.json) and [corrective](../evaluation/corrective/freeze.json) manifests pin `packages/action/src/archive.ts` at SHA-256 `3398ada7d8d40861f1ce8e1e56be58cfb495e34045c52a3a941f8486961ef5aa`. The correction changes that source entry. The accepted freeze and protocol stay unchanged. The existing golden verifier will report `FROZEN_IMPLEMENTATION_DRIFT` on the corrected tree. Use accepted P7 commit `030f49e7bfd39528cad0958f845a72dc584b1bfe` for the historical corrective benchmark.

The new source SHA-256 is `50c79523913d13d3e962c9dcac0eb8ee7ec37c3684ce3e2f4e3e601975f1c4bd`. Comparing all 47 original and 51 corrective entries against P7 and this tree found only this additional difference. The six earlier differences from the original manifest predate this fix. Both manifests and all evaluation files match P7. The P2 digest remains `14a944fe26c23a68335635b1e77404291f8ad58711a19637f5269217db06b3a1`. Rehashing both compact normalized arrays reproduced their recorded digests, including corrective SHA-256 `d0d1d291550a23cfbbc901f5852c4a243889833c5f1f36da7daeb00f3b578ff2`. No reserved records were reopened or evaluations rerun.

## Builder self-review

Codex (GPT-6 family, effort unavailable) performed this local self-review. Additional in-memory probes in each DEFLATE layout accepted exactly 1 MiB, rejected 1 MiB plus one output byte against that bound with `ERR_BUFFER_TOO_LARGE` and rejected a trailing compressed byte at the bound. The single inflate and explicit result checks avoid a second pass or unchecked cast. The Action retains sanitized error handling. Ownership, freshness, rerun and archive controls passed. No changes to dependencies, workflows, reporting logic, verdicts, scoring, fixtures for the benchmark or accepted diagnostics were needed.

At the builder checkpoint, independent corrective re-review and owner approval were pending. GitHub responses were injected. Hosted Linux and real publication await P9. P5-M03 remains open with owner-accepted offline risk. P8 was not started.

Verified local implementation `1e2f4413f39933c3f1f4b783d3c64a9b5ef69df4` is the direct child of the reproduction baseline `39ec6b2b9f9195dd840fecd0dc3c3e0c48586fab`. These are the endpoints for independent corrective re-review.

## Independent corrective review and owner sign-off

**PASS. P6-M01 resolved.** The owner accepted P6 and approved joint P6/P7 local sign-off after independent review of the revisions above and documentation checkpoint `d8027ba2e91be891d4aac83603754e711076ff69`. Codex (GPT-6 family, exact variant and effort unavailable) reviewed disposable local copies on Windows x64 with Node 24.15.0, npm 11.12.1 and Vitest 4.1.12.

The reviewer independently constructed archives and exercised 124 paired reader and publication checks across both revisions. Surplus bytes and concatenated streams reached simulated POST and PATCH on the baseline. The correction rejected them before either write in both DEFLATE layouts. Each PATCH control established an owned comment and advanced to attempt 2. Valid reruns stayed idempotent. The reader accepted exactly 1 MiB of output and rejected excess inflation.

The focused tests reproduced 18 failures and 9 passes against the original production code, then passed 27/27 after correction. Action passed 9/9, security 92/92, rules 68/68 and aggregate verification 365/365 in 23 files. Independent bundle generation matched the committed bytes. An altered bundle failed the drift check.

Both archived normalized digests and all four corrective scores matched the accepted records. The original freeze had six differences at P7 and seven after correction. The corrective freeze went from zero to one. Only `packages/action/src/archive.ts` added drift. The reviewer preserved the historical manifests, kept reserved inputs sealed apart from routine hashing and did not rerun the benchmark. No new blocking findings remain. This sign-off covers local verification only.
