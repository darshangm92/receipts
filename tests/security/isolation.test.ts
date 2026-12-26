import { expect, it } from 'vitest';
import { requireIsolation } from '../../packages/action/src/isolation.ts';
const capabilities = {
  OSType: 'linux',
  MemoryLimit: true,
  SwapLimit: true,
  PidsLimit: true,
  CpuCfsQuota: true,
  SecurityOptions: ['name=seccomp,profile=builtin'],
};
it('accepts the required daemon capabilities', () =>
  expect(() => requireIsolation(capabilities)).not.toThrow());
it.each(Object.keys(capabilities))('refuses missing or disabled %s', (key) => {
  expect(() => requireIsolation({ ...capabilities, [key]: false })).toThrow(
    'ISOLATION_UNAVAILABLE',
  );
});
