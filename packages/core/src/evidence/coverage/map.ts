import { hunks, type Hunk, type Calls } from './profile.ts';
import { integrity } from './counters.ts';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  TraceMap,
  decodedMappings,
  encodedMappings,
} from '@jridgewell/trace-mapping';
import ts from 'typescript';
import { z } from 'zod';
import { digest } from '../../git/files.ts';
import { sourceLines, type Change } from './diff.ts';
import {
  Measurement,
  totals,
  type FileResult,
  type Failure,
} from './contract.ts';

const n = z.int().nonnegative();
const pos = z.strictObject({ line: z.int().positive(), column: n });
const span = z.strictObject({
  start: pos,
  end: z.strictObject({ line: z.int().positive(), column: n.nullable() }),
});
const implicit = z.strictObject({
  start: z.strictObject({}),
  end: z.strictObject({}),
});
const id = z.string().regex(/^(0|[1-9]\d{0,4})$/);
const row = z.strictObject({
  path: z.string(),
  statementMap: z.record(id, span),
  s: z.record(id, n),
  fnMap: z.record(
    id,
    z.strictObject({ name: z.string(), decl: span, loc: span, line: n }),
  ),
  f: z.record(id, n),
  branchMap: z.record(
    id,
    z.strictObject({
      loc: span,
      type: z.enum(['cond-expr', 'if', 'binary-expr']),
      locations: z.array(z.union([span, implicit])).max(32),
      line: n,
    }),
  ),
  b: z.record(id, z.array(n).max(32)),
  meta: z.strictObject({
    lastBranch: n,
    lastFunction: n,
    lastStatement: n,
    seen: z.record(z.string(), n),
    fnNames: z.record(z.string(), n),
  }),
});
export type ProviderRow = z.infer<typeof row>;
const rawMap = z.strictObject({
  version: z.literal(3),
  names: z.array(z.string()),
  ignoreList: z.array(n).length(0).optional(),
  file: z.string().optional(),
  mappings: z
    .string()
    .min(1)
    .max(524288)
    .regex(/^[a-zA-Z0-9+/;,]+$/),
  sources: z.tuple([z.string()]),
  sourcesContent: z.tuple([z.string()]),
});
const capture = z.strictObject({
  url: z.string(),
  map: z.unknown().optional(),
  code: z.string(),
});
type Capture = z.infer<typeof capture>;

function mappedLocations(
  input: Capture,
  source: string,
  hunk: Hunk | undefined,
) {
  const m = rawMap.parse(input.map);
  if (m.sources[0] !== input.url || m.sourcesContent[0] !== source)
    throw new Error('MAP_SOURCE');
  if (hunk) {
    // Only the terminal Vite data-URL comment varies by load mode. Pin every
    // executable byte and the entire ordered v3 segment stream as one unit.
    const code = input.code.replace(
      /\/\/# sourceMappingSource=vite-generated\n\/\/# sourceMappingURL=data:application\/json;base64,[A-Za-z0-9+/]+=*\n$/,
      '',
    );
    const file = fileURLToPath(input.url).replaceAll('\\', '/');
    if (
      (m.file !== '/' + hunk.path && m.file !== file) ||
      digest(Buffer.from(JSON.stringify([code, m.names, m.mappings]))) !==
        hunk.transform
    )
      throw new Error('MAP_TRANSFORM');
  }
  const lines = sourceLines(source);
  const generated = input.code.split('\n');
  const positions = new Set<string>();
  const { version, names, sources, mappings } = m;
  const decoded = decodedMappings(
    new TraceMap({ version, names, sources, mappings }),
  );
  if (
    encodedMappings(
      new TraceMap({ version, names, sources, mappings: decoded }),
    ) !== mappings
  )
    throw new Error('MAP_ENCODING');
  for (const [i, segments] of decoded.entries()) {
    for (const seg of segments) {
      if (seg[0] < 0 || seg[0] > (generated[i]?.length ?? -1))
        throw new Error('MAP_GENERATED');
      if (seg.length === 1) continue;
      if (
        seg[1] !== 0 ||
        seg[3] < 0 ||
        seg[3] > (lines[seg[2]]?.length ?? -1) ||
        (seg.length === 5 && !m.names[seg[4]])
      )
        throw new Error('MAP_ORIGINAL');
      positions.add(seg[2] + 1 + ':' + seg[3]);
    }
  }
  return positions;
}

