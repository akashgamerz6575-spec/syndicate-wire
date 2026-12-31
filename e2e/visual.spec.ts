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
    await page.waitForTimeout(900);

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

test('3D WebGL driving, drift, AI telemetry & draw-call budget', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));

  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./');
  await expect(page.getByTestId('workspace')).toBeVisible();
  await page.waitForTimeout(600);

  // Accelerate north with turbo and drift right
  await page.keyboard.down('KeyW');
  await page.keyboard.down('ShiftLeft');
  await page.waitForTimeout(700);
  await page.keyboard.down('Space');
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(500);
  await page.keyboard.up('KeyD');
  await page.keyboard.up('Space');
  await page.keyboard.up('ShiftLeft');
  await page.keyboard.up('KeyW');

  // Toggle [TAB] 3D AI Telemetry
  await page.keyboard.press('Tab');
  await expect(page.getByTestId('telemetry-panel')).toBeVisible();
  await page.waitForTimeout(500);

  const debug = await page.evaluate(() => window.__GAME_DEBUG__);
  expect(debug).toBeDefined();
  expect(debug?.telemetryEnabled).toBe(true);
  expect(debug?.drawCalls).toBeLessThan(120);
  expect(debug?.playerY).toBeLessThan(750);

  await page.screenshot({ path: 'screenshots/telemetry-active.png', fullPage: true });

  expect(errors).toEqual([]);
});
