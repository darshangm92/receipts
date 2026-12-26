import { main } from './main.ts';

try {
  await main(process.env);
} catch {
  // Raw exceptions can contain event text, tokens, signed URLs or process output.
  console.error(
    'RECEIPTS_ACTION_FAILED: eligibility, isolation, provenance or publication check failed.',
  );
  process.exitCode = 1;
}
