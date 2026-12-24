import { expect, test } from '@playwright/test';

import { user1 } from '../config/mockTestData';
import {
    disconnectPlaywrightDb,
    resetDatabase,
    storeUser1,
} from '../config/playwright/playwright-db';
import { signIn } from './utils';

const newPassword = 'a-new-Password-123';

test.beforeEach(async ({ page }) => {
    await resetDatabase();
    await storeUser1();
    await signIn(page);
    await page.goto('http://localhost:3001/user/manage-account');
});

test.afterAll(async () => {
    await disconnectPlaywrightDb();
});

test('manage account page displays correctly', async ({ page }) => {
    await expect(
        page.getByRole('heading', { name: 'Manage your account' })
    ).toBeVisible();
    await expect(page.getByText(user1.name, { exact: true })).toBeVisible();
    await expect(page.getByText(user1.email, { exact: true })).toBeVisible();
    await expect(
        page
            .getByRole('group', { name: 'User is an admin?' })
            .getByRole('radio', {
                name: 'No',
            })
    ).toBeChecked();
    await expect(
        page
            .getByRole('group', { name: 'User is an admin?' })
            .getByRole('radio', {
                name: 'Yes',
            })
    ).toBeDisabled();
    await expect(
        page.getByText('Account updated successfully')
    ).not.toBeVisible();
});

test('can update the name', async ({ page }) => {
    await page.getByRole('textbox', { name: 'Name' }).fill('Updated Name');
    await page.getByRole('button', { exact: true, name: 'Save' }).click();

    await expect(page.getByText('Account updated successfully')).toBeVisible();
    const displayedName = page
        .getByRole('paragraph')
        .filter({ hasText: 'Updated Name' });
    await expect(displayedName).toBeVisible();
    await page.reload();
    await expect(displayedName).toBeVisible();
});

test('error shown when the new passwords do not match', async ({ page }) => {
    await page
        .getByRole('textbox', { exact: true, name: 'New password' })
        .fill(newPassword);
    await page
        .getByRole('textbox', { name: 'Confirm new password' })
        .fill('another-Password-456');
    await page.getByRole('button', { name: 'Save password' }).click();

    await expect(
        page.getByRole('heading', { name: 'There was a problem' })
    ).toBeVisible();
    await expect(page.getByText('Error: The passwords must match')).toHaveCount(
        2
    );
    await expect(
        page.getByText('Account updated successfully')
    ).not.toBeVisible();
});

test('can change the password and sign in with it', async ({ page }) => {
    await page
        .getByRole('textbox', { exact: true, name: 'New password' })
        .fill(newPassword);
    await page
        .getByRole('textbox', { name: 'Confirm new password' })
        .fill(newPassword);
    await page.getByRole('button', { name: 'Save password' }).click();
    await expect(page.getByText('Account updated successfully')).toBeVisible();

    // Sign in again with the new password
    await page.context().clearCookies();
    await page.goto('http://localhost:3001/user/sign-in');
    await page
        .getByRole('textbox', { name: 'Email address' })
        .fill(user1.email);
    await page.getByRole('textbox', { name: 'Password' }).fill(newPassword);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.waitForURL('http://localhost:3001');
});
