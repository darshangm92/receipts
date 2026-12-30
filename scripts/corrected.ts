import { z } from 'zod';
import { integer, type Api } from '../packages/action/src/github.ts';
import { requireCheck } from '../packages/action/src/archive.ts';
import { Policy } from '../packages/action/src/report.ts';
import { sha } from '../packages/core/src/contracts/records.ts';

export const correctedRoot = 'evidence/release/corrected-01/';
export const seed = '8e51b482c8612ac851e7c43b7691a2721fc32a71';
export const correctedPolicy = Policy.extend({
  repository: z.literal('darshangm92/receipts'),
  id: z.literal(1513962160),
  branch: z.literal('receipts-demo-base'),
  reportBranch: z.literal('main'),
  image: z.literal(
    '152aceace5c03e2597988763165ee33e3fd3633636db0fc983cd2e126b02cfde',
  ),
  evaluator: sha.refine(
    (v) => v !== '0c685272067616582d6e94cd63a9a1cf506b490a',
  ),
}).strict();

export const publication = z.strictObject({
  evaluation: integer,
  attempt: z.union([z.literal(1), z.literal(2)]),
  reporter: integer,
  checkout: sha,
  commentUpdated: z.iso.datetime(),
});

// T is the single verification commit on the accepted MIT tree. A later
// evidence commit on main must not change the identity of any of these files.
export async function verifyRevision(api: Api, revision: string) {
  z.object({
    sha: z.literal(sha.parse(revision)),
    parents: z.tuple([
      z.object({ sha: z.literal('9388ae1f5b3fd10c52dee810266c80b2dae57ef5') }),
    ]),
  }).parse(await api.read('git/commits/' + revision));
  for (const [file, expected] of Object.entries({
    'packages/action/dist/action.mjs':
      'd56f6f48c06f4d17dbaacd497d2ee2a4e9842311',
    'package-lock.json': '672e1b3c8edf70ae8a1471350f75abe8b8e0f4c5',
    '.github/workflows/receipts-evaluate.yml':
      '1213aaea0330cafc96d741c5b72eacbe397196e0',
    '.github/workflows/receipts-report.yml':
      '72be27fda2a1c79d02db15c96156fd57d3cf7e01',
  })) {
    z.object({ type: z.literal('file'), sha: z.literal(expected) }).parse(
      await api.read('contents/' + file + '?ref=' + revision),
    );
  }
}

export async function verifyReporter(
  api: Api,
  binding: z.infer<typeof publication>,
) {
  const run = z
    .object({
      id: z.literal(binding.reporter),
      workflow_id: z.literal(470570710),
      path: z.literal('.github/workflows/receipts-report.yml'),
      event: z.literal('workflow_run'),
      run_attempt: z.literal(1),
      repository: z.object({
        id: z.literal(1513962160),
        full_name: z.literal('darshangm92/receipts'),
      }),
      head_sha: z.literal(binding.checkout),
      head_branch: z.literal('main'),
      status: z.literal('completed'),
      conclusion: z.literal('success'),
      run_started_at: z.iso.datetime(),
      updated_at: z.iso.datetime(),
    })
    .parse(await api.read('actions/runs/' + binding.reporter));
  const when = Date.parse(binding.commentUpdated);
  requireCheck(
    Date.parse(run.run_started_at) <= when &&
      when <= Date.parse(run.updated_at),
    'CURRENT_ADVISORY',
  );
}
