import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import {
  Receipt,
  jsonSchema,
  parseReceipt,
} from '../../packages/core/src/contracts/receipt.ts';
import { Request, Claim } from '../../packages/core/src/contracts/records.ts';
import { markdown } from '../../packages/core/src/render/markdown.ts';
import { assess } from '../../packages/core/src/rules/regression.ts';
import { classify } from '../../packages/core/src/runners/vitest.ts';

const read = (path: string) => readFileSync('evidence/p3/' + path, 'utf8');
const source = parseReceipt(read('boundary/receipt.json'));

it.each(['boundary', 'already-green'])(
  'round trips %s with exact evidence and strict links',
  (name) => {
    const archived = read(name + '/receipt.json');
    const r = parseReceipt(archived);
    for (const observation of r.observations)
      expect(read(name + '/' + observation.artifact)).toBe(archived);
    expect(parseReceipt(JSON.stringify(r))).toEqual(r);
    expect(r.decisions[0].evidenceIds).toEqual(r.observations.map((o) => o.id));
    expect(markdown(r)).toContain(r.claims[0].caseId);
    expect(markdown(r)).toContain(r.decisions[0].ruleVersion);
  },
);
it('keeps the published structural schema in sync', () => {
  expect(JSON.parse(read('receipt.schema.json'))).toEqual(jsonSchema());
});
it('rejects oversized data, unexpected fields and malformed inputs', () => {
  expect(() => parseReceipt(' '.repeat(1048577))).toThrow('RECEIPT_TOO_LARGE');
  for (const request of [
    { version: 1, scenario: '../boundary' },
    { version: 2, scenario: 'boundary' },
    { version: 1, scenario: 'boundary', command: 'run' },
  ])
    expect(Request.safeParse(request).success).toBe(false);
  expect(Claim.safeParse({ ...source.claims[0], end: 1 }).success).toBe(false);
});
it('rejects forged summaries, revisions, blobs, links and unsafe output', () => {
  const r = source;
  for (const forged of [
    { ...r, version: 2 },
    { ...r, logs: 'private' },
    { ...r, claims: [{ ...r.claims[0], excerpt: '@owner <script>' }] },
    { ...r, revisions: { ...r.revisions, head: 'f'.repeat(40) } },
    { ...r, selection: { ...r.selection, blob: 'f'.repeat(40) } },
    { ...r, checks: [{ ...r.checks[0], evidenceIds: [] }] },
    { ...r, decisions: [{ ...r.decisions[0], verdict: 'Contradicted' }] },
    { ...r, observations: r.observations.slice(1) },
    {
      ...r,
      observations: r.observations.map((o) => ({
        ...o,
        caseId: 'wrong/input',
      })),
    },
    {
      ...r,
      observations: r.observations.map((o) => ({ ...o, id: 'duplicate' })),
    },
    { ...r, observations: r.observations.map((o) => ({ ...o, actual: 0 })) },
  ]) {
    expect(Receipt.safeParse(forged).success).toBe(false);
    expect(() => markdown(forged)).toThrow();
  }
});
it('never rewards inconsistent repetitions or rejects a fix just because both pass', () => {
  const {
    claims: [claim],
    revisions,
    observations,
  } = source;
  const rows = observations.map((o) => ({ ...o }));
  const [first, second] = rows;
  if (!first || !second) throw new Error('MISSING_ROWS');
  const pass = { actual: 90000, outcome: 'pass', failure: 'none' };
  Object.assign(first, pass);
  expect(assess(claim, revisions, rows).check.status).toBe('inconclusive');
  expect(assess(claim, revisions, rows).decision.verdict).toBe('Unproven');
  Object.assign(second, pass);
  expect(assess(claim, revisions, rows).decision.verdict).toBe('Weak');
  expect(() => assess(claim, revisions, rows.slice(1))).toThrow(
    'INCOMPLETE_RUN',
  );
});
it('distinguishes repeated direct head counterexamples from unstable outcomes', () => {
  const rows = source.observations.map((o) => ({ ...o }));
  const [, , first, second] = rows;
  if (!first || !second) throw new Error('MISSING_ROWS');
  const mismatch = {
    outcome: 'mismatch',
    failure: 'assertion',
    actual: 100000,
  };
  Object.assign(first, mismatch);
  const result = () =>
    assess(source.claims[0], source.revisions, rows).decision;
  expect(result().verdict).toBe('Unproven');
  Object.assign(second, mismatch);
  expect(result()).toMatchObject({
    verdict: 'Contradicted',
    rationale: 'head-mismatch',
  });
});
it('requires structured assertion details and the exact call, title and status', () => {
  const claim = source.claims[0];
  const call = { version: 1, input: 10, expected: 90000, actual: 100000 };
  const error = { name: 'AssertionError', actual: '100000', expected: '90000' };
  const result = {
    path: claim.path,
    title: claim.title,
    status: 'failed',
    duration: 2,
    errors: [error],
  };
  const report = {
    version: 1,
    modules: 1,
    errors: 0,
    reason: 'failed',
    results: [result],
  };
  expect(classify(claim, 1, report, call).outcome).toBe('mismatch');
  for (const bad of [
    { errors: 1 },
    { results: [] },
    { results: [result, result] },
    ...[
      { status: 'skipped' },
      { title: 'already-green' },
      { errors: [] },
      { errors: [{ ...error, name: 'TypeError' }] },
      { errors: [{ ...error, actual: '0' }] },
    ].map((change) => ({ results: [{ ...result, ...change }] })),
  ])
    expect(() => classify(claim, 1, { ...report, ...bad }, call)).toThrow();
  expect(() => classify(claim, 0, report, call)).toThrow();
  expect(() => classify(claim, 1, report, { ...call, input: 11 })).toThrow();
  expect(() => classify(claim, 1, report, undefined)).toThrow();
});
