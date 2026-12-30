import { coveragePins } from '../packages/core/src/evidence/coverage/pins.ts';
import {
  readFileSync,
  readdirSync,
  lstatSync,
  writeFileSync,
  mkdirSync,
  existsSync,
} from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { parseReceipt } from '../packages/core/src/contracts/receipt.ts';
import { replay } from '../packages/core/src/evidence/replay.ts';
import { digest } from '../packages/core/src/git/files.ts';
import {
  index,
  record,
  reviewedIndex,
  type Receipt,
} from '../apps/dashboard/src/ledger.ts';
import { isEntry } from './entry.ts';
import { corrected } from './hosted.ts';
import { correctedRoot } from './corrected.ts';

// Approved Gate C bytes bind both attempts, reporters and original projections.
const pins = {
  'already-green/attempt-1.json':
    '9c426ec9eab732917dab456a31bfea240aea54d0133c66c6a8c1992ced557037',
  'already-green/attempt-2.json':
    '4a47b106f0cbd5a93a210523f70a10e1937201ba7c19e7aaa70d1279e0e9f996',
  'already-green/projection.json':
    '663cffdfb4de9e2669c4018c573295048126852fe2dc345227860f193fb78ad6',
  'boundary/attempt-1.json':
    '3a86bdc82ef5bdc80130bca1b0bb88ae09de7f45d34d56ca82e8d189176f65b4',
  'boundary/attempt-2.json':
    '0a80dc96ca165ade93f7649525dcbfe42b71de375fb73831d99d0b6016c7e61e',
  'boundary/projection.json':
    '774c19a2d616ffe7a6d1ec785aa0402e0a96c9313147147ff7b16e70ff2d13e6',
  'hosted.json':
    '3e60237747df5f34bdaffbf649705b7bed1fdfaadc78492205455ea1e75570e7',
  'policy.json':
    '9af47c62596563115ae2702518bf8398644fb6e7726c59459f95ca98f7c69eee',
};
export function reviewedEvidence(file: keyof typeof pins, bytes: Buffer) {
  if (digest(bytes) !== pins[file]) throw new Error('CORRECTED_EVIDENCE_DRIFT');
  return bytes;
}
function approved(file: keyof typeof pins) {
  return reviewedEvidence(file, readFileSync(correctedRoot + file));
}
export function correctedRecord() {
  const { record } = corrected.parse(
    JSON.parse(approved('hosted.json').toString()),
  );
  if (
    !isDeepStrictEqual(
      record.policy,
      JSON.parse(approved('policy.json').toString()),
    )
  )
    throw new Error('POLICY_DRIFT');
  return record;
}
const reviewed = {
  boundary: '19537771102ee60760aac1469d21f4d2c9adfe1e051472384666380f0cc13676',
  'already-green':
    'f923cf115e33ec8aed0ccfd5a7703dd2fb5135760bda8eb0dd8cd3a7554a8bf8',
  mixed: 'bc31f62ae4f6b85df37b2d577b63e0a82ec24ff2c39e2d6afe5b1705ee349709',
};
const folder = 'apps/dashboard/public/ledger';
function source(id: keyof typeof reviewed) {
  const bytes = readFileSync(
    'evidence/' + (id === 'mixed' ? 'p4' : 'p3') + '/' + id + '/receipt.json',
  );
  if (digest(bytes) !== reviewed[id]) throw new Error('UNREVIEWED_SOURCE');
  return bytes.toString('utf8');
}

function measured(id: 'boundary' | 'already-green'): Receipt {
  const text = source(id);
  const r = parseReceipt(text);
  replay(text); // verifies the selected test bytes against the original receipt
  const [c] = r.claims;
  const [d] = r.decisions;
  return record.parse({
    version: r.version,
    id,
    source: 'local',
    originalDigest: reviewed[id],
    run: r.run,
    attempt: r.attempt,
    revisions: r.revisions,
    scenario: r.reproduce.scenario,
    testDigest: r.selection.testSha256,
    limitations: d.limitations,
    ...r.optional,
    claims: [
      {
        id: c.id,
        excerpt: c.excerpt,
        rule: d.rule,
        ruleVersion: d.ruleVersion,
        verdict: d.verdict,
        reason: d.rationale,
        nextAction: d.nextAction,
        status: r.checks[0].status,
        caseId: c.caseId,
        target: c.target,
        quantity: c.input,
        expected: c.expected,
        location: r.observations[0]?.location,
        evidenceIds: d.evidenceIds,
        observations: r.observations.map((o) => ({
          id: o.id,
          side: o.revision,
          attempt: o.attempt,
          actual: o.actual,
          outcome: o.outcome,
        })),
      },
    ],
  });
}

