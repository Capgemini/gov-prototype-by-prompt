import { expect, Page, test } from '@playwright/test';

import { user1 } from '../config/mockTestData';
import {
    disconnectPlaywrightDb,
    resetDatabase,
    storeUser1,
} from '../config/playwright/playwright-db';

const newUser = {
    email: 'new-user@example.com',
    name: 'New User',
    password: 'a-new-Password-123',
};

/**
 * Fill in the registration form and submit it.
 * @param {Page} page The Playwright page.
 * @param {object} details The details to enter.
 * @param {string} details.email The email address.
 * @param {string} details.name The name.
 * @param {string} details.password1 The password.
 * @param {string} details.password2 The password confirmation.
 */
async function register(
    page: Page,
    details: {
        email: string;
        name: string;
        password1: string;
        password2: string;
    }
): Promise<void> {
    await page.getByRole('textbox', { name: 'Name' }).fill(details.name);
    await page
        .getByRole('textbox', { name: 'Email address' })
        .fill(details.email);
    await page
        .getByRole('textbox', { name: 'Create a password' })
        .fill(details.password1);
    await page
        .getByRole('textbox', { name: 'Confirm password' })
        .fill(details.password2);
    await page.getByRole('button', { name: 'Create account' }).click();
}

test.beforeEach(async ({ page }) => {
    await resetDatabase();
    await storeUser1();

    await page.goto('http://localhost:3001/user/register');
});

test.afterAll(async () => {
    await disconnectPlaywrightDb();
});

test('register page displays correctly', async ({ page }) => {
    await expect(
        page.getByRole('heading', { name: 'Create an account' })
    ).toBeVisible();
    await expect(page.getByRole('link', { name: 'sign in' })).toHaveAttribute(
        'href',
        '/user/sign-in'
    );
    await expect(
        page.getByRole('heading', { name: 'There was a problem' })
    ).not.toBeVisible();
    await expect(
        page.getByText('Account created successfully')
    ).not.toBeVisible();
});

test('errors shown when user enters nothing', async ({ page }) => {
    await page.getByRole('button', { name: 'Create account' }).click();

    await expect(
        page.getByRole('heading', { name: 'There was a problem' })
    ).toBeVisible();
    await expect(page.getByText('Error: Enter your name')).toBeVisible();
    await expect(
        page.getByText('Error: Enter your email address')
    ).toBeVisible();
    await expect(page.getByText('Error: Create a password')).toBeVisible();
    await expect(page.getByText('Error: Confirm your password')).toBeVisible();
});

test('error shown when user enters an email address with another domain', async ({
    page,
}) => {
    await register(page, {
        ...newUser,
        email: 'new-user@another-domain.com',
        password1: newUser.password,
        password2: newUser.password,
    });

    await expect(
        page.getByText('Error: Enter a valid email address')
    ).toBeVisible();
});

test('error shown when user enters an email address that is already used', async ({
    page,
}) => {
    await register(page, {
        ...newUser,
        email: user1.email,
        password1: newUser.password,
        password2: newUser.password,
    });

    await expect(
        page.getByText('Error: An account with that email address already')
    ).toBeVisible();
});

test('error shown when user enters passwords that do not match', async ({
    page,
}) => {
    await register(page, {
        ...newUser,
        password1: newUser.password,
        password2: 'another-Password-456',
    });

    await expect(page.getByText('Error: The passwords must match')).toHaveCount(
        2
    );
});

test('error shown when user enters a password that is too short', async ({
    page,
}) => {
    await register(page, {
        ...newUser,
        password1: 'Short-1',
        password2: 'Short-1',
    });

    await expect(
        page.getByText('Error: The password must be at least 12 characters')
    ).toHaveCount(2);
});

test('error shown when user enters a password without a number or symbol', async ({
    page,
}) => {
    await register(page, {
        ...newUser,
        password1: 'only-letters-password',
        password2: 'only-letters-password',
    });

    await expect(
        page.getByText(
            'Error: The password must contain at least one letter, one number'
        )
    ).toHaveCount(2);
});

test('account created as an admin when there are no other admins', async ({
    page,
}) => {
    await register(page, {
        ...newUser,
        password1: newUser.password,
        password2: newUser.password,
    });

    await expect(page.getByText('Account created successfully')).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Name' })).toHaveValue('');

    await page.goto('http://localhost:3001/user/sign-in');
    await page
        .getByRole('textbox', { name: 'Email address' })
        .fill(newUser.email);
    await page
        .getByRole('textbox', { name: 'Password' })
        .fill(newUser.password);
    await page.getByRole('button', { name: 'Sign in' }).click();

    await page.waitForURL('http://localhost:3001');
    await expect(
        page.getByRole('link', { name: 'Manage users' })
    ).toBeVisible();
});
