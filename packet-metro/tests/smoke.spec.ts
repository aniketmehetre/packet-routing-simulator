// Prompt 12: Playwright smoke tests for Packet Metro
// Run with: npx playwright test (requires @playwright/test installed)
import { test, expect } from '@playwright/test';

test.describe('Packet Metro Smoke Tests', () => {
  test('routes Gateway -> Endpoint_B and delivers packet', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#tr')).toContainText('Delivered', { timeout: 10000 });
  });

  test('cutting a link triggers reroute', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#tr')).toContainText('Delivered', { timeout: 10000 });
    // Toggle link 3 (Core_East-Agg_South, cost 1) via accessible keyboard control
    await page.getByRole('button', { name: /Core_East–Agg_South.*Cut/i }).click({ force: true });
    await expect(page.locator('#tr')).toContainText('cost 9', { timeout: 10000 });
  });

  test('algorithm race matches optimality between Dijkstra and Distance Vector', async ({ page }) => {
    await page.goto('/');
    await page.locator('#rb').click();
    await expect(page.locator('#vd')).toContainText('Optimality verified ✓', { timeout: 5000 });
  });
});
