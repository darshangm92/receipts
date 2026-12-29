import { realpathSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { isEntry } from '../../../scripts/entry.ts';
import { offline } from '../../core/src/claims/extraction.ts';
import { assessClaims } from '../../core/src/contracts/assessment.ts';
import { replay } from '../../core/src/evidence/replay.ts';
import { regular } from '../../core/src/git/files.ts';
import { advisory } from '../../core/src/render/advisory.ts';

if (isEntry(import.meta)) {
  try {
    const args = process.argv.slice(2);
    const custom = args[0] === '--claims';
    const file = custom ? args[1] : args[0];
    if (
      !file ||
      args.length !== (custom ? 3 : 1) ||
      !file.endsWith('/receipt.json')
    )
      throw new Error('INVALID_ARGUMENT');
    function read(path: string) {
      if (
        !path.startsWith('.receipts/reports/') &&
        !path.startsWith('evidence/')
      )
        throw new Error('INVALID_PATH');
      return regular(realpathSync.native('.'), path).toString('utf8');
    }
    const result = replay(read(file));
    let report = result.assessment;
    if (custom) {
      const claims = args[2];
      if (!claims?.endsWith('/claims.json'))
        throw new Error('INVALID_ARGUMENT');
      const { declarations } = offline(JSON.parse(read(claims)));
      // A replacement declaration can reuse an ID with a different meaning.
      const exclusions = result.input.exclusions?.filter((e) =>
        isDeepStrictEqual(
          result.input.declarations.claims.find((c) => c.id === e.claimId),
          declarations.claims.find((c) => c.id === e.claimId),
        ),
      );
      report = assessClaims({ ...result.input, declarations, exclusions });
    }
    const recorded = 'recorded' in result ? result.recorded : 'not run';
    console.log(
      advisory(
        report,
        'replay of ' + result.source,
        custom && recorded !== 'not run' ? 'replacement' : recorded,
        'mutation' in result ? result.mutation : 'not run',
      ),
    );
  } catch {
    console.error('Replay unavailable (INVALID_RECEIPT).');
    process.exitCode = 1;
  }
}
