import { z } from 'zod';
import { git, resolveRefs } from '../../git/repository.ts';
import { sha, type Revisions } from '../../contracts/records.ts';

const pathSchema = z
  .string()
  .max(200)
  .regex(/^[\w-][\w.-]*(?:\/[\w-][\w.-]*)*$/)
  .refine(
    (p) =>
      !p
        .split('/')
        .some(
          (part) =>
            part.endsWith('.') ||
            /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(part),
        ),
  );
const production = (p: string) =>
  p.startsWith('src/') && p.endsWith('.ts') && !/\.(test|spec|d)\.ts$/.test(p);
export type Change = {
  path: string;
  previous: string | null;
  deleted: number;
  changed: number[];
  source: string;
};
function blob(repo: string, id: string) {
  const data = git(repo, 'cat-file', 'blob', sha.parse(id));
  if (data.includes(0) || data.length > 131072)
    throw new Error('UNSUPPORTED_SOURCE');
  return new TextDecoder('utf-8', { fatal: true }).decode(data);
}
export function sourceLines(source: string) {
  return source === '' ? [] : source.replace(/\n$/, '').split('\n');
}

// Use raw NUL-delimited names and object IDs. Never parse paths from patch text.
export function changes(repo: string, refs: Revisions): Change[] {
  const { mergeBase, head } = resolveRefs(repo, refs.baseTip, refs.head);
  if (mergeBase !== refs.mergeBase) throw new Error('BASE_DRIFT');
  const fields = git(
    repo,
    'diff',
    '--no-ext-diff',
    '--no-textconv',
    '--raw',
    '-z',
    '--no-abbrev',
    '--find-renames',
    mergeBase,
    head,
    '--',
  )
    .toString()
    .split('\0');
  const result: Change[] = [];
  const paths = new Set<string>();
  for (let i = 0; i < fields.length - 1;) {
    const match =
      /^:(?:100644|000000) (?:100644|000000) ([a-f0-9]{40}) ([a-f0-9]{40}) ([AMD]|R\d{3})$/.exec(
        fields[i++] ?? '',
      );
    if (!match) throw new Error('UNSUPPORTED_CHANGE');
    const old = sha.parse(match[1]),
      next = sha.parse(match[2]);
    const first = pathSchema.parse(fields[i++]);
    const rename = match[3]?.startsWith('R');
    const path = rename ? pathSchema.parse(fields[i++]) : first;
    if (paths.has(path.toLowerCase())) throw new Error('PATH_COLLISION');
    paths.add(path.toLowerCase());
    if (!production(path) && !production(first)) continue;
    if (result.length >= 32) throw new Error('DIFF_LIMIT');
    const added = match[3] === 'A' || !production(first);
    const removed = match[3] === 'D' || !production(path);
    const source = removed ? '' : blob(repo, next);
    const lines = sourceLines(source);
    let deleted = 0;
    const changed: number[] = [];
    if (added) lines.forEach((_, i) => changed.push(i + 1));
    else if (removed) deleted = sourceLines(blob(repo, old)).length;
    else if (old !== next) {
      const patch = git(
        repo,
        'diff',
        '--no-ext-diff',
        '--no-textconv',
        '--unified=0',
        '--text',
        old,
        next,
      ).toString();
      for (const hunk of patch.matchAll(
        /^@@ -\d+(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/gm,
      )) {
        deleted += Number(hunk[1] ?? 1);
        const start = Number(hunk[2]),
          count = Number(hunk[3] ?? 1);
        for (let n = start; n < start + count; n++) changed.push(n);
      }
      if (!changed.length && !deleted) throw new Error('INVALID_HUNKS');
    }
    if (changed.length > 1000 || changed.some((n) => n < 1 || n > lines.length))
      throw new Error('DIFF_LIMIT');
    result.push({
      path,
      previous: rename ? first : null,
      deleted,
      changed,
      source,
    });
  }
  return result;
}
