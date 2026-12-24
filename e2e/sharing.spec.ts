import { expect, test } from '@playwright/test';

import {
    prototypeData1,
    prototypeData3,
    prototypeData4,
    user2,
} from '../config/mockTestData';
import {
    disconnectPlaywrightDb,
    resetDatabase,
    storeAllTestData,
} from '../config/playwright/playwright-db';
import { signIn } from './utils';

const prototypeUrl = `http://localhost:3001/prototype/${prototypeData1.id}`;

test.beforeEach(async () => {
    await resetDatabase();
    await storeAllTestData();
});

test.afterAll(async () => {
    await disconnectPlaywrightDb();
});

test.describe('sharing tab', () => {
    test.beforeEach(async ({ page }) => {
        await signIn(page);
        await page.goto(prototypeUrl);
        await page.getByRole('tab', { name: 'Sharing' }).click();
    });

    test('can share the prototype publicly', async ({ page }) => {
        await expect(
            page.getByRole('button', { name: 'Copy public link' })
        ).toBeDisabled();
        await page
            .getByRole('radio', { exact: true, name: 'Share publicly' })
            .check();
        await page.getByRole('button', { name: 'Save public sharing' }).click();

        await expect(
            page.getByText('Sharing settings saved').filter({ visible: true })
        ).toBeVisible();
        await expect(
            page.getByRole('button', { name: 'Copy public link' })
        ).toBeEnabled();

        // Visit the prototype after signing out
        await page.context().clearCookies();
        await page.goto(`${prototypeUrl}/start`);
        await expect(
            page.getByRole('heading', { name: prototypeData1.json.title })
        ).toBeVisible();
    });

    test('can share the prototype publicly with a password', async ({
        page,
    }) => {
        await page
            .getByRole('radio', { name: 'Share publicly with password' })
            .check();
        await page
            .getByRole('textbox', { exact: true, name: 'Password' })
            .fill('a-sharing-password');
        await page.getByRole('button', { name: 'Save public sharing' }).click();
        await expect(
            page.getByText('Sharing settings saved').filter({ visible: true })
        ).toBeVisible();

        // Visit the prototype after signing out
        await page.context().clearCookies();
        await page.goto(`${prototypeUrl}/start`);
        await expect(
            page.getByRole('heading', {
                name: 'This prototype is protected by a password',
            })
        ).toBeVisible();
        await page
            .getByRole('textbox', { name: 'Confirm password' })
            .fill('a-sharing-password');
        await page.getByRole('button', { name: 'Access prototype' }).click();
        await expect(
            page.getByRole('heading', { name: prototypeData1.json.title })
        ).toBeVisible();
    });

    test('can share the prototype with another user', async ({ page }) => {
        await page
            .getByRole('combobox', {
                name: 'Share the prototype with other users',
            })
            .fill(user2.email);
        await page.keyboard.press('Enter');

        await expect(
            page.getByRole('cell', { name: `${user2.name} (${user2.email})` })
        ).toBeVisible();
        await expect(
            page.getByText('Sharing settings saved').filter({ visible: true })
        ).toBeVisible();

        // Open the prototype as the other user
        await page.context().clearCookies();
        await signIn(page, user2);
        await page.goto(prototypeUrl);
        await expect(
            page.getByRole('heading', {
                name: `Your prototype: ${prototypeData1.json.title}`,
            })
        ).toBeVisible();
    });

    test('error shown when sharing with a user who does not exist', async ({
        page,
    }) => {
        await page
            .getByRole('combobox', {
                name: 'Share the prototype with other users',
            })
            .fill('nobody@example.com');
        await page.keyboard.press('Enter');

        await expect(
            page.getByText("User nobody@example.com doesn't exist.")
        ).toBeVisible();
    });
});

test.describe('access to live prototypes', () => {
    test('visitor cannot open a prototype that is not public', async ({
        page,
    }) => {
        await page.goto(`${prototypeUrl}/start`);

        await expect(
            page.getByRole('heading', { name: 'You are not signed in' })
        ).toBeVisible();
    });

    test('user cannot open a prototype that is not shared with them', async ({
        page,
    }) => {
        await signIn(page, user2);
        await page.goto(prototypeUrl);

        await expect(
            page.getByRole('heading', { name: 'Prototype not found' })
        ).toBeVisible();
    });

    test('visitor can open a public prototype', async ({ page }) => {
        await page.goto(
            `http://localhost:3001/prototype/${prototypeData3.id}/start`
        );

        await expect(
            page.getByRole('heading', { name: prototypeData3.json.title })
        ).toBeVisible();
    });

    test('error shown when visitor enters the wrong password', async ({
        page,
    }) => {
        await page.goto(
            `http://localhost:3001/prototype/${prototypeData4.id}/start`
        );
        await page
            .getByRole('textbox', { name: 'Confirm password' })
            .fill('wrong-password');
        await page.getByRole('button', { name: 'Access prototype' }).click();

        await expect(
            page.getByText('Incorrect password for this prototype.')
        ).toBeVisible();
    });

    test('visitor can open a password protected prototype with the password', async ({
        page,
    }) => {
        await page.goto(
            `http://localhost:3001/prototype/${prototypeData4.id}/start`
        );
        await page
            .getByRole('textbox', { name: 'Confirm password' })
            .fill(prototypeData4.livePrototypePublicPassword);
        await page.getByRole('button', { name: 'Access prototype' }).click();

        await expect(
            page.getByRole('heading', { name: prototypeData4.json.title })
        ).toBeVisible();
    });
});
