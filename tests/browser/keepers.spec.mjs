import AxeBuilder from '@axe-core/playwright';
import { test as base, expect } from '@playwright/test';

const test = base.extend({
  page: async ({ page, baseURL }, use) => {
    const errors = [];
    const requests = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    page.on('request', (request) => {
      if (new URL(request.url()).origin !== new URL(baseURL).origin) requests.push(request.url());
    });
    await page.addInitScript(() => {
      window.__cspViolations = [];
      document.addEventListener('securitypolicyviolation', (event) =>
        window.__cspViolations.push(event.violatedDirective),
      );
    });
    await use(page);
    expect(errors).toEqual([]);
    expect(requests).toEqual([]);
    expect(await page.evaluate(() => window.__cspViolations)).toEqual([]);
  },
});

const litres = async (page) =>
  Number.parseFloat((await page.locator('#r-pot').textContent()) ?? 'NaN');

async function open(page) {
  await page.goto('./keepers.html');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Stop the water for the law');
  await page.getByLabel('×60').check();
}

test('pouring fills the pot to two choes and the open tube drains it', async ({ page }) => {
  await open(page);
  await expect(page.locator('#r-pot')).toHaveText('0.00 litres, 0.00 choes');
  await page.getByRole('button', { name: 'Pour the allowance' }).click();
  await expect(page.locator('#r-pot')).toHaveText('6.44 litres, 2.00 choes');
  await expect(page.locator('#r-dry')).toHaveText('6:00 once opened');
  await page.getByRole('button', { name: 'Open the tube' }).click();
  await expect.poll(() => litres(page)).toBeLessThan(6);
  await expect(page.locator('.pot-stream')).toHaveClass(/is-flowing/);
});

test('the thumb stops the tube from the keyboard, and the water then holds', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Pour the allowance' }).click();
  await expect(page.locator('#r-pot')).toHaveText('6.44 litres, 2.00 choes');
  const thumb = page.getByRole('slider', { name: 'Thumb on the tube' });
  await thumb.focus();
  await page.keyboard.press('Home');
  await expect(page.getByRole('button', { name: 'Stop the tube' })).toBeVisible();
  await expect.poll(() => litres(page)).toBeLessThan(6.3);
  await page.keyboard.press('End');
  await expect(page.getByRole('button', { name: 'Open the tube' })).toBeVisible();
  const held = await litres(page);
  await page.waitForTimeout(600);
  expect(await litres(page)).toBe(held);
});

test('water lost while the clerk reads is counted, and the warning asks for the tube to be stopped', async ({
  page,
}) => {
  await open(page);
  await page.getByRole('button', { name: 'Pour the allowance' }).click();
  await page.getByRole('button', { name: 'Open the tube' }).click();
  await page.getByRole('button', { name: 'The clerk reads a law' }).click();
  await expect(page.locator('#clerk-warning')).toContainText('Stop the tube');
  await expect
    .poll(async () => Number.parseFloat((await page.locator('#r-lost').textContent()) ?? '0'))
    .toBeGreaterThan(0);
});

test('on a measured day the official may not stop the water', async ({ page }) => {
  await open(page);
  await page.getByLabel('A public suit on a measured day').check();
  await expect(page.getByLabel('Second', { exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Pour the allowance' }).click();
  await page.getByRole('button', { name: 'Open the tube' }).click();
  await page.getByRole('button', { name: 'Stop the tube' }).click();
  await expect(page.locator('#status')).toContainText('does not stop the tube');
  await expect(page.getByRole('button', { name: 'Stop the tube' })).toBeVisible();
});

test('the water sounds load only after the visitor pours, and not at all with sound off', async ({
  page,
}) => {
  const sounds = [];
  page.on('request', (request) => {
    if (request.url().includes('/sounds/')) sounds.push(new URL(request.url()).pathname);
  });
  await open(page);
  expect(sounds).toEqual([]);
  await page.getByRole('button', { name: 'Pour the allowance' }).click();
  await page.getByRole('button', { name: 'Open the tube' }).click();
  await expect.poll(() => sounds.length).toBe(2);
  expect(sounds.sort()).toEqual([
    '/horologium/sounds/water-pour.mp3',
    '/horologium/sounds/water-running.mp3',
  ]);

  const quiet = [];
  const other = await page.context().newPage();
  other.on('request', (request) => {
    if (request.url().includes('/sounds/')) quiet.push(request.url());
  });
  await other.addInitScript(() =>
    localStorage.setItem('officina:horologium:settings:v1', JSON.stringify({ sound: false })),
  );
  await other.goto('./keepers.html');
  await other.getByRole('button', { name: 'Pour the allowance' }).click();
  await other.getByRole('button', { name: 'Open the tube' }).click();
  await other.waitForTimeout(800);
  expect(quiet).toEqual([]);
  await other.close();
});

test('a Greek word opens its note', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'κλεψύδραι' }).click();
  await expect(page.locator('#note-panel')).toContainText('water clock');
});

for (const [width, scheme] of [
  [1440, 'light'],
  [1440, 'dark'],
  [390, 'light'],
  [390, 'dark'],
]) {
  test(`fits ${width}px in ${scheme} and passes the accessibility scan`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await open(page);
    await expect(page.locator('html')).toHaveAttribute('data-theme', scheme);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
    const result = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
      .analyze();
    expect(result.violations).toEqual([]);
  });
}