// Independently inventory statement starts in the supported plain TS profile.
// A dropped counter or unsupported continuation cannot silently shrink the set.
function inventory(source: string) {
  const ast = ts.createSourceFile(
    'input.ts',
    source,
    ts.ScriptTarget.Latest,
    true,
  );
  const starts = new Map<number, Set<number>>();
  const noncode = new Set<number>();
  function visit(node: ts.Node) {
    const { line, character } = ast.getLineAndCharacterOfPosition(
      node.getStart(ast),
    );
    if (
      ts.isFunctionDeclaration(node) ||
      ts.isTypeAliasDeclaration(node) ||
      ts.isInterfaceDeclaration(node)
    )
      noncode.add(line + 1);
    if (
      ts.isIfStatement(node) ||
      ts.isExpressionStatement(node) ||
      ts.isReturnStatement(node) ||
      ts.isThrowStatement(node) ||
      (ts.isVariableDeclaration(node.parent) &&
        node.parent.initializer === node)
    ) {
      const set = starts.get(line + 1) ?? new Set<number>();
      set.add(character);
      starts.set(line + 1, set);
    }
    ts.forEachChild(node, visit);
  }
  ts.forEachChild(ast, visit);
  const scanner = ts.createScanner(
    ts.ScriptTarget.Latest,
    true,
    ts.LanguageVariant.Standard,
    source,
  );
  const code = new Set<number>();
  for (
    let token = scanner.scan();
    token !== ts.SyntaxKind.EndOfFileToken;
    token = scanner.scan()
  ) {
    if (
      token !== ts.SyntaxKind.OpenBraceToken &&
      token !== ts.SyntaxKind.CloseBraceToken &&
      token !== ts.SyntaxKind.SemicolonToken
    )
      code.add(
        ast.getLineAndCharacterOfPosition(scanner.getTokenPos()).line + 1,
      );
  }
  return {
    starts,
    excluded: (line: number) =>
      !starts.has(line) && (!code.has(line) || noncode.has(line)),
  };
}

