import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const sizes = {
  desktop: { width: 1440, height: 900 },
  mobile: { width: 390, height: 844 },
};

for (const [name, viewport] of Object.entries(sizes)) {
  test(`visual & axe ${name}`, async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    page.on('pageerror', (e) => errors.push(e.message));

    await page.setViewportSize(viewport);
    await page.goto('./');
    await expect(page.getByTestId('workspace')).toBeVisible();
    await page.evaluate(() => document.fonts.ready.then(() => true));
    await page.waitForTimeout(400);

    await page.screenshot({ path: `screenshots/${name}.png`, fullPage: true });

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);

    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(
      violations.filter((v) => v.impact === 'serious' || v.impact === 'critical'),
    ).toEqual([]);
    expect(errors).toEqual([]);
  });
}

test('core gameplay loop & AI telemetry toggle', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./');
  await expect(page.getByTestId('workspace')).toBeVisible();

  // Drive & drift north toward Pier 9
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(600);
  await page.keyboard.down('Space');
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(400);
  await page.keyboard.up('KeyD');
  await page.keyboard.up('Space');
  await page.keyboard.up('KeyW');

  // Toggle [TAB] AI Telemetry Inspector
  await page.keyboard.press('Tab');
  await expect(page.getByTestId('telemetry-panel')).toBeVisible();
  await page.waitForTimeout(300);

  await page.screenshot({ path: 'screenshots/telemetry-active.png', fullPage: true });

  expect(errors).toEqual([]);
});
