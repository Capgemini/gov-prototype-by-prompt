import { expect, Page } from '@playwright/test';

import { user1 } from '../config/mockTestData';

/**
 * Create a prototype from the create page, using the mocked OpenAI response.
 * @param {Page} page The Playwright page, which must be signed in.
 * @returns {Promise<string>} The URL of the new prototype's page.
 */
export async function createPrototype(page: Page): Promise<string> {
    await page.goto('http://localhost:3001/create');
    await page
        .getByRole('textbox', { name: 'Describe the form or service' })
        .fill('prompt text');
    await page.getByRole('button', { name: 'Create prototype' }).click();
    await page.waitForURL('http://localhost:3001/prototype/*');
    return page.url();
}

/**
 * Get the CSRF token from the meta tag on the current page.
 * @param {Page} page The Playwright page.
 * @returns {Promise<string>} The CSRF token.
 */
export async function getCsrfToken(page: Page): Promise<string> {
    const token = await page
        .locator('meta[name="csrf-token"]')
        .getAttribute('content');
    if (!token) {
        throw new Error('CSRF token meta tag is missing or empty');
    }
    return token;
}

/**
 * Sign in as user1 using a request that includes a valid CSRF token.
 * @param {Page} page The Playwright page.
 */
export async function signIn(page: Page): Promise<void> {
    await page.goto('http://localhost:3001/user/sign-in');
    const response = await page.request.post(
        'http://localhost:3001/user/sign-in',
        {
            data: {
                email: user1.email,
                password: 'password123',
            },
            headers: { 'X-CSRF-Token': await getCsrfToken(page) },
        }
    );
    expect(response.status()).toBe(204);
}
