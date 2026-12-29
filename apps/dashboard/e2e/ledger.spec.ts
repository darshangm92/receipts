import { test, expect, type Page } from '@playwright/test';

async function localDetail(page: Page, id: string, verdict: string) {
  const heading =
    id === 'boundary'
      ? 'The inclusive ten-unit tier now totals 90000 paise.'
      : 'The eleven-unit test detects the old tier defect.';
  const detail = page.getByRole('main').filter({
    has: page.getByRole('heading', { level: 1, name: heading, exact: true }),
  });
  await expect(
    detail.getByRole('link', { name: id, exact: true }),
  ).toHaveAttribute('href', '#/receipts/' + id);
  await expect(
    detail.getByText(id + '-1', { exact: true }).filter({ visible: true }),
  ).toBeVisible();
  await expect(detail.getByText('Local demonstration')).toBeVisible();
  await expect(detail.getByText(verdict, { exact: false })).toBeVisible();
  return detail;
}

for (const [units, id, caseId, verdict, base, head, reason] of [
  [
    10,
    'boundary',
    'boundary/ten',
    'Proven',
    '₹1,000',
    '₹900',
    'base-mismatch-head-pass',
  ],
  [
    11,
    'already-green',
    'already-green/eleven',
    'Contradicted',
    '₹990',
    '₹990',
    'base-already-green',
  ],
] as const) {
  test('quote to ' + id + ' and original observations', async ({ page }) => {
    await page.goto('./');
    await page.getByRole('button', { name: units + ' units' }).click();
    await expect(
      page.getByRole('status', { name: 'Quote total' }),
    ).toContainText(head);
    await page
      .getByRole('link', { name: 'Inspect local ' + units + '-unit claim' })
      .click();
    await expect(page).toHaveURL(
      new RegExp('/receipts/#/receipts/' + id + '/' + id + '-1$'),
    );
    const detail = await localDetail(page, id, verdict);
    await expect(detail).toBeFocused();
    await expect(detail.getByText(caseId, { exact: true })).toBeVisible();
    await expect(
      detail.getByText('Expected ' + head, { exact: false }),
    ).toBeVisible();
    for (const n of [1, 2]) {
      const row = detail
        .getByRole('row')
        .filter({ has: page.getByRole('rowheader', { name: String(n) }) });
      await expect(row.getByRole('cell')).toHaveText([
        base + (units === 10 ? 'Mismatch' : 'Pass'),
        head + 'Pass',
      ]);
    }
    await detail.getByText('Source and reproduction').click();
    await expect(
      detail
        .getByRole('definition')
        .filter({ hasText: new RegExp('^' + id + '-1$') }),
    ).toBeVisible();
    await expect(
      detail.getByText('base-1, base-2, head-1, head-2'),
    ).toBeVisible();
    await expect(
      detail.getByText('direct-regression v1.0.0 · ' + reason),
    ).toBeVisible();
    await expect(detail.getByText('npm run demo -- ' + id)).toBeVisible();
    const source = detail.getByRole('link', {
      name: 'fixtures/mini-cpq/scenarios/' + id + '.ts',
    });
    const href = await source.evaluate((link: HTMLAnchorElement) => link.href);
    const file = await page.request.get(href);
    expect(file.ok()).toBe(true);
    expect(await file.text()).toContain(
      'expect(quantityTotal(' +
        units +
        ')).toBe(' +
        (units === 10 ? '90000' : '99000') +
        ')',
    );
    await expect(
      detail.getByText('evidence/p3/' + id + '/receipt.json'),
    ).toBeVisible();
    await page.goBack();
    await expect(
      page.getByRole('heading', { name: 'Quote calculator' }),
    ).toBeVisible();
    await expect(page.getByLabel('Quantity', { exact: true })).toHaveValue(
      String(units),
    );
    await expect(page.getByRole('main')).toBeFocused();
    await page.goForward();
    await localDetail(page, id, verdict);
    await expect(detail.getByRole('table')).toBeVisible();
    await expect(detail).toBeFocused();
    await page.reload();
    await localDetail(page, id, verdict);
    await expect(detail.getByRole('table')).toBeVisible();
  });
}

