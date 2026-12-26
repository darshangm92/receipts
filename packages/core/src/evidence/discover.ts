import { Example } from '../claims/explicit.ts';

// A closed grammar for a complete one-case file. Never execute submitted text.
const header =
  /^import \{ expect, it \} from 'vitest';\n(?:import \{ ([A-Za-z]+) \} from '\.\.\/src\/(pricing|policies)\.ts';\n)?\n/;
const definition =
  /^it\('([a-z][a-z0-9-]{0,39})', \(\) => \{\n {2}expect\(([^()\n]+|[A-Za-z]+\([0-9truefals, ]+\))\)\.toBe\((0|[1-9][0-9]{0,15})\);\n\}\);\n?$/;

function parseCase(source: string) {
  const nonCall =
    /^import \{ expect, it \} from 'vitest';\nimport \{ ([a-zA-Z]+) \} from '\.\.\/src\/[a-z]+\.ts';\n\nit\('([a-z-]+)', \(\) => \{\n {2}expect\(\1\)\.toBe\('[^'\n]'\);\n\}\);\n?$/.exec(
      source,
    );
  if (nonCall?.[2]) return { title: nonCall[2], unrelated: true, line: 5 };
  const imports = header.exec(source);
  if (!imports) return;
  const match = definition.exec(source.slice(imports[0].length));
  if (!match) return;
  const [, title, expr, expected] = match;
  if (!title || !expr || !expected || !Number.isSafeInteger(Number(expected)))
    return;
  if (
    !imports[1] &&
    /^(0|[1-9][0-9]{0,15})$/.test(expr) &&
    Number.isSafeInteger(Number(expr))
  )
    return {
      title,
      literal: Number(expr),
      expected: Number(expected),
      line: 4,
    };
  const call = /^([A-Za-z]+)\((.*)\)$/.exec(expr);
  if (!call?.[2] || call[1] !== imports[1]) return;
  const args = call[2].split(/, */);
  if (args.some((arg) => !/^(true|false|0|[1-9][0-9]{0,15})$/.test(arg)))
    return;
  const parsed = Example.safeParse({
    target: 'src/' + imports[2] + '.ts#' + call[1],
    args: args.map((arg) =>
      arg === 'true' ? true : arg === 'false' ? false : Number(arg),
    ),
    expected: Number(expected),
  });
  if (parsed.success) return { title, example: parsed.data, line: 5 };
}

export function discover(before: string | null, after: string, title: string) {
  const current = parseCase(after);
  if (!current || current.title !== title) return;
  if (before !== null) {
    const previous = parseCase(before);
    if (
      !previous ||
      previous.title !== title ||
      JSON.stringify(previous) === JSON.stringify(current)
    )
      return;
  }
  return current;
}
export type Site = NonNullable<ReturnType<typeof discover>>;
