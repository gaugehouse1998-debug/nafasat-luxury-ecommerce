import { test, expect } from '@playwright/test';

const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'mobile', width: 390, height: 844 },
];

for (const vp of VIEWPORTS) {
  test.describe(`Nafasat E2E Storefront (${vp.name} ${vp.width}x${vp.height})`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } });

    test('renders full storefront without blanking, serves JS/CSS with 200 MIME types, survives reload, and exercises interactive flows safely', async ({
      page,
    }) => {
      const pageErrors: string[] = [];
      const failedSameOriginAssets: string[] = [];
      const assetMimeChecks: Array<{ url: string; status: number; contentType: string }> = [];

      page.on('pageerror', (err) => pageErrors.push(err.message));
      page.on('requestfailed', (req) => {
        const url = req.url();
        if (url.startsWith('http://127.0.0.1') || url.startsWith('https://gaugehouse1998-debug.github.io')) {
          failedSameOriginAssets.push(`${url} (${req.failure()?.errorText || 'failed'})`);
        }
      });
      page.on('response', (res) => {
        const url = res.url();
        const isLocalOrSite =
          url.startsWith('http://127.0.0.1') ||
          url.startsWith('https://gaugehouse1998-debug.github.io') ||
          url.includes('.web.app');
        if (!isLocalOrSite) return;

        const status = res.status();
        const contentType = res.headers()['content-type'] || '';
        if (url.endsWith('.js') || url.endsWith('.css')) {
          assetMimeChecks.push({ url, status, contentType });
          if (status !== 200) {
            failedSameOriginAssets.push(`${url} -> HTTP ${status}`);
          }
        } else if (status >= 400 && !url.includes('favicon')) {
          failedSameOriginAssets.push(`${url} -> HTTP ${status}`);
        }
      });

      await page.goto('./', { waitUntil: 'domcontentloaded' });

      // Core storefront shell must mount visibly (not blank)
      await expect(page.getByRole('heading', { name: 'NAFASAT', level: 1 })).toBeVisible();
      await expect(page.locator('#catalog-section')).toBeVisible();
      await expect(page.getByText('Shop by Category')).toBeVisible();
      await expect(page.getByRole('contentinfo')).toBeVisible();
      await expect(page.getByLabel('Chat on WhatsApp')).toBeVisible();

      // Verify JS and CSS bundles actually loaded with 200 + proper MIME types
      expect(assetMimeChecks.length).toBeGreaterThanOrEqual(2);
      for (const asset of assetMimeChecks) {
        expect(asset.status).toBe(200);
        if (asset.url.endsWith('.js')) {
          expect(asset.contentType).toMatch(/javascript/i);
        } else if (asset.url.endsWith('.css')) {
          expect(asset.contentType).toMatch(/text\/css/i);
        }
      }
      expect(failedSameOriginAssets).toEqual([]);

      // Zero horizontal overflow
      const hasOverflow = await page.evaluate(() => {
        return document.documentElement.scrollWidth > window.innerWidth;
      });
      expect(hasOverflow).toBe(false);

      // Refreshing the home page works cleanly
      await page.reload({ waitUntil: 'domcontentloaded' });
      await expect(page.getByRole('heading', { name: 'NAFASAT', level: 1 })).toBeVisible();

      // Category filtering interaction
      await page.getByText('Shop Collection').first().click();
      await expect(page.locator('#catalog-section')).toBeVisible();
      await page.getByRole('button', { name: 'Refine' }).click();
      await expect(page.getByRole('button', { name: 'Reset All Filters' })).toBeVisible();
      await page.getByRole('button', { name: 'Reset All Filters' }).click();

      // Search modal opens and closes with Escape
      await page.getByRole('button', { name: 'Search' }).click();
      await expect(page.getByRole('dialog', { name: 'Search Products' })).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog', { name: 'Search Products' })).toBeHidden();

      // Cart drawer opens and closes
      await page.getByRole('button', { name: 'Cart' }).click();
      await expect(page.getByRole('dialog', { name: 'Shopping Bag' })).toBeVisible();
      await page.getByRole('button', { name: 'Close Shopping Bag' }).click();
      await expect(page.getByRole('dialog', { name: 'Shopping Bag' })).toBeHidden();

      // Account portal opens and closes without submitting credentials
      await page.getByRole('button', { name: 'Account' }).click();
      await expect(page.getByRole('dialog', { name: 'Patron Account Portal' })).toBeVisible();
      await page.getByRole('button', { name: 'Close Account Modal' }).click();
      await expect(page.getByRole('dialog', { name: 'Patron Account Portal' })).toBeHidden();

      // Newsletter client-side validation check (invalid input blocked before network call)
      const newsletterInput = page.getByLabel('Newsletter email address');
      await expect(newsletterInput).toBeVisible();
      await newsletterInput.fill('invalid-email-format');
      await page.getByRole('button', { name: 'Subscribe' }).click();
      await expect(page.getByText('Thank you for joining the Nafasat Inner Circle list.')).toHaveCount(0);

      // Admin portal renders Email/Password gate only (no PIN/Google bypass, no password resets)
      if (vp.width < 1024) {
        await page.getByRole('button', { name: 'Toggle Navigation Menu' }).click();
        await page.getByRole('button', { name: 'Admin Dashboard' }).click();
      } else {
        await page.getByRole('button', { name: 'Admin Portal' }).click();
      }

      const adminDialog = page.getByRole('dialog', { name: 'Nafasat Administrator Portal' });
      await expect(adminDialog).toBeVisible();
      await expect(adminDialog.getByText('Administrator Authentication')).toBeVisible();
      await expect(adminDialog.getByPlaceholder('admin@nafasat.pk')).toBeVisible();
      await expect(adminDialog.getByText(/PIN/i)).toHaveCount(0);
      await adminDialog.getByRole('button', { name: 'Close Admin' }).click();

      expect(pageErrors).toEqual([]);
    });
  });
}
