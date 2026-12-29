import { coveragePins } from './pins.ts';

// Reviewed against the two pinned TS blobs, independently of provider output.
// Each hunk entry denotes a non-statement, a plain statement or a binary decision.
export const hunks = [
  {
    path: 'src/freight.ts',
    source: coveragePins.freight,
    first: 1,
    deleted: 0,
    kinds: ['excluded', 'excluded', 'decision', 'excluded'],
    transform:
      'f006293332a39cefdad67d7da7ea8179648fd3f303169062094f95915acf493d',
  },
  {
    path: 'src/pricing.ts',
    source: coveragePins.gap,
    first: 6,
    deleted: 1,
    kinds: ['excluded', 'decision', 'decision', 'statement', 'excluded'],
    transform:
      '6273a5239ac6d3989ba7fcee9cd3054243ef4c3bb01a5ba6ebbdbb05b2dae0ac',
  },
] as const;
export type Hunk = (typeof hunks)[number];

// Only the selected assertion and the optional pinned straight-line control
// can call these functions. Both assertions must have completed successfully.
export function invocations(broad: boolean, input: number) {
  return { pricing: broad ? [input, 50] : [input], freight: broad ? [50] : [] };
}
export type Calls = ReturnType<typeof invocations>;
export function bounds(hunk: Hunk, calls: Calls) {
  const shipping = hunk.path === 'src/freight.ts';
  const inputs = shipping ? calls.freight : calls.pricing;
  const entries = inputs.length;
  const arms = (threshold: number) => {
    const yes = inputs.filter((q) => q >= threshold).length;
    return [yes, entries - yes] as const;
  };
  return { shipping, entries, bulk: arms(50), tier: arms(10) };
}
