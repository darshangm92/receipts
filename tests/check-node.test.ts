import { describe, expect, it } from 'vitest';
import { assertSupportedNode } from '../scripts/check-node.ts';

describe('Node runtime compatibility', () => {
  it.each(['24.0.0', '24.15.0', '24.99.99'])(
    'accepts supported Node version %s',
    (version) => {
      expect(() => assertSupportedNode(version)).not.toThrow();
    },
  );

  it.each([
    '23.99.99',
    '25.0.0',
    '18.0.0',
    '24',
    '24.1.2-extra',
    '',
    '24.01.2',
    '24.1.02',
    ' 24.1.2',
    '24.1.2 ',
    '24.1.2\n',
  ])('rejects unsupported or malformed Node version %s', (version) => {
    expect(() => assertSupportedNode(version)).toThrow(
      'Receipts requires Node.js 24.x',
    );
  });
});
