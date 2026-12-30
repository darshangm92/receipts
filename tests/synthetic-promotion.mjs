// Synthetic structure for parser and subprocess failure injection only.
import { readFileSync } from 'node:fs';
export function syntheticPromotion() {
  const record = JSON.parse(
    readFileSync('evidence/release/hosted.json', 'utf8'),
  );
  const publications = [];
  const checkout = 'a'.repeat(40);
  record.policy.evaluator = checkout;
  for (const demo of record.demos) {
    for (const { identity: id } of demo.attempts) {
      id.pr += 100;
      id.evaluator = checkout;
      id.run += 100;
      publications.push({
        evaluation: id.run,
        attempt: id.attempt,
        reporter: 800 + publications.length,
        checkout,
        commentUpdated: '2026-01-01T00:00:0' + id.attempt + 'Z',
      });
    }
  }
  return { version: 2, record, publications };
}
