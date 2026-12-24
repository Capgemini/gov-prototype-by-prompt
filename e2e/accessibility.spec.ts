import { expect, test } from '@playwright/test';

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
    updateUser1,
} from '../config/playwright/playwright-db';
import helpFiles from '../docs/help/help-files.json';
import { expectNoAccessibilityIssues, signIn } from './utils';

const prototypeUrl = `/prototype/${prototypeData1.id}`;
const everyAnswerTypeUrl = `/prototype/${prototypeData5.id}`;

// Each page is identified by its heading, to make sure that the right page is
// checked rather than an error page
interface PageToCheck {
    heading: string;
    name: string;
    url: string;
}

const signedOutPages: PageToCheck[] = [
    { heading: 'Sign in', name: 'sign-in', url: '/user/sign-in' },
    { heading: 'Create an account', name: 'register', url: '/user/register' },
    { heading: 'You are not signed in', name: 'not signed in', url: '/create' },
    {
        heading: 'password',
        name: 'password protected prototype',
        url: `/prototype/${prototypeData4.id}/start`,
    },
];

const signedInPages: PageToCheck[] = [
    { heading: 'Gov Prototype by Prompt', name: 'home', url: '/' },
    { heading: 'Create', name: 'create', url: '/create' },
    { heading: 'prototypes', name: 'history', url: '/history' },
    { heading: 'account', name: 'manage account', url: '/user/manage-account' },
    { heading: 'workspaces', name: 'workspaces', url: '/user/workspace' },
    {
        heading: 'Create a workspace',
        name: 'create workspace',
        url: '/user/workspace/create',
    },
    {
        heading: workspace4.name,
        name: 'workspace',
        url: `/user/workspace/${workspace4.id}`,
    },
    {
        heading: 'Workspace not found',
        name: 'workspace not found',
        url: `/user/workspace/${prototypeData1.id}`,
    },
    {
        heading: 'Prototype not found',
        name: 'prototype not found',
        url: `/prototype/${workspace4.id}`,
    },
    {
        heading: 'Page not found',
        name: 'page not found',
        url: '/does-not-exist',
    },
    ...helpFiles.help_files.map(({ filename, title }) => ({
        heading: title,
        name: `${title} help`,
        url: `/help/${filename}`,
    })),
];

const adminPages: PageToCheck[] = [
    { heading: 'users', name: 'users', url: '/admin/user' },
    {
        heading: user2.name,
        name: 'manage user',
        url: `/admin/user/${user2.id}`,
    },
    {
        heading: 'User not found',
        name: 'user not found',
        url: `/admin/user/${workspace4.id}`,
    },
];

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
    for (const { heading, name, url } of pages) {
        test(`${name} page has no accessibility issues`, async ({ page }) => {
            await page.goto(url);
            await expect(
                page.getByRole('heading', { level: 1, name: heading })
            ).toBeVisible();

            await expectNoAccessibilityIssues(page);
        });
    }
}

test.beforeEach(async () => {
    await resetDatabase();
    await storeAllTestData();
});

test.afterAll(async () => {
    await disconnectPlaywrightDb();
});

test.describe('signed out', () => {
    testPages(signedOutPages);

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

    test('deactivated account page has no accessibility issues', async ({
        page,
    }) => {
        await updateUser1({ isActive: false });
        await page.goto('/');
        await expect(
            page.getByRole('heading', { level: 1, name: 'deactivated' })
        ).toBeVisible();

        await expectNoAccessibilityIssues(page);
    });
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
        test(`${tab} tab has no accessibility issues`, async ({ page }) => {
            await page.goto(`/prototype/${prototypeData2.id}`);
            await page.getByRole('tab', { name: tab }).click();
            await expect(
                page.getByRole('tabpanel', { name: tab })
            ).toBeVisible();
            // The live prototype is checked too, so wait for it to load
            await expect(
                page.frameLocator('iframe').getByRole('heading', { level: 1 })
            ).toBeVisible();

            await expectNoAccessibilityIssues(page);
        });
    }

    test('JSON editor has no accessibility issues', async ({ page }) => {
        await page.goto(prototypeUrl);
        await page.getByRole('button', { name: 'Switch to JSON' }).click();
        await expect(page.locator('#editor')).toBeVisible();

        await expectNoAccessibilityIssues(page);
    });
});

test.describe('live prototype', () => {
    testPages(livePrototypePages);

    test('question page has no accessibility issues when an error is shown', async ({
        page,
    }) => {
        await signIn(page);
        await page.goto(`${prototypeUrl}/question-1`);
        await page.getByRole('button', { name: 'Continue' }).click();
        await expect(
            page.getByText('Error: Answer this question to continue')
        ).toBeVisible();

        await expectNoAccessibilityIssues(page);
    });
});
