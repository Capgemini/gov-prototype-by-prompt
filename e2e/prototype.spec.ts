import { expect, test } from '@playwright/test';

import { prototypeData1, prototypeData2 } from '../config/mockTestData';
import {
    disconnectPlaywrightDb,
    resetDatabase,
    storeAllTestData,
} from '../config/playwright/playwright-db';
import { signIn } from './utils';

const prototypeUrl = `http://localhost:3001/prototype/${prototypeData1.id}`;

test.beforeEach(async ({ page }) => {
    await resetDatabase();
    await storeAllTestData();
    await signIn(page);
    await page.goto(prototypeUrl);
});

test.afterAll(async () => {
    await disconnectPlaywrightDb();
});

test('prototype page displays correctly', async ({ page }) => {
    await expect(
        page.getByRole('heading', {
            name: `Your prototype: ${prototypeData1.json.title}`,
        })
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Download' })).toBeVisible();
    await expect(
        page.getByRole('link', { name: 'Open in a new tab' })
    ).toHaveAttribute('href', `/prototype/${prototypeData1.id}/start`);
    await expect(page.getByRole('tab', { name: 'Overview' })).toHaveAttribute(
        'aria-selected',
        'true'
    );
    await expect(
        page.getByRole('textbox', { name: 'Update the prototype' })
    ).toBeVisible();
    await expect(
        page
            .frameLocator('iframe')
            .getByRole('heading', { name: prototypeData1.json.title })
    ).toBeVisible();
});

test('structure tab lists the questions', async ({ page }) => {
    await page.getByRole('tab', { name: 'Structure' }).click();

    const structurePanel = page.getByRole('tabpanel', { name: 'Structure' });
    for (const { question_text } of prototypeData1.json.questions) {
        await expect(
            structurePanel
                .getByRole('listitem')
                .filter({ hasText: question_text })
        ).toBeVisible();
    }
});

test('history tab links to the previous version', async ({ page }) => {
    await page.goto(`http://localhost:3001/prototype/${prototypeData2.id}`);
    await page.getByRole('tab', { name: 'History' }).click();

    const historyPanel = page.getByRole('tabpanel', { name: 'History' });
    await expect(historyPanel.getByText('(this version)')).toBeVisible();
    await expect(
        historyPanel.getByRole('link', { name: prototypeData1.changesMade })
    ).toHaveAttribute('href', `/prototype/${prototypeData1.id}`);
});

test('demo is hidden and shown again with the demo button', async ({
    page,
}) => {
    await page.getByRole('button', { name: 'Hide demo' }).click();

    await expect(page.locator('iframe')).toBeHidden();
    await page.getByRole('button', { name: 'Show demo' }).click();
    await expect(page.locator('iframe')).toBeVisible();
});

test('can download the prototype as a ZIP file', async ({ page }) => {
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download' }).click();
    const download = await downloadPromise;

    expect(download.suggestedFilename()).toBe('test-prototype-1.zip');
});

test('error shown when user updates the prototype without a prompt', async ({
    page,
}) => {
    await page.getByRole('button', { name: 'Update prototype' }).click();

    await expect(
        page.getByText('Error: Enter a prompt to update the prototype')
    ).toBeVisible();
    expect(page.url()).toBe(prototypeUrl);
});

test('can update the prototype and is redirected to the new version', async ({
    page,
}) => {
    await page
        .getByRole('textbox', { name: 'Update the prototype' })
        .fill('Add a question');
    await page.getByRole('button', { name: 'Update prototype' }).click();

    await page.waitForURL(
        (url) =>
            url.pathname.startsWith('/prototype/') &&
            !url.pathname.endsWith(prototypeData1.id)
    );
    await page.getByRole('tab', { name: 'History' }).click();
    await expect(
        page
            .getByRole('tabpanel', { name: 'History' })
            .getByRole('link', { name: prototypeData1.changesMade })
    ).toHaveAttribute('href', `/prototype/${prototypeData1.id}`);
});