function synthetic(): Receipt {
  const { input, assessment } = replay(source('mixed'));
  const claims = assessment.decisions.map((d) => {
    const c = input.declarations.claims.find((c) => c.id === d.claimId);
    const check = assessment.checks.find((check) => check.id === d.links[0]);
    const example = check?.site.example;
    if (!c || !check || !example || d.links.length !== 1)
      throw new Error('UNSUPPORTED_PROJECTION');
    const observations = assessment.evidence
      .filter((e) => d.evidenceIds.includes(e.id))
      .map((e) => {
        if (
          e.caseId !== check.id ||
          e.event.kind !== 'assertion' ||
          !isDeepStrictEqual(e.event.call, example)
        )
          throw new Error('INCONSISTENT_LINK');
        return {
          id: e.id,
          side: e.side,
          attempt: e.attempt,
          actual: e.event.actual,
          outcome: e.event.outcome,
        };
      });
    return {
      id: c.id,
      excerpt: c.excerpt,
      rule: d.rule,
      ruleVersion: d.ruleVersion,
      verdict: d.verdict,
      reason: d.reason,
      nextAction: d.nextAction,
      status: d.status,
      caseId: check.id,
      target: example.target,
      quantity: example.args[0],
      expected: example.expected,
      location: check.path + ':' + check.site.line,
      evidenceIds: d.evidenceIds,
      observations,
    };
  });
  return record.parse({
    version: 1,
    id: 'mixed',
    scenario: 'mixed',
    source: 'synthetic',
    originalDigest: reviewed.mixed,
    ...assessment.optional,
    claims,
  });
}

export function projection() {
  const files = new Map<string, Buffer>();
  const encode = (value: unknown) =>
    Buffer.from(JSON.stringify(value, null, 2) + '\n');
  const records = [
    measured('boundary'),
    measured('already-green'),
    synthetic(),
    ...correctedRecord().demos.map(
      ({ scenario, attempts: [first, second] }) => {
        if (
          digest(approved(`${scenario}/attempt-1.json`)) !== first.receiptDigest
        )
          throw new Error('FIRST_RECEIPT_DRIFT');
        const row = record.parse(
          JSON.parse(approved(`${scenario}/projection.json`).toString()),
        );
        if (
          row.source !== 'hosted' ||
          row.id !== 'hosted-' + scenario ||
          row.pr !== second.identity.pr ||
          row.run !== second.identity.run ||
          row.revisions.head !== second.identity.head ||
          row.artifactDigest !== second.zipDigest ||
          row.originalDigest !== second.receiptDigest ||
          row.attempt !== 2
        )
          throw new Error('HOSTED_PROJECTION');
        const receipt = approved(`${scenario}/attempt-2.json`);
        if (digest(receipt) !== row.originalDigest)
          throw new Error('HOSTED_RECEIPT_DRIFT');
        files.set(row.originalDigest + '.receipt.json', receipt);
        return row;
      },
    ),
  ].map((receipt) => {
    if (receipt.source === 'local') {
      const bytes = readFileSync(
        'fixtures/mini-cpq/scenarios/' + receipt.scenario + '.ts',
      );
      if (digest(bytes) !== receipt.testDigest) throw new Error('TEST_DRIFT');
      files.set(receipt.testDigest + '.txt', bytes);
    }
    const bytes = encode(receipt);
    const hash = digest(bytes);
    const path = receipt.id + '-' + hash + '.json';
    files.set(path, bytes);
    return { id: receipt.id, source: receipt.source, path, digest: hash };
  });
  const manifest = encode(index.parse({ version: 1, records }));
  if (digest(manifest) !== reviewedIndex) throw new Error('UNREVIEWED_INDEX');
  files.set('index.json', manifest);
  return files;
}

export function verifyLedger(dir = folder) {
  const mutations = readFileSync('evidence/s2/receipt.json');
  if (
    digest(mutations) !==
      '4c769d8b9349fbccc9c88d49571446b31c872d4ff4bde47a3760a1550316d9be' ||
    parseReceipt(mutations.toString('utf8')).optional.mutation === 'not run'
  )
    throw new Error('UNREVIEWED_MUTATION');
  // The separate local example is bundled as reviewed static text.
  const demo = readFileSync('evidence/s1/receipt.json');
  if (
    digest(demo) !==
      'a311900b9907a1973ca0e52e4e70bbb05ca0d7bb4b2c98c8b0ab91787787bc17' ||
    parseReceipt(demo.toString('utf8')).optional.coverage === 'not run' ||
    digest(readFileSync('fixtures/mini-cpq/scenarios/s1/pricing.ts')) !==
      coveragePins.gap ||
    digest(readFileSync('fixtures/mini-cpq/scenarios/s1/freight.ts')) !==
      coveragePins.freight
  )
    throw new Error('UNREVIEWED_COVERAGE');
  const files = projection();
  if (
    !lstatSync(dir).isDirectory() ||
    readdirSync(dir).length !== files.size ||
    readdirSync(dir, { withFileTypes: true }).some(
      (f) => !f.isFile() || !files.has(f.name),
    )
  )
    throw new Error('UNEXPECTED_PUBLIC_DATA');
  for (const [name, bytes] of files)
    if (!readFileSync(dir + '/' + name).equals(bytes))
      throw new Error('PUBLIC_DATA_DRIFT');
}

if (isEntry(import.meta)) {
  if (process.argv[2] === '--prepare') {
    mkdirSync(folder, { recursive: true });
    for (const [name, bytes] of projection())
      if (!existsSync(folder + '/' + name))
        writeFileSync(folder + '/' + name, bytes, { flag: 'wx' });
  }
  verifyLedger();
  console.log(
    'Verified five reviewed records, hosted evidence and the static index.',
  );
}