function measureFile(
  change: Change,
  report: z.infer<typeof row> | undefined,
  input: Capture | undefined,
  failed: Failure | undefined,
  calls: Calls | undefined,
): FileResult {
  const { path, previous, deleted, changed, source } = change;
  const sourceSha256 = digest(Buffer.from(source));
  const { starts, excluded } = inventory(source);
  function unresolved(mapping: FileResult['mapping']): FileResult {
    return {
      path,
      previous,
      deleted,
      sourceSha256,
      mapping,
      lines: changed.map((number) => ({
        number,
        state: excluded(number) ? 'excluded' : 'unknown',
        branches: null,
      })),
    };
  }
  if (failed) return unresolved(failed);
  if (changed.every(excluded)) return unresolved('not applicable');
  if (!report) return unresolved('missing file');
  if (!input?.map) return unresolved('missing map');
  const hunk = hunks.find((h) => h.path === path);
  if (hunk && sourceSha256 !== hunk.source) throw new Error('SOURCE_DRIFT');
  let positions: Set<string>;
  try {
    positions = mappedLocations(input, source, hunk);
  } catch (error) {
    if (
      error instanceof z.ZodError ||
      (error instanceof Error &&
        /^MAP_(SOURCE|TRANSFORM|ENCODING|GENERATED|ORIGINAL)$/.test(
          error.message,
        ))
    )
      return unresolved('invalid map');
    throw error;
  }
  const confidence = hunk
    ? calls
      ? integrity(hunk, report, calls)
      : 'invalid counters'
    : Object.keys(report.branchMap).length ||
        Object.keys(report.b).length ||
        report.meta.lastBranch
      ? 'branches unavailable'
      : 'verified';
  if (confidence === 'invalid counters') return unresolved(confidence);
  const sourceText = sourceLines(source);
  function check(loc: z.infer<typeof span>) {
    const { start, end } = loc;
    if (start.column >= (sourceText[start.line - 1]?.length ?? 0))
      throw new Error('INVALID_LOCATION');
    if (
      !sourceText[start.line - 1] ||
      end.line < start.line ||
      end.line > sourceText.length ||
      (end.column !== null &&
        (end.column > (sourceText[end.line - 1]?.length ?? -1) ||
          (start.line === end.line && end.column < start.column)))
    )
      throw new Error('INVALID_LOCATION');
  }
  const hits = new Map<string, boolean>();
  for (const [key, loc] of Object.entries(report.statementMap)) {
    check(loc);
    const { line, column } = loc.start;
    const position = line + ':' + column;
    if (!starts.get(line)?.has(column) || hits.has(position))
      return unresolved('invalid map');
    if (positions.has(position)) hits.set(position, Boolean(report.s[key]));
  }
  const branches = new Map<number, boolean[]>();
  if (confidence === 'verified') {
    for (const [key, branch] of Object.entries(report.branchMap)) {
      const counts = report.b[key];
      if (!counts) throw new Error('INVALID_BRANCH');
      branches.set(branch.line, counts.map(Boolean));
    }
  }
  const lines = changed.map((number): FileResult['lines'][number] => {
    if (excluded(number)) return { number, state: 'excluded', branches: null };
    const keys = [...(starts.get(number) ?? [])].map(
      (col) => number + ':' + col,
    );
    if (!keys.length || keys.some((k) => !hits.has(k)))
      return { number, state: 'unknown', branches: null };
    return {
      number,
      state: keys.some((k) => hits.get(k)) ? 'hit' : 'miss',
      branches: branches.get(number) ?? null,
    };
  });
  return {
    path,
    previous,
    deleted,
    sourceSha256,
    mapping: lines.some((l) => l.state === 'unknown')
      ? 'incomplete'
      : confidence,
    lines,
  };
}

export function measure(
  root: string,
  changes: Change[],
  raw: unknown,
  maps: unknown,
  failed?: Failure,
  calls?: Calls,
): Measurement {
  const filesByPath = new Map(changes.map((c) => [resolve(root, c.path), c]));
  const reports = z.record(z.string(), row).parse(raw);
  for (const [key, r] of Object.entries(reports)) {
    if (!filesByPath.has(key) || key !== r.path)
      throw new Error('INVALID_COVERAGE_PATH');
    for (const [index, values, size] of [
      [r.statementMap, r.s, r.meta.lastStatement],
      [r.fnMap, r.f, r.meta.lastFunction],
    ] as const) {
      if (
        Object.keys(index).length !== size ||
        Object.keys(values).length !== size ||
        Object.keys(index).some(
          (k, i) => Number(k) !== i || !Object.hasOwn(values, k),
        )
      )
        throw new Error('INVALID_COUNTERS');
    }
  }
  const captures = new Map<string, Capture>();
  for (const m of z.array(capture).max(32).parse(maps)) {
    let path: string;
    try {
      path = fileURLToPath(m.url);
    } catch (error) {
      if (
        error instanceof URIError ||
        (error instanceof TypeError &&
          'code' in error &&
          typeof error.code === 'string' &&
          [
            'ERR_INVALID_URL',
            'ERR_INVALID_URL_SCHEME',
            'ERR_INVALID_FILE_URL_PATH',
            'ERR_INVALID_FILE_URL_HOST',
          ].includes(error.code))
      )
        throw new Error('INVALID_MAP_PATH', { cause: error });
      throw error;
    }
    if (
      !filesByPath.has(path) ||
      captures.has(path) ||
      pathToFileURL(path).href !== m.url
    )
      throw new Error('INVALID_MAP_PATH');
    captures.set(path, m);
  }
  const files = changes.map((change) => {
    const path = resolve(root, change.path);
    return measureFile(
      change,
      reports[path],
      captures.get(path),
      failed,
      calls,
    );
  });
  return Measurement.parse({ files, ...totals(files) });
}
