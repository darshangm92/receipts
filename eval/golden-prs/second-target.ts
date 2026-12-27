import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { allocate } from '../../scripts/scratch.ts';
import { childEnv } from '../../packages/core/src/git/repository.ts';
import { assessClaims } from '../../packages/core/src/contracts/assessment.ts';
import { Observation } from '../../packages/action/src/isolation.ts';

// A packet framing policy counts four header bytes plus payload length.
// This target deliberately uses an export already supported by the narrow grammar.
export function packetControl() {
  const target = 'src/policies.ts#combinedTotal',
    example = { target, args: [10], expected: 14 };
  const test =
    "import { expect, it } from 'vitest';\nimport { combinedTotal } from '../src/policies.ts';\n\nit('frame', () => {\n  expect(combinedTotal(10)).toBe(14);\n});\n";
  const versions = {
    base: 'export function combinedTotal(payloadBytes: number) { return payloadBytes + 3; }',
    head: 'export function combinedTotal(payloadBytes: number) { return payloadBytes + 4; }',
  };
  function attempt(side: 'base' | 'head') {
    const scratch = allocate('probes');
    try {
      return Observation.parse(
        JSON.parse(
          execFileSync(
            process.execPath,
            [resolve('packages/action/harness.mjs')],
            {
              cwd: scratch.root,
              env: { ...childEnv(), CI: '1' },
              encoding: 'utf8',
              timeout: 30000,
              input: JSON.stringify({
                files: { 'src/policies.ts': versions[side] },
                title: 'frame',
                test,
                example,
              }),
            },
          ),
        ),
      );
    } finally {
      scratch.cleanup();
    }
  }
  const title = 'A ten byte payload occupies fourteen bytes on the wire.',
    id = 'frame/size';
  const assessment = assessClaims({
    version: 1,
    declarations: {
      version: 1,
      title,
      body: '',
      complete: true,
      claims: [
        {
          id: 'frame-size',
          type: 'fix',
          source: 'title',
          start: 0,
          end: title.length,
          excerpt: title,
          refs: [id],
          examples: [example],
          controls: [],
        },
      ],
    },
    tests: [
      {
        id,
        title: 'frame',
        path: 'scenarios/frame.test.ts',
        before: null,
        after: test,
        defectiveBase: false,
        base: [attempt('base'), attempt('base')],
        head: [attempt('head'), attempt('head')],
      },
    ],
  });
  return {
    source: 'trusted native snapshots',
    versions,
    expected: 'Proven',
    assessment,
    pass:
      assessment.decisions[0]?.verdict === 'Proven' &&
      assessment.evidence.length === 4,
  };
}
