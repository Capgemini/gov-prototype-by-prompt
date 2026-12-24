import { expect, test } from '@playwright/test';

import {
    disconnectPlaywrightDb,
    resetDatabase,
    storeUser1,
} from '../config/playwright/playwright-db';
import { signIn } from './utils';

const menuLinks = [
    {
        heading: 'Create a prototype',
        name: 'Create a prototype',
        url: '/create',
    },
    { heading: 'Your prototypes', name: 'Prototypes', url: '/history' },
    {
        heading: 'Your workspaces',
        name: 'Workspaces',
        url: '/user/workspace',
    },
    {
        heading: 'Manage your account',
        name: 'Manage account',
        url: '/user/manage-account',
    },
    { heading: 'User guide', name: 'Help', url: '/help/introduction' },
];

test.beforeEach(async () => {
    await resetDatabase();
    await storeUser1();
});

test.afterAll(async () => {
    await disconnectPlaywrightDb();
});

for (const { heading, name, url } of menuLinks) {
    test(`menu link ${name} goes to the right page`, async ({ page }) => {
        await signIn(page);
        await page.goto('/');

        await page
            .getByRole('navigation', { name: 'Menu' })
            .getByRole('link', { name })
            .click();

        await page.waitForURL(`${url}**`);
        await expect(
            page.getByRole('heading', { level: 1, name: heading })
        ).toBeVisible();
    });
}

test('service name links to the home page', async ({ page }) => {
    await signIn(page);
    await page.goto('/history');

    await page.getByRole('link', { name: 'Gov Prototype by Prompt' }).click();

    await page.waitForURL('/');
});

test('home page redirects to sign-in when not signed in', async ({ page }) => {
    await page.goto('/');

    await page.waitForURL('/user/sign-in');
});

for (const url of menuLinks.map(({ url }) => url)) {
    test(`${url} shows not signed in when not signed in`, async ({ page }) => {
        await page.goto(url);

        await expect(
            page.getByRole('heading', { name: 'You are not signed in' })
        ).toBeVisible();
        await page.getByRole('link', { name: 'sign in page' }).click();
        await page.waitForURL('/user/sign-in');
    });
}

test('admin page not found for a user who is not an admin', async ({
    page,
}) => {
    await signIn(page);
    await page.goto('/admin/user');

    await expect(
        page.getByRole('heading', { name: 'Page not found' })
    ).toBeVisible();
});

test('page not found shown for a page that does not exist', async ({
    page,
}) => {
    await signIn(page);
    await page.goto('/does-not-exist');

    await expect(
        page.getByRole('heading', { name: 'Page not found' })
    ).toBeVisible();
    await page.getByRole('link', { name: 'homepage' }).click();
    await page.waitForURL('/');
});
