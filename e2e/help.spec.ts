import { expect, test } from '@playwright/test';

import {
    disconnectPlaywrightDb,
    resetDatabase,
    storeUser1,
} from '../config/playwright/playwright-db';
import helpFiles from '../docs/help/help-files.json';
import { signIn } from './utils';

const pages = helpFiles.help_files;

test.beforeEach(async ({ page }) => {
    await resetDatabase();
    await storeUser1();
    await signIn(page);
});

test.afterAll(async () => {
    await disconnectPlaywrightDb();
});

test('help link redirects to the first help page', async ({ page }) => {
    await page.goto('http://localhost:3001/help');

    await page.waitForURL(`http://localhost:3001/help/${pages[0].filename}`);
    await expect(
        page.getByRole('heading', { name: 'User guide' })
    ).toBeVisible();
});

for (const { filename, title } of pages) {
    test(`${title} help page displays correctly`, async ({ page }) => {
        await page.goto(`http://localhost:3001/help/${filename}`);

        await expect(
            page.getByRole('heading', { level: 1, name: title })
        ).toBeVisible();
        expect(await page.title()).toContain(title);

        // The contents list links to every other page
        const contents = page.getByRole('navigation', {
            name: 'Pages in this guide',
        });
        await expect(contents.getByRole('link')).toHaveCount(pages.length - 1);
        await expect(contents.getByRole('link', { name: title })).toHaveCount(
            0
        );
    });
}

test('next page links go through every help page in order', async ({
    page,
}) => {
    await page.goto(`http://localhost:3001/help/${pages[0].filename}`);

    for (const { filename, title } of pages.slice(1)) {
        await page.getByRole('link', { name: `Next page : ${title}` }).click();
        await page.waitForURL(`http://localhost:3001/help/${filename}`);
        await expect(
            page.getByRole('heading', { level: 1, name: title })
        ).toBeVisible();
    }
    await expect(page.getByRole('link', { name: /^Next page/ })).toHaveCount(0);
});

test('page not found shown for a help page that does not exist', async ({
    page,
}) => {
    await page.goto('http://localhost:3001/help/does-not-exist');

    await expect(
        page.getByRole('heading', { name: 'Page not found' })
    ).toBeVisible();
});
