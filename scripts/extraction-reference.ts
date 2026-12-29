import { readFileSync } from 'node:fs';

// Keep the P5 archive immutable. Only detection's version and the disclosure
// changed. Compare the entire report including predictions and evidence.
export function extractionReference(): unknown {
  const original = readFileSync('evidence/p5/report.json', 'utf8');
  return JSON.parse(
    original
      .replace(/("rule": "detection",\s*"ruleVersion": ")1\.0\.0"/, (field) =>
        field.replace('1.0.0', '1.1.0'),
      )
      .replace('detection@1.0.0', 'detection@1.1.0')
      .replace(
        'replay of local-trusted-fixture\\n',
        'replay of local-trusted-fixture\\nRecorded fixture v1. Operands checked, producer and revision IDs unauthenticated. No fresh execution.\\n',
      ),
  );
}
