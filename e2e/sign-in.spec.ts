import { expect, test } from '@playwright/test';

import { user1 } from '../config/mockTestData';
import {
    disconnectPlaywrightDb,
    resetDatabase,
    storeUser1,
} from '../config/playwright/playwright-db';
import { signIn } from './utils';

const nonExistentUserEmail = 'noneuser@testdomain.com';

test.beforeEach(async ({ page }) => {
    await resetDatabase();
    await storeUser1();

    await page.goto('http://localhost:3001/user/sign-in');
});

test.afterAll(async () => {
    await disconnectPlaywrightDb();
});

test('sign-in page displays correctly', async ({ page }) => {
    await expect(page.getByRole('heading')).toContainText(
        'Sign in to your account'
    );
    await expect(
        page.getByRole('textbox', { name: 'Email address' })
    ).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Password' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
    await expect(
        page.getByRole('heading', { name: 'There was a problem' })
    ).not.toBeVisible();
    await expect(
        page.getByText('Resolve the errors and try')
    ).not.toBeVisible();
    await expect(page.locator('#emailErrorMessage')).not.toBeVisible();
    await expect(page.locator('#passwordErrorMessage')).not.toBeVisible();
    await expect(page.locator('#signinForm')).toMatchAriaSnapshot(`
    - text: Email address
    - textbox "Email address"
    - text: Password
    - textbox "Password"
    - button "Show password"
    - button "Sign in"
    `);
});

test('error shown when user enters no email and no password', async ({
    page,
}) => {
    await page.getByRole('button', { name: 'Sign in' }).click();

    await expect(
        page.getByRole('heading', { name: 'There was a problem' })
    ).toBeVisible();
    await expect(page.getByText('Resolve the errors and try')).toBeVisible();
    await expect(page.locator('#emailErrorMessage')).toBeVisible();
    await expect(page.locator('#passwordErrorMessage')).toBeVisible();
    await expect(page.getByText('Error: Enter your email')).toBeVisible();
    await expect(page.getByText('Error: Enter your password')).toBeVisible();
});

test('error shown when user enters no email and a password', async ({
    page,
}) => {
    await page.getByRole('textbox', { name: 'Password' }).click();
    await page.getByRole('textbox', { name: 'Password' }).fill('some-password');
    await page.getByRole('button', { name: 'Sign in' }).click();

    await expect(
        page.getByRole('heading', { name: 'There was a problem' })
    ).toBeVisible();
    await expect(
        page.getByText('Enter your email address', { exact: true })
    ).toBeVisible();
    await expect(page.locator('#emailErrorMessage')).toBeVisible();
    await expect(page.locator('#passwordErrorMessage')).not.toBeVisible();
    await expect(
        page.getByText('Error: Enter your email address')
    ).toBeVisible();
});

test('error shown when user enters non-existent email and no password', async ({
    page,
}) => {
    await page.getByRole('textbox', { name: 'Email address' }).click();
    await page
        .getByRole('textbox', { name: 'Email address' })
        .fill(nonExistentUserEmail);
    await page.getByRole('button', { name: 'Sign in' }).click();

    await expect(
        page.getByRole('heading', { name: 'There was a problem' })
    ).toBeVisible();
    await expect(
        page.getByText('Enter your password', { exact: true })
    ).toBeVisible();
    await expect(page.locator('#emailErrorMessage')).not.toBeVisible();
    await expect(page.locator('#passwordErrorMessage')).toBeVisible();
    await expect(page.getByText('Error: Enter your password')).toBeVisible();
});

test('error shown when user enters valid email and no password', async ({
    page,
}) => {
    await page.getByRole('textbox', { name: 'Email address' }).click();
    await page
        .getByRole('textbox', { name: 'Email address' })
        .fill(user1.email);
    await page.getByRole('button', { name: 'Sign in' }).click();

    await expect(
        page.getByRole('heading', { name: 'There was a problem' })
    ).toBeVisible();
    await expect(
        page.getByText('Enter your password', { exact: true })
    ).toBeVisible();
    await expect(page.locator('#emailErrorMessage')).not.toBeVisible();
    await expect(page.locator('#passwordErrorMessage')).toBeVisible();
    await expect(page.getByText('Error: Enter your password')).toBeVisible();
});

test('error shown when user enters valid email and bad password', async ({
    page,
}) => {
    await page.getByRole('textbox', { name: 'Email address' }).click();
    await page
        .getByRole('textbox', { name: 'Email address' })
        .fill(user1.email);
    await page
        .getByRole('textbox', { name: 'Password' })
        .fill('wrong-password');
    await page.getByRole('button', { name: 'Sign in' }).click();

    await expect(
        page.getByRole('heading', { name: 'There was a problem' })
    ).toBeVisible();
    await expect(
        page.getByText('Your email address and password do not match.', {
            exact: true,
        })
    ).toBeVisible();
    await expect(page.locator('#emailErrorMessage')).toBeVisible();
    await expect(page.locator('#passwordErrorMessage')).toBeVisible();
});

test('sign-in successfully when user enters valid email and password', async ({
    page,
}) => {
    await page.getByRole('textbox', { name: 'Email address' }).click();
    await page
        .getByRole('textbox', { name: 'Email address' })
        .fill(user1.email);
    await page.getByRole('textbox', { name: 'Password' }).fill('password123');
    await page.getByRole('button', { name: 'Sign in' }).click();

    await expect(
        page.getByRole('button', { name: 'Processing...' })
    ).toBeVisible();
    await page.waitForURL('http://localhost:3001');
    await expect(
        page.getByRole('heading', { name: 'Gov Prototype by Prompt' })
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Start now' })).toBeVisible();
});

test('password shown when user clicks show password', async ({ page }) => {
    await page.getByRole('textbox', { name: 'Password' }).fill('password123');
    await expect(
        page.getByRole('textbox', { name: 'Password' })
    ).toHaveAttribute('type', 'password');

    await page.getByRole('button', { name: 'Show password' }).click();

    await expect(
        page.getByRole('textbox', { name: 'Password' })
    ).toHaveAttribute('type', 'text');
    await expect(
        page.getByRole('button', { name: 'Hide password' })
    ).toBeVisible();
});

test('link to create an account goes to the register page', async ({
    page,
}) => {
    await page.getByRole('link', { name: 'create an account' }).click();

    await page.waitForURL('http://localhost:3001/user/register');
    await expect(
        page.getByRole('heading', { name: 'Create an account' })
    ).toBeVisible();
});

test('redirected to the home page if already signed in', async ({ page }) => {
    await signIn(page);

    await page.goto('http://localhost:3001/user/sign-in');

    await page.waitForURL('http://localhost:3001');
    await expect(
        page.getByRole('heading', { name: 'Gov Prototype by Prompt' })
    ).toBeVisible();
});
