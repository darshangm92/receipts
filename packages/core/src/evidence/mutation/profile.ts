import { z } from 'zod';
import { selected, hash } from '../../contracts/records.ts';
import { pins } from '../profile.ts';
import { coveragePins } from '../coverage/pins.ts';

export const engine = '@stryker-mutator/instrumenter@10.3.0';
export const config =
  '594fa460be8686731d152928809d895d044d04455362ac3fe20ad344eb955590';
export const generator =
  'c146afe92fb3d4cec66fa9994450efcfee2e3e2af36d305a4ab8fb254e4bf86f';
export const pricing = 'src/pricing.ts',
  freight = 'src/freight.ts';
export const original = {
  [pricing]: coveragePins.gap,
  [freight]: coveragePins.freight,
} as const;
// Pins bind Stryker's complete switch placement and ID order, not just metadata.
export const switched = {
  [pricing]: 'c8684189de2b6d635b01193e23b2d0673726795b36b68f2b32dc14168a3c6ba0',
  [freight]: 'a57fa30640a49e3675318330caf8d1b3356f4991516e60f22818b486436a3434',
} as const;
export const groups = {
  selected: {
    group: 'selected',
    path: selected,
    title: 'boundary',
    test: pins.boundary,
  },
  wholesale: {
    group: 'wholesale',
    path: 'scenarios/wholesale.test.ts',
    title: 'wholesale shipping',
    test: coveragePins.suite,
  },
} as const;
export type Group = keyof typeof groups;
export const GroupName = z.enum(['selected', 'wholesale']);
export const Manifest = z.strictObject({
  group: GroupName,
  path: z.string(),
  title: z.string(),
  test: hash,
});
export const sites = [
  { path: pricing, line: 7, column: 19, threshold: 10 },
  { path: pricing, line: 8, column: 7, threshold: 50 },
  { path: freight, line: 3, column: 10, threshold: 50 },
] as const;
export const Identity = z.strictObject({
  id: z.string().max(64),
  nativeId: z.string().regex(/^\d{1,2}$/),
  path: z.enum([pricing, freight]),
  source: hash,
  line: z.int().positive(),
  column: z.int().positive(),
  before: z.string().max(32),
  after: z.string().max(32),
  operator: z.enum(['ConditionalExpression', 'EqualityOperator']),
});
export type Identity = z.infer<typeof Identity>;
export const inventory: readonly Identity[] = sites.flatMap(
  ({ path, line, column, threshold }, i) =>
    ['true', 'false', 'quantity > ' + threshold, 'quantity < ' + threshold].map(
      (after, j) =>
        Identity.parse({
          id:
            path +
            '#' +
            line +
            ':' +
            column +
            '/' +
            ['true', 'false', 'gt', 'lt'][j],
          nativeId: String(i * 4 + j),
          path,
          line,
          column,
          source: original[path],
          before: 'quantity >= ' + threshold,
          after,
          operator: j < 2 ? 'ConditionalExpression' : 'EqualityOperator',
        }),
    ),
);
export const same = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);
