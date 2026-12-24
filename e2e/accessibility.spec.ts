import { expect, Page, test } from '@playwright/test';
import { readdirSync } from 'node:fs';
import path from 'node:path';

import {
    prototypeData1,
    prototypeData2,
    prototypeData4,
    prototypeData5,
    user2,
    workspace4,
} from '../config/mockTestData';
import {
    disconnectPlaywrightDb,
    resetDatabase,
    storeAllTestData,
    updatePrototype5,
    updateUser1,
} from '../config/playwright/playwright-db';
import formSchema from '../data/extract-form-questions-schema.json';
import helpFiles from '../docs/help/help-files.json';
import { PrototypeDesignSystems } from '../src/types';
import { expectNoAccessibilityIssues, signIn } from './utils';

const prototypeUrl = `/prototype/${prototypeData1.id}`;
const everyAnswerTypeUrl = `/prototype/${prototypeData5.id}`;

type PageTest = (fixtures: { page: Page }) => Promise<void>;

// Each page is identified by its heading, to make sure that the right page is
// checked rather than an error page
interface PageToCheck {
    heading: string;
    name: string;
    url: string;
    // The view that renders the page, if it isn't generated
    view?: string;
}

// The views that have a test, which is filled in as the tests are defined so
// that the list can't differ from the tests
const checkedViews = new Set<string>();

/**
 * Define a test that checks a page rendered from a view. The view is recorded
 * as checked for the coverage test.
 * @param {string} view The view that renders the page, e.g. home.njk.
 * @param {string} title The title of the test.
 * @param {Function} body The test, which must check the page for issues.
 */
function testView(view: string, title: string, body: PageTest): void {
    checkedViews.add(view);
    test(title, body);
}

const signedOutPages: PageToCheck[] = [
    {
        heading: 'Sign in',
        name: 'sign-in',
        url: '/user/sign-in',
        view: 'sign-in.njk',
    },
    {
        heading: 'Create an account',
        name: 'register',
        url: '/user/register',
        view: 'register.njk',
    },
    {
        heading: 'You are not signed in',
        name: 'not signed in',
        url: '/create',
        view: 'not-signed-in.njk',
    },
    {
        heading: 'password',
        name: 'password protected prototype',
        url: `/prototype/${prototypeData4.id}/start`,
        view: 'password-protected.njk',
    },
];

const signedInPages: PageToCheck[] = [
    {
        heading: 'Gov Prototype by Prompt',
        name: 'home',
        url: '/',
        view: 'home.njk',
    },
    { heading: 'Create', name: 'create', url: '/create', view: 'new.njk' },
    {
        heading: 'prototypes',
        name: 'history',
        url: '/history',
        view: 'history.njk',
    },
    {
        heading: 'account',
        name: 'manage account',
        url: '/user/manage-account',
        view: 'manage-user.njk',
    },
    {
        heading: 'workspaces',
        name: 'workspaces',
        url: '/user/workspace',
        view: 'workspaces.njk',
    },
    {
        heading: 'Create a workspace',
        name: 'create workspace',
        url: '/user/workspace/create',
        view: 'workspace.njk',
    },
    {
        heading: workspace4.name,
        name: 'workspace',
        url: `/user/workspace/${workspace4.id}`,
        view: 'workspace.njk',
    },
    {
        heading: 'Workspace not found',
        name: 'workspace not found',
        url: `/user/workspace/${prototypeData1.id}`,
        view: 'workspace-not-found.njk',
    },
    {
        heading: 'Prototype not found',
        name: 'prototype not found',
        url: `/prototype/${workspace4.id}`,
        view: 'prototype-not-found.njk',
    },
    {
        heading: 'Page not found',
        name: 'page not found',
        url: '/does-not-exist',
        view: 'page-not-found.njk',
    },
    {
        // An ID that isn't valid causes an error when it is looked up
        heading: 'Sorry, there is a problem with the service',
        name: 'error',
        url: '/user/workspace/invalid-id',
        view: 'error.njk',
    },
    ...helpFiles.help_files.map(({ filename, title }) => ({
        heading: title,
        name: `${title} help`,
        url: `/help/${filename}`,
        view: 'help.njk',
    })),
];

const adminPages: PageToCheck[] = [
    { heading: 'users', name: 'users', url: '/admin/user', view: 'users.njk' },
    {
        heading: user2.name,
        name: 'manage user',
        url: `/admin/user/${user2.id}`,
        view: 'manage-user.njk',
    },
    {
        heading: 'User not found',
        name: 'user not found',
        url: `/admin/user/${workspace4.id}`,
        view: 'user-not-found.njk',
    },
];

// These pages are generated, rather than being rendered from a view
const livePrototypePages: PageToCheck[] = [
    {
        heading: prototypeData5.json.title,
        name: 'start',
        url: `${everyAnswerTypeUrl}/start`,
    },
    ...prototypeData5.json.questions.map(
        ({ answer_type, question_text }, index) => ({
            heading: question_text,
            name: `${answer_type} question`,
            url: `${everyAnswerTypeUrl}/question-${String(index + 1)}`,
        })
    ),
    {
        heading: 'Check your answers',
        name: 'check answers',
        url: `${everyAnswerTypeUrl}/check-answers`,
    },
    {
        heading: 'complete',
        name: 'confirmation',
        url: `${everyAnswerTypeUrl}/confirmation`,
    },
];

