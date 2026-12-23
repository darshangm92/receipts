import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const selected = 'scenarios/selected.test.ts';
const instrument = {
  name: 'receipts-direct-call',
  enforce: 'pre',
  transform(code, id) {
    if (resolve(id) !== resolve(selected)) return;
    const assertion = /expect\(quantityTotal\((\d+)\)\)\.toBe\((\d+)\);/g;
    const [match, ...extra] = code.matchAll(assertion);
    if (!match || extra.length) throw new Error('UNSUPPORTED_ASSERTION');
    // Exact source is pinned before execution. Observe the actual operand of toBe.
    const replacement =
      'expect(observe(' +
      match[1] +
      ', ' +
      match[2] +
      ')).toBe(' +
      match[2] +
      ');';
    return (
      code.replace(match[0], replacement) +
      `
import {writeFileSync} from 'node:fs';
function observe(input,expected){
  const actual=quantityTotal(input);
  writeFileSync('call.json',JSON.stringify({version:1,input,expected,actual}),{flag:'wx'});
  return actual;
}`
    );
  },
};

const reporter = {
  onTestRunEnd(modules, errors, reason) {
    const results = modules.flatMap((m) =>
      Array.from(m.children.allTests(), (t) => ({
        path: m.relativeModuleId.replaceAll('\\', '/'),
        title: t.fullName,
        status: t.result().state,
        errors: (t.result().errors ?? []).map((e) => ({
          name: e.name,
          expected: e.expected,
          actual: e.actual,
        })),
        duration: t.diagnostic()?.duration,
      })),
    );
    writeFileSync(
      'report.json',
      JSON.stringify({
        version: 1,
        reason,
        modules: modules.length,
        errors:
          errors.length + modules.reduce((n, m) => n + m.errors().length, 0),
        results,
      }),
      { flag: 'wx' },
    );
  },
};
export default {
  plugins: [instrument],
  cacheDir: '.cache',
  test: {
    include: [selected],
    pool: 'threads',
    maxWorkers: 1,
    retry: 0,
    reporters: [reporter],
    cache: false,
  },
};
