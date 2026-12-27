import { deflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { digest, receiptBytes } from '../../packages/action/src/archive.ts';
import { publish } from '../../packages/action/src/report.ts';
import { archive, fixture } from '../action/github-fixture.ts';

it.each(['stored', 'deflate', 'descriptor'])(
  'publishes a valid %s receipt once across two runs',
  async (kind) => {
    const f = await fixture();
    const bytes = Buffer.from(JSON.stringify(f.payload));
    f.setArchive(archive(bytes, kind !== 'stored', kind === 'descriptor'));
    await publish(f.api, f.p, f.trigger);
    await publish(f.api, f.p, f.trigger);
    expect(f.writes).toEqual(['POST issues/5/comments']);
    expect(f.comments).toHaveLength(1);
  },
);

describe.each([false, true])(
  'DEFLATE with signed descriptor = %s',
  (signed) => {
    describe.each([
      {
        kind: 'one surplus byte',
        change: (b: Buffer) => Buffer.concat([b, Buffer.alloc(1)]),
      },
      {
        kind: 'surplus bytes',
        change: (b: Buffer) => Buffer.concat([b, Buffer.from('extra')]),
      },
      {
        kind: 'concatenated streams',
        change: (b: Buffer) => Buffer.concat([b, b]),
      },
      { kind: 'truncated stream', change: (b: Buffer) => b.subarray(0, -1) },
    ])('$kind', ({ kind, change }) => {
      const error =
        kind === 'truncated stream'
          ? expect.objectContaining({ code: 'Z_BUF_ERROR' })
          : 'ARCHIVE_CONTENT';
      function malformed(bytes: Buffer) {
        // Build all ZIP sizes and offsets from the altered member.
        return archive(bytes, true, signed, change(deflateRawSync(bytes)));
      }

      it('rejects the member at the reader', () => {
        const zip = malformed(Buffer.from('public'));
        expect(() => receiptBytes(zip, digest(zip))).toThrow(error);
      });

      it.each(['POST', 'PATCH'])(
        'blocks publication before %s',
        async (method) => {
          const f = await fixture();
          if (method === 'PATCH') {
            await publish(f.api, f.p, f.trigger);
            expect(f.writes).toEqual(['POST issues/5/comments']);
            f.run.run_attempt = 2;
            f.trigger.attempt = 2;
            f.payload.identity.attempt = 2;
          }
          const prior = [...f.writes];
          f.setArchive(malformed(Buffer.from(JSON.stringify(f.payload))));
          await expect
            .soft(publish(f.api, f.p, f.trigger))
            .rejects.toThrow(error);
          expect(f.writes).toEqual(prior);
        },
      );
    });
  },
);
