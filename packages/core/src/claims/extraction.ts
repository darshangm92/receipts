import { z } from 'zod';
import { caseId, Explicit, unique } from './explicit.ts';
import { Source, sourceDigest, reconcile } from './proposals.ts';

export const promptVersion = 1;
export const maxBytes = 32768;
export const maxOutputTokens = 2048;
export const Usage = z
  .strictObject({
    input: z.int().min(0).max(1000000),
    cached: z.int().min(0).max(1000000),
    output: z.int().min(0).max(maxOutputTokens),
  })
  .refine((u) => u.cached <= u.input);
type Usage = z.infer<typeof Usage>;
const modelId = z.string().regex(/^[a-zA-Z0-9._-]{1,80}$/);
const Rates = z.strictObject({
  model: modelId,
  date: z.iso.date(),
  input: z.number().min(0).max(10000),
  cached: z.number().min(0).max(10000),
  output: z.number().min(0).max(10000),
});
type Rates = z.infer<typeof Rates>;
const failure = z.enum([
  'MISSING_KEY',
  'REFUSAL',
  'INCOMPLETE',
  'RATE_LIMIT',
  'PROVIDER_ERROR',
  'INVALID_RESPONSE',
  'TOO_LARGE',
  'TIMEOUT',
  'MODEL_MISMATCH',
]);
const Result = z
  .strictObject({
    text: z.string().max(maxBytes).nullable(),
    error: failure.nullable(),
    usage: Usage.nullable(),
    invalidUsage: z.literal(true).optional(),
  })
  .refine(
    (r) =>
      (r.text === null) !== (r.error === null) &&
      (!r.invalidUsage || (r.error === 'INVALID_RESPONSE' && r.usage === null)),
  );
export type ProviderResult = z.infer<typeof Result>;
export type Provider = {
  mode: 'mock' | 'replay' | 'openai';
  model: string | null;
  request: (source: Source, signal: AbortSignal) => Promise<ProviderResult>;
};
const Cases = z.array(caseId).max(16).refine(unique);
const Recording = z.strictObject({
  version: z.literal(1),
  promptVersion: z.literal(promptVersion),
  sourceDigest: z.string().regex(/^[0-9a-f]{64}$/),
  text: z.string().max(maxBytes),
});

export function offline(input: unknown) {
  const declarations = Explicit.parse(input);
  return {
    declarations,
    extraction: { mode: 'explicit', complete: declarations.complete },
  };
}

export function recorded(mode: 'mock' | 'replay', raw: unknown): Provider {
  const record = Recording.parse(raw);
  return {
    mode,
    model: null,
    async request(source) {
      if (record.sourceDigest !== sourceDigest(source))
        return { text: null, error: 'INVALID_RESPONSE', usage: null };
      return { text: record.text, error: null, usage: null };
    },
  };
}

function estimate(usage: Usage, rates: Rates) {
  const usd =
    ((usage.input - usage.cached) * rates.input +
      usage.cached * rates.cached +
      usage.output * rates.output) /
    1000000;
  return { usd, pricingDate: rates.date };
}

async function request(
  provider: Provider,
  source: Source,
  timeoutMs: number,
): Promise<ProviderResult> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeout = new Promise<ProviderResult>((resolve) => {
      timer = setTimeout(() => {
        resolve({ text: null, error: 'TIMEOUT', usage: null });
        controller.abort();
      }, timeoutMs);
    });
    const result = await Promise.race([
      provider.request(source, controller.signal),
      timeout,
    ]);
    if (
      result.usage !== null &&
      (!Usage.safeParse(result.usage).success ||
        (result.usage.output === 0 &&
          typeof result.text === 'string' &&
          result.text.length > 0))
    )
      return {
        text: null,
        error: 'INVALID_RESPONSE',
        invalidUsage: true,
        usage: null,
      };
    if (
      typeof result.text === 'string' &&
      (result.text.length > maxBytes ||
        Buffer.byteLength(result.text) > maxBytes)
    ) {
      const valid = Result.parse({ ...result, text: '' });
      return { text: null, error: 'TOO_LARGE', usage: valid.usage };
    }
    return Result.parse(result);
  } catch {
    return { text: null, error: 'PROVIDER_ERROR' as const, usage: null };
  } finally {
    clearTimeout(timer);
  }
}

export type ExtractionOptions = { timeoutMs?: number; rates?: Rates };
export async function extract(
  input: unknown,
  cases: unknown,
  provider: Provider,
  options: ExtractionOptions = {},
) {
  const source = Source.parse(input);
  const digest = sourceDigest(source);
  const refs = Cases.parse(cases);
  const timeoutMs = z
    .int()
    .min(1)
    .max(30000)
    .parse(options.timeoutMs ?? 10000);
  const mode = z.enum(['mock', 'replay', 'openai']).parse(provider.mode);
  const model =
    mode === 'openai'
      ? modelId.parse(provider.model)
      : z.null().parse(provider.model);
  const rates = options.rates && Rates.parse(options.rates);
  if (rates && (mode !== 'openai' || model !== rates.model))
    throw new Error('INVALID_RATES');
  // The validated source contains primitives only. Keep the authoritative object private.
  const result = await request(provider, { ...source }, timeoutMs);
  const { text, error } = result;
  const usage =
    mode === 'openai' && error !== 'MODEL_MISMATCH' && !result.invalidUsage
      ? result.usage
      : null;
  const usageStatus = result.invalidUsage
    ? 'invalid'
    : error === 'MODEL_MISMATCH'
      ? 'unverified'
      : usage
        ? 'reported'
        : 'unavailable';
  const metadata = {
    version: 1,
    promptVersion,
    mode,
    model,
    sourceDigest: digest,
    ...(mode === 'openai' ? { usageStatus } : {}),
    usage,
    estimatedCost: rates && usage ? estimate(usage, rates) : null,
    redactions: 0,
  };
  function unavailable(code: string) {
    return {
      declarations: null,
      extraction: {
        ...metadata,
        status: 'unavailable',
        complete: false,
        errors: [code],
      },
    };
  }
  if (text === null) return unavailable(error ?? 'INVALID_RESPONSE');

  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return unavailable('INVALID_JSON');
  }
  const declarations = reconcile(source, refs, raw);
  if (typeof declarations === 'string') return unavailable(declarations);
  const { complete } = declarations;
  return {
    declarations,
    extraction: {
      ...metadata,
      complete,
      status: complete ? 'completed' : 'partial',
      errors: complete ? [] : ['UNMAPPED_TEXT'],
    },
  };
}
