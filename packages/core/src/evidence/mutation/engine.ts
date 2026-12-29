import { z } from 'zod';
import { digest } from '../../git/files.ts';
import type { Change } from '../coverage/diff.ts';
import { hunks } from '../coverage/profile.ts';
import {
  pricing,
  freight,
  inventory,
  original,
  switched,
  sites,
  same,
} from './profile.ts';

const point = z.strictObject({
  line: z.int().nonnegative(),
  column: z.int().nonnegative(),
});
const report = z.strictObject({
  files: z
    .array(z.strictObject({ name: z.string(), content: z.string().max(32768) }))
    .length(2),
  mutants: z
    .array(
      z.strictObject({
        id: z.string(),
        fileName: z.string(),
        location: z.strictObject({ start: point, end: point }),
        mutatorName: z.string(),
        replacement: z.string(),
      }),
    )
    .max(20),
});
const range = (line: number, column: number, length: number) => ({
  start: { line: line - 1, column: column - 1 },
  end: { line: line - 1, column: column - 1 + length },
});
export function targets(diff: Change[]) {
  if (diff.length !== hunks.length) throw new Error('MUTATION_SCOPE');
  for (const [i, h] of hunks.entries()) {
    const f = diff[i];
    if (
      !f ||
      f.path !== h.path ||
      f.previous !== null ||
      f.deleted !== h.deleted ||
      !same(
        f.changed,
        h.kinds.map((_, k) => h.first + k),
      ) ||
      digest(Buffer.from(f.source)) !== original[h.path]
    )
      throw new Error('MUTATION_SCOPE');
    for (const m of inventory.filter((m) => m.path === f.path)) {
      const source = f.source.split('\n')[m.line - 1];
      if (
        !f.changed.includes(m.line) ||
        source?.slice(m.column - 1, m.column - 1 + m.before.length) !== m.before
      )
        throw new Error('MUTATION_LOCATION');
    }
  }
  return ranges();
}
export function ranges() {
  return [pricing, freight].map((name) => ({
    name,
    mutate: sites
      .filter((s) => s.path === name)
      .map((s) =>
        range(s.line, s.column, ('quantity >= ' + s.threshold).length),
      ),
  }));
}
export function verifyEngine(raw: unknown) {
  const data = report.parse(raw);
  if (
    data.mutants.length !== inventory.length ||
    data.mutants.some((m, i) => {
      const target = inventory[i];
      return (
        !target ||
        m.fileName !== target.path ||
        m.id !== target.nativeId ||
        m.mutatorName !== target.operator ||
        m.replacement !== target.after ||
        !same(
          m.location,
          range(target.line, target.column, target.before.length),
        )
      );
    })
  )
    throw new Error('MUTATION_INVENTORY');
  const files: Record<string, Buffer> = {};
  for (const [i, name] of ([pricing, freight] as const).entries()) {
    const row = data.files[i];
    if (
      !row ||
      row.name !== name ||
      digest(Buffer.from(row.content)) !== switched[name]
    )
      throw new Error('MUTATION_CODE');
    files[name] = Buffer.from(row.content);
  }
  return files;
}
