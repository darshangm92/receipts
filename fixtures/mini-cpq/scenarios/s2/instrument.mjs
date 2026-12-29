import { Instrumenter } from '@stryker-mutator/instrumenter';
import { readFileSync, writeFileSync } from 'node:fs';

const disabled = () => false;
const silent = () => undefined;
const fail = () => {
  throw new Error('ENGINE_DIAGNOSTIC');
};
const engine = new Instrumenter({
  isDebugEnabled: disabled,
  isTraceEnabled: disabled,
  isInfoEnabled: disabled,
  isWarnEnabled: () => true,
  isErrorEnabled: () => true,
  isFatalEnabled: () => true,
  trace: silent,
  debug: silent,
  info: silent,
  warn: fail,
  error: fail,
  fatal: fail,
});
const files = JSON.parse(readFileSync('ranges.json', 'utf8')).map(
  ({ name, mutate }) => ({
    name,
    mutate,
    content: readFileSync(name, 'utf8'),
  }),
);
const { files: output, mutants } = await engine.instrument(files, {
  plugins: null,
  legacyDecorators: false,
  ignorers: [],
  excludedMutations: [],
});
if (mutants.length > 20 || output.length !== 2) throw new Error('ENGINE_LIMIT');
writeFileSync(
  'inventory.json',
  JSON.stringify({
    mutants,
    files: output.map(({ name, content }) => ({ name, content })),
  }),
  { flag: 'wx' },
);
