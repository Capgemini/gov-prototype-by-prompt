import { expect, Page, test } from '@playwright/test';
import 'dotenv/config';

import { prototypeData1, user1 } from '../config/mockTestData';
import {
    disconnectPlaywrightDb,
    resetDatabase,
} from '../config/playwright/playwright-db';
import { getCsrfToken, signIn } from './utils';

const sessionExpiredMessage =
    'Your session has expired. Refresh the page and try again.';

/**
 * Send a sign-in request using fetch from within the page.
 * @param {Page} page The Playwright page.
 * @param {string} [csrfToken] The CSRF token to send in the header, if any.
 * @returns {Promise<{ body: unknown; status: number }>} The response status and JSON body.
 */
async function fetchSignIn(
    page: Page,
    csrfToken?: string
): Promise<{ body: unknown; status: number }> {
    return page.evaluate(
        async ({ csrfToken, email }) => {
            const headers: Record<string, string> = {
                'Content-Type': 'application/json',
            };
            if (csrfToken) headers['X-CSRF-Token'] = csrfToken;
            const response = await fetch('/user/sign-in', {
                body: JSON.stringify({ email, password: 'password123' }),
                headers,
                method: 'POST',
            });
            const text = await response.text();
            return {
                body: text ? (JSON.parse(text) as unknown) : undefined,
                status: response.status,
            };
        },
        { csrfToken, email: user1.email }
    );
}

test.beforeEach(async () => {
    await resetDatabase();
});

test.afterAll(async () => {
    await disconnectPlaywrightDb();
});

test.describe('fetch requests', () => {
    test.beforeEach(async ({ page }) => {
        await page.goto('http://localhost:3001/user/sign-in');
    });

    test('are accepted with a valid CSRF token', async ({ page }) => {
        const response = await fetchSignIn(page, await getCsrfToken(page));

        expect(response.status).toBe(204);
    });

    test('are rejected without a CSRF token', async ({ page }) => {
        const response = await fetchSignIn(page);

        expect(response.status).toBe(403);
        expect(response.body).toEqual({ message: sessionExpiredMessage });
    });

    test('are rejected with an invalid CSRF token', async ({ page }) => {
        const response = await fetchSignIn(page, 'invalid-token');

        expect(response.status).toBe(403);
        expect(response.body).toEqual({ message: sessionExpiredMessage });
    });
});

test.describe('live prototype form submissions', () => {
    let questionOneUrl: string;

    test.beforeEach(async ({ page }) => {
        await signIn(page);

        // Create a prototype
        await page.goto('http://localhost:3001/create');
        await page
            .getByRole('textbox', { name: 'Describe the form or service' })
            .fill('prompt text');
        await page.getByRole('button', { name: 'Create prototype' }).click();
        await page.waitForURL('http://localhost:3001/prototype/*');
        questionOneUrl = `${page.url()}/question-1`;

        await page.goto(questionOneUrl);
    });

    test('are accepted with a valid CSRF token', async ({ page }) => {
        await expect(page.locator('input[name="_csrf"]')).toHaveValue(/.+/);

        await page
            .getByRole('textbox', {
                name: prototypeData1.json.questions[0].question_text,
            })
            .fill('Test User');
        await page.getByRole('button', { name: 'Continue' }).click();

        await page.waitForURL(questionOneUrl.replace(/-1$/, '-2'));
        await expect(
            page.getByText(prototypeData1.json.questions[1].question_text)
        ).toBeVisible();
    });

    test('are rejected with an invalid CSRF token', async ({ page }) => {
        await page
            .locator('input[name="_csrf"]')
            .evaluate((input: HTMLInputElement) => {
                input.value = 'invalid-token';
            });
        await page
            .getByRole('textbox', {
                name: prototypeData1.json.questions[0].question_text,
            })
            .fill('Test User');

        const responsePromise = page.waitForResponse((response) =>
            response.url().endsWith('/question-1/submit')
        );
        await page.getByRole('button', { name: 'Continue' }).click();
        const response = await responsePromise;

        expect(response.status()).toBe(403);
        await expect(
            page.getByRole('heading', { name: 'Your session has expired' })
        ).toBeVisible();
    });
});
