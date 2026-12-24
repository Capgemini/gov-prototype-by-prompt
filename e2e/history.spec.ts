import { expect, Page, test } from '@playwright/test';

import {
    prototypeData1,
    prototypeData2,
    prototypeData3,
} from '../config/mockTestData';
import {
    disconnectPlaywrightDb,
    resetDatabase,
    storeAllTestData,
    storeUser1,
} from '../config/playwright/playwright-db';
import { signIn } from './utils';

/**
 * Check that the table lists exactly these prototypes.
 * @param {Page} page The Playwright page.
 * @param {string[]} titles The titles of the prototypes that should be listed.
 */
async function expectPrototypes(page: Page, titles: string[]): Promise<void> {
    await expect(page.getByRole('rowheader')).toHaveCount(titles.length);
    for (const title of titles) {
        await expect(page.getByRole('link', { name: title })).toBeVisible();
    }
}

test.beforeEach(async ({ page }) => {
    await resetDatabase();
    await storeAllTestData();
    await signIn(page);
    await page.goto('http://localhost:3001/history');
});

test.afterAll(async () => {
    await disconnectPlaywrightDb();
});

test('lists only the prototypes the user can access', async ({ page }) => {
    await expect(
        page.getByRole('heading', { name: 'Your prototypes' })
    ).toBeVisible();
    await expect(page.getByText('Showing all 3 prototypes.')).toBeVisible();
    await expectPrototypes(page, [
        prototypeData1.json.title,
        prototypeData2.json.title,
        prototypeData3.json.title,
    ]);
});

test('can filter by creator', async ({ page }) => {
    await page
        .getByLabel('Filter by creator')
        .selectOption('Created by others');

    await page.waitForURL(/createdBy=others/);
    await expect(page.getByLabel('Filter by creator')).toHaveValue('others');
    await expectPrototypes(page, [prototypeData3.json.title]);
});

test('can filter by workspace', async ({ page }) => {
    await page
        .getByLabel('Filter by workspace')
        .selectOption('Workspace Three');

    await page.waitForURL(`**workspaceId=${prototypeData2.workspaceId}**`);
    await expectPrototypes(page, [
        prototypeData2.json.title,
        prototypeData3.json.title,
    ]);
});

test('can exclude updates to existing prototypes', async ({ page }) => {
    await page
        .getByLabel('Filter by type')
        .selectOption('Exclude updates to existing prototypes');

    await page.waitForURL(/onlyCreated=true/);
    await expectPrototypes(page, [
        prototypeData1.json.title,
        prototypeData3.json.title,
    ]);
});

test('reset filters button shows every prototype again', async ({ page }) => {
    await page
        .getByLabel('Filter by creator')
        .selectOption('Created by others');
    await page.waitForURL(/createdBy=others/);

    await page.getByRole('button', { name: 'Reset filters' }).click();

    await expect(page.getByLabel('Filter by creator')).toHaveValue('anyone');
    await expect(page.getByText('Showing all 3 prototypes.')).toBeVisible();
});

test('can open a prototype from the list', async ({ page }) => {
    await page.getByRole('link', { name: prototypeData1.json.title }).click();

    await page.waitForURL(
        `http://localhost:3001/prototype/${prototypeData1.id}`
    );
    await expect(
        page.getByRole('heading', {
            name: `Your prototype: ${prototypeData1.json.title}`,
        })
    ).toBeVisible();
});

test('message shown when there are no prototypes', async ({ page }) => {
    await resetDatabase();
    await storeUser1();
    await page.reload();

    await expect(page.getByText('There are no prototypes.')).toBeVisible();
    await expect(page.getByRole('table')).not.toBeVisible();
});