/**
 * Add a test for each page that checks it has no accessibility issues.
 * @param {PageToCheck[]} pages The pages to check.
 */
function testPages(pages: PageToCheck[]): void {
    for (const { heading, name, url, view } of pages) {
        const title = `${name} page has no accessibility issues`;
        const body: PageTest = async ({ page }) => {
            await page.goto(url);
            await expect(
                page.getByRole('heading', { level: 1, name: heading })
            ).toBeVisible();

            await expectNoAccessibilityIssues(page);
        };
        if (view) {
            testView(view, title, body);
        } else {
            test(title, body);
        }
    }
}

test.beforeEach(async () => {
    await resetDatabase();
    await storeAllTestData();
});

test.afterAll(async () => {
    await disconnectPlaywrightDb();
});

test.describe('coverage', () => {
    test('every view is checked', () => {
        // The other views extend template.njk, so it isn't a page itself
        const views = readdirSync(path.join(__dirname, '../views')).filter(
            (file) => file !== 'template.njk'
        );

        expect([...checkedViews].sort()).toEqual(views.sort());
    });

    test('every type of question is checked', () => {
        const checkedTypes = prototypeData5.json.questions.map(
            ({ answer_type }) => answer_type
        );
        const types =
            formSchema.properties.questions.items.properties.answer_type.enum;

        expect([...new Set(checkedTypes)].sort()).toEqual([...types].sort());
    });
});

test.describe('signed out', () => {
    testPages(signedOutPages);

    testView(
        'invalid-request.njk',
        'invalid request page has no accessibility issues',
        async ({ page }) => {
            // Submit a form without a CSRF token
            await page.goto('/user/sign-in');
            await page.evaluate(() => {
                const form = document.createElement('form');
                form.method = 'post';
                document.body.append(form);
                form.submit();
            });
            await expect(
                page.getByRole('heading', {
                    level: 1,
                    name: 'Sorry, we could not complete your request',
                })
            ).toBeVisible();

            await expectNoAccessibilityIssues(page);
        }
    );

    test('sign-in page has no accessibility issues when errors are shown', async ({
        page,
    }) => {
        await page.goto('/user/sign-in');
        await page.getByRole('button', { name: 'Sign in' }).click();
        await expect(page.getByText('There was a problem')).toBeVisible();

        await expectNoAccessibilityIssues(page);
    });
});

test.describe('signed in', () => {
    test.beforeEach(async ({ page }) => {
        await signIn(page);
    });

    testPages(signedInPages);

    testView(
        'account-deactivated.njk',
        'deactivated account page has no accessibility issues',
        async ({ page }) => {
            await updateUser1({ isActive: false });
            await page.goto('/');
            await expect(
                page.getByRole('heading', { level: 1, name: 'deactivated' })
            ).toBeVisible();

            await expectNoAccessibilityIssues(page);
        }
    );
});

test.describe('admin', () => {
    test.beforeEach(async ({ page }) => {
        await updateUser1({ isAdmin: true });
        await signIn(page);
    });

    testPages(adminPages);
});

test.describe('prototype', () => {
    test.beforeEach(async ({ page }) => {
        await signIn(page);
    });

    for (const tab of ['Overview', 'Structure', 'History', 'Sharing']) {
        testView(
            'results.njk',
            `${tab} tab has no accessibility issues`,
            async ({ page }) => {
                await page.goto(`/prototype/${prototypeData2.id}`);
                await page.getByRole('tab', { name: tab }).click();
                await expect(
                    page.getByRole('tabpanel', { name: tab })
                ).toBeVisible();
                // The live prototype is checked too, so wait for it to load
                await expect(
                    page
                        .frameLocator('iframe')
                        .getByRole('heading', { level: 1 })
                ).toBeVisible();

                await expectNoAccessibilityIssues(page);
            }
        );
    }

    test('JSON editor has no accessibility issues', async ({ page }) => {
        await page.goto(prototypeUrl);
        await page.getByRole('button', { name: 'Switch to JSON' }).click();
        await expect(page.locator('#editor')).toBeVisible();

        await expectNoAccessibilityIssues(page);
    });
});

for (const designSystem of PrototypeDesignSystems) {
    test.describe(`${designSystem} live prototype`, () => {
        test.beforeEach(async () => {
            await updatePrototype5({ designSystem });
        });

        testPages(livePrototypePages);

        test('question page has no accessibility issues when an error is shown', async ({
            page,
        }) => {
            await page.goto(`${everyAnswerTypeUrl}/question-1`);
            await page.getByRole('button', { name: 'Continue' }).click();
            await expect(page.getByText('Error:').first()).toBeVisible();

            await expectNoAccessibilityIssues(page);
        });
    });
}
