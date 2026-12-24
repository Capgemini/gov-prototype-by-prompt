import { expect, Page, test } from '@playwright/test';
import 'dotenv/config';

import { prototypeData1, user1 } from '../config/mockTestData';
import {
    disconnectPlaywrightDb,
    resetDatabase,
} from '../config/playwright/playwright-db';
import { getCsrfToken, signIn } from './utils';

const invalidRequestMessage =
    'Sorry, we could not complete your request. Refresh the page and try again.';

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
        expect(response.body).toEqual({ message: invalidRequestMessage });
    });

    test('are rejected with an invalid CSRF token', async ({ page }) => {
        const response = await fetchSignIn(page, 'invalid-token');

        expect(response.status).toBe(403);
        expect(response.body).toEqual({ message: invalidRequestMessage });
    });
});

test.describe('requests without a CSRF token', () => {
    const existingUrls = ['/user/sign-in', '/create'];
    const missingUrls = ['/does-not-exist', '/user/does-not-exist'];

    /**
     * Send a POST request without a CSRF token and return what an attacker
     * could observe about the response.
     * @param {Page} page The Playwright page, whose cookies are sent.
     * @param {string} url The URL path to send the request to.
     * @param {Record<string, string>} headers The request headers.
     * @param {string} data The request body.
     * @returns {Promise<{ body: string; contentType?: string; status: number }>} The response details.
     */
    async function postWithoutToken(
        page: Page,
        url: string,
        headers: Record<string, string>,
        data: string
    ): Promise<{ body: string; contentType?: string; status: number }> {
        const response = await page.request.post(
            `http://localhost:3001${url}`,
            { data, headers, maxRedirects: 0 }
        );
        return {
            // Each rendered page has a new, salted token, so ignore its value
            body: (await response.text()).replace(
                /<meta name="csrf-token" content="[^"]*">/,
                '<meta name="csrf-token" content="">'
            ),
            contentType: response.headers()['content-type'],
            status: response.status(),
        };
    }

    test.beforeEach(async ({ page }) => {
        await signIn(page);
    });

    for (const [type, headers, data] of [
        [
            'JSON',
            {
                accept: 'application/json',
                'content-type': 'application/json',
            },
            '{"field":"value"}',
        ],
        [
            'HTML form',
            {
                accept: 'text/html',
                'content-type': 'application/x-www-form-urlencoded',
            },
            'field=value',
        ],
    ] as const) {
        test(`get the same ${type} response whether or not the URL exists`, async ({
            page,
        }) => {
            const expected = await postWithoutToken(
                page,
                existingUrls[0],
                headers,
                data
            );
            expect(expected.status).toBe(403);

            for (const url of [...existingUrls, ...missingUrls]) {
                expect(
                    await postWithoutToken(page, url, headers, data)
                ).toEqual(expected);
            }
        });
    }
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
            page.getByRole('heading', {
                name: 'Sorry, we could not complete your request',
            })
        ).toBeVisible();
    });
});

test.describe('log out', () => {
    test.beforeEach(async ({ page }) => {
        await signIn(page);
    });

    test('signs the user out when the button is clicked', async ({ page }) => {
        await page.goto('http://localhost:3001/user/manage-account');
        await page.getByRole('button', { name: 'Log out' }).click();
        await page.waitForURL('http://localhost:3001/user/sign-in');

        await page.goto('http://localhost:3001/create');
        await expect(
            page.getByRole('heading', { name: 'You are not signed in' })
        ).toBeVisible();
    });

    test('does not sign the user out with a GET request', async ({ page }) => {
        const response = await page.request.get(
            'http://localhost:3001/user/log-out',
            { maxRedirects: 0 }
        );
        expect(response.status()).toBe(404);

        await page.goto('http://localhost:3001/create');
        await expect(
            page.getByRole('textbox', { name: 'Describe the form or service' })
        ).toBeVisible();
    });

    test('does not sign the user out without a CSRF token', async ({
        page,
    }) => {
        const response = await page.request.post(
            'http://localhost:3001/user/log-out',
            { maxRedirects: 0 }
        );
        expect(response.status()).toBe(403);

        await page.goto('http://localhost:3001/create');
        await expect(
            page.getByRole('textbox', { name: 'Describe the form or service' })
        ).toBeVisible();
    });
});

test.describe('live prototype data', () => {
    let prototypeUrl: string;

    /**
     * Check whether the answer to question 1 is still saved in the session.
     * @param {Page} page The Playwright page.
     * @param {string} value The expected value of the question 1 field.
     */
    async function expectQuestionOneValue(
        page: Page,
        value: string
    ): Promise<void> {
        await page.goto(`${prototypeUrl}/question-1`);
        await expect(
            page.getByRole('textbox', {
                name: prototypeData1.json.questions[0].question_text,
            })
        ).toHaveValue(value);
    }

    test.beforeEach(async ({ page }) => {
        await signIn(page);

        // Create a prototype and answer the first question
        await page.goto('http://localhost:3001/create');
        await page
            .getByRole('textbox', { name: 'Describe the form or service' })
            .fill('prompt text');
        await page.getByRole('button', { name: 'Create prototype' }).click();
        await page.waitForURL('http://localhost:3001/prototype/*');
        prototypeUrl = page.url();

        await page.goto(`${prototypeUrl}/question-1`);
        await page
            .getByRole('textbox', {
                name: prototypeData1.json.questions[0].question_text,
            })
            .fill('Test User');
        await page.getByRole('button', { name: 'Continue' }).click();
        await page.waitForURL(`${prototypeUrl}/question-2`);
    });

    test('is kept when the confirmation page is loaded with a GET request', async ({
        page,
    }) => {
        const response = await page.request.get(`${prototypeUrl}/confirmation`);
        expect(response.status()).toBe(200);

        await expectQuestionOneValue(page, 'Test User');
    });

    test('is cleared when the answers are sent', async ({ page }) => {
        await page.goto(`${prototypeUrl}/check-answers`);
        await page.getByRole('button', { name: 'Accept and send' }).click();
        await page.waitForURL(`${prototypeUrl}/confirmation`);

        await expectQuestionOneValue(page, '');
    });

    test('is kept when reset with a GET request', async ({ page }) => {
        const response = await page.request.get(`${prototypeUrl}/reset`);
        expect(response.status()).not.toBe(204);

        await expectQuestionOneValue(page, 'Test User');
    });

    test('is cleared when reset with a POST request and CSRF token', async ({
        page,
    }) => {
        // Get the token from the results page, which has the reset button
        await page.goto(prototypeUrl);
        const response = await page.request.post(`${prototypeUrl}/reset`, {
            headers: { 'X-CSRF-Token': await getCsrfToken(page) },
        });
        expect(response.status()).toBe(204);

        await expectQuestionOneValue(page, '');
    });
});
