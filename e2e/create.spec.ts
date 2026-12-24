import { expect, test } from '@playwright/test';
import 'dotenv/config';

import { prototypeData1, user1 } from '../config/mockTestData';
import {
    disconnectPlaywrightDb,
    resetDatabase,
    storeUser1,
} from '../config/playwright/playwright-db';
import { signIn } from './utils';

test.beforeEach(async ({ page }) => {
    await resetDatabase();
    await storeUser1();
    await signIn(page);
    await page.goto('http://localhost:3001/create');
});

test('create page displays correctly', async ({ page }) => {
    await expect(
        page.getByRole('heading', { name: 'Create a prototype' })
    ).toBeVisible();
    await expect(page.getByLabel('Choose a workspace')).toHaveValue(
        user1.personalWorkspaceId
    );
    await page
        .getByRole('textbox', { name: 'Describe the form or service' })
        .click();
    await page
        .getByRole('textbox', { name: 'Describe the form or service' })
        .fill(
            'Create a driving licence application form. Ask for name, email, date of birth, preferred contact methods, automatic or manual, and to explain any health problems. Must be a UK resident and over 17 years old.'
        );
    await expect(page.getByRole('radio', { name: 'GOV.UK' })).toBeChecked();
});

test('can create a prototype and is redirected to the prototype page', async ({
    page,
}) => {
    await page
        .getByRole('textbox', { name: 'Describe the form or service' })
        .click();
    await page
        .getByRole('textbox', { name: 'Describe the form or service' })
        .fill('prompt text');
    await page.getByRole('button', { name: 'Create prototype' }).click();

    await page.waitForURL('http://localhost:3001/prototype/*');

    expect(await page.title()).toContain(prototypeData1.json.title);
});

test('error shown when user enters no description', async ({ page }) => {
    await page.getByRole('button', { name: 'Create prototype' }).click();

    await expect(
        page.getByText('Error: Enter a description for the form you want')
    ).toBeVisible();
    expect(page.url()).toBe('http://localhost:3001/create');
});

test('can create a prototype with the HMRC design system', async ({ page }) => {
    await page
        .getByRole('textbox', { name: 'Describe the form or service' })
        .fill('prompt text');
    await page.getByRole('radio', { name: 'HMRC' }).check();
    await page.getByRole('button', { name: 'Create prototype' }).click();

    await page.waitForURL('http://localhost:3001/prototype/*');

    await expect(page.getByLabel('Choose a design system')).toHaveValue('HMRC');
});

test('error shown when the prototype cannot be created', async ({ page }) => {
    await page.route('http://localhost:3001/create', async (route) => {
        await route.fulfill({
            json: { message: 'The prototype could not be created.' },
            status: 500,
        });
    });
    await page
        .getByRole('textbox', { name: 'Describe the form or service' })
        .fill('prompt text');
    await page.getByRole('button', { name: 'Create prototype' }).click();

    await expect(
        page.getByRole('heading', { name: 'There was a problem' })
    ).toBeVisible();
    await expect(
        page.getByText('The prototype could not be created.')
    ).toBeVisible();
    await expect(
        page.getByRole('button', { name: 'Create prototype' })
    ).toBeEnabled();
});

test.afterAll(async () => {
    await disconnectPlaywrightDb();
});
