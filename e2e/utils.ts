import AxeBuilder from '@axe-core/playwright';
import { expect, Page, test } from '@playwright/test';

import { user1 } from '../config/mockTestData';

/**
 * Create a prototype from the create page, using the mocked OpenAI response.
 * @param {Page} page The Playwright page, which must be signed in.
 * @returns {Promise<string>} The URL of the new prototype's page.
 */
export async function createPrototype(page: Page): Promise<string> {
    await page.goto('/create');
    await page
        .getByRole('textbox', { name: 'Describe the form or service' })
        .fill('prompt text');
    await page.getByRole('button', { name: 'Create prototype' }).click();
    await page.waitForURL('/prototype/*');
    return page.url();
}

// The rules for WCAG 2.2 level AA, which includes the earlier versions
const wcagTags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

// Issues in the HTML that GOV.UK Frontend creates, which we can't fix. Each one
// only applies to a single rule and component, so that other issues are found.
const knownIssues = [
    {
        // Radios with conditional content have aria-expanded
        className: 'govuk-radios__input',
        failure: 'ARIA attribute is not allowed: aria-expanded=',
        id: 'aria-allowed-attr',
    },
    {
        // The enhanced file upload button is labelled by the question
        className: 'govuk-file-upload-button',
        failure:
            'Text inside the element is not included in the accessible name',
        id: 'label-content-name-mismatch',
    },
];

/**
 * Check that axe finds no WCAG 2.2 AA issues on the current page, including in
 * any iframes, other than the known issues in GOV.UK Frontend. The full results
 * are attached to the Playwright report.
 * @param {Page} page The Playwright page.
 */
export async function expectNoAccessibilityIssues(page: Page): Promise<void> {
    const results = await new AxeBuilder({ page }).withTags(wcagTags).analyze();
    await test.info().attach('axe-results', {
        body: JSON.stringify(results, null, 2),
        contentType: 'application/json',
    });

    // Only compare the useful details, so that failures are easy to read
    const issues = results.violations.flatMap(({ help, helpUrl, id, nodes }) =>
        nodes
            .filter(
                ({ failureSummary, html }) =>
                    !knownIssues.some(
                        (known) =>
                            known.id === id &&
                            html.includes(`class="${known.className}`) &&
                            failureSummary?.includes(known.failure)
                    )
            )
            .map(({ target }) => ({
                element: target.join(' '),
                help,
                helpUrl,
                id,
            }))
    );
    expect(issues).toEqual([]);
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
 * Sign in using a request that includes a valid CSRF token. All the mock test
 * users have the password password123.
 * @param {Page} page The Playwright page.
 * @param {object} [user] The user to sign in as, user1 by default.
 * @param {string} user.email The user's email address.
 */
export async function signIn(
    page: Page,
    user: { email: string } = user1
): Promise<void> {
    await page.goto('/user/sign-in');
    const response = await page.request.post('/user/sign-in', {
        data: {
            email: user.email,
            password: 'password123',
        },
        headers: { 'X-CSRF-Token': await getCsrfToken(page) },
    });
    expect(response.status()).toBe(204);
}