test('history, combined filters and exact synthetic claim', async ({
  page,
}) => {
  await page.goto('./#/receipts');
  await expect(page.getByRole('status')).toHaveText(
    'Matching claims · 6 Receipts · 5',
  );
  await page.getByLabel('Provenance').selectOption('synthetic');
  await page.getByLabel('Verdict').selectOption('Contradicted');
  await page.getByLabel('Search').fill('mixed/nine');
  await expect(page.getByText(/No filter matches/)).toBeVisible();
  await page.getByLabel('Search').fill('mixed/ten');
  await expect(page.getByRole('status')).toHaveText(
    'Matching claims · 1 Receipts · 1',
  );
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await page.getByRole('link', { name: 'mixed', exact: true }).click();
  await page.getByRole('link', { name: 'Ten units cost 90000.' }).click();
  await expect(page.getByText(/No test ran/)).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Unavailable' })).toHaveCount(2);
  await expect(page.getByText('Synthetic example')).toBeVisible();
});
test('no local evidence for nine, unknown pages, IDs and assets', async ({
  page,
  request,
}) => {
  await page.goto('./');
  await page.getByRole('button', { name: '9 units' }).click();
  await expect(page.getByText(/No matching test receipt/)).toBeVisible();
  for (const [path, heading] of [
    ['/unknown', 'Page not found'],
    ['/receipts/unknown', 'Receipt not found'],
    ['/receipts/mixed/missing', 'Claim not found'],
  ] as const) {
    await page.goto('./#' + path);
    await expect(page.getByRole('heading', { name: heading })).toBeVisible();
  }
  expect((await request.get('./assets/missing.js')).status()).toBe(404);
});
test('network failure and recovery', async ({ page }) => {
  await page.goto('./#/receipts');
  await expect(
    page.getByRole('link', { name: 'boundary', exact: true }),
  ).toBeVisible();
  await page.route('**/ledger/index.json', (route) => route.abort('failed'), {
    times: 1,
  });
  await page.reload();
  await expect(page.getByRole('alert')).toContainText('Network failure');
  await expect(
    page.getByRole('link', { name: 'boundary', exact: true }),
  ).toHaveCount(0);
  await page.getByRole('button', { name: 'Retry ledger' }).click();
  await expect(
    page.getByRole('link', { name: 'boundary', exact: true }),
  ).toBeVisible();
});
test('offline loading, retry and explicit loading state', async ({
  page,
  context,
}) => {
  await page.goto('./#/receipts');
  await expect(
    page.getByRole('link', { name: 'boundary', exact: true }),
  ).toBeVisible();
  await page.route(
    '**/ledger/index.json',
    async (route) => {
      await context.setOffline(true);
      await route.abort('internetdisconnected');
    },
    { times: 1 },
  );
  await page.reload();
  await expect(page.getByRole('alert')).toContainText('offline');
  await context.setOffline(false);
  await page.route(
    '**/ledger/index.json',
    async (route) => {
      await expect(page.getByRole('status')).toHaveText('Loading receipts…');
      await route.continue();
    },
    { times: 1 },
  );
  await page.getByRole('button', { name: 'Retry ledger' }).click();
  await expect(
    page.getByRole('link', { name: 'boundary', exact: true }),
  ).toBeVisible();
});
test('missing and invalid records do not become samples', async ({ page }) => {
  await page.goto('./#/receipts');
  await expect(
    page.getByRole('link', { name: 'boundary', exact: true }),
  ).toBeVisible();
  for (const [body, message] of [
    ['{', 'Invalid receipt data'],
    ['{"version":2}', 'Unsupported data version'],
    ['{"version":1,"records":[]}', 'Invalid receipt data'],
  ] as const) {
    await page.route(
      '**/ledger/index.json',
      (route) => route.fulfill({ body }),
      { times: 1 },
    );
    await page.reload();
    await expect(page.getByText(message, { exact: false })).toBeVisible();
    await expect(
      page.getByText('No receipts have been published yet'),
    ).toHaveCount(0);
    await expect(
      page.getByRole('link', { name: 'boundary', exact: true }),
    ).toHaveCount(0);
  }
  await page.route('**/ledger/boundary-*.json', (route) =>
    route.fulfill({ status: 404 }),
  );
  await page.reload();
  await expect(page.getByRole('alert')).toContainText(
    'Receipt data is missing',
  );
  await expect(
    page.getByRole('link', { name: 'boundary', exact: true }),
  ).toHaveCount(0);
});
test('delayed hash notification leaves both quote badges until the local claim renders', async ({
  page,
}) => {
  await page.addInitScript(() =>
    window.addEventListener('hashchange', (e) => e.stopImmediatePropagation(), {
      once: true,
    }),
  );
  await page.goto('./');
  await page.getByRole('button', { name: '11 units' }).click();
  await page.getByRole('link', { name: 'Inspect local 11-unit claim' }).click();
  await expect(page).toHaveURL(/already-green-1$/);
  await expect(page.getByText('Contradicted')).toHaveCount(2);
  const destination = localDetail(page, 'already-green', 'Contradicted');
  await expect(
    page.getByRole('heading', { name: 'Quote calculator' }),
  ).toBeVisible();
  await page.evaluate(() =>
    window.dispatchEvent(new HashChangeEvent('hashchange')),
  );
  await destination;
  await expect(page.getByRole('main')).toBeFocused();
});
test('rapid changes during delayed ledger loading settle on the requested claim', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  const gate = Promise.withResolvers<undefined>();
  await page.route('**/ledger/index.json', async (route) => {
    await gate.promise;
    await route.continue();
  });
  await page.goto('./#/receipts/boundary/boundary-1');
  await expect(page.getByRole('status')).toHaveText('Loading receipts\u2026');
  await page.evaluate(() => {
    location.hash = '/receipts/hosted-boundary/claim-1';
    location.hash = '/receipts/already-green/already-green-1';
  });
  gate.resolve(undefined);
  await localDetail(page, 'already-green', 'Contradicted');
  await page.goBack();
  const main = page.getByRole('main').filter({
    has: page.getByRole('link', { name: 'hosted-boundary', exact: true }),
  });
  await expect(main.getByText('Hosted workflow')).toBeVisible();
  await expect(
    main.getByText('boundary/boundary', { exact: true }),
  ).toBeVisible();
  await expect(main.getByText('Proven')).toBeVisible();
  await page.goForward();
  await localDetail(page, 'already-green', 'Contradicted');
});
