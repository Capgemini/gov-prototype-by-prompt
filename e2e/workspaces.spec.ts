import { expect, Page, Response, test } from '@playwright/test';

import {
    user1,
    user2,
    user2PersonalWorkspace,
    workspace4,
} from '../config/mockTestData';
import {
    disconnectPlaywrightDb,
    resetDatabase,
    storeAllTestData,
} from '../config/playwright/playwright-db';
import { signIn } from './utils';

const workspaceUrl = `http://localhost:3001/user/workspace/${workspace4.id}`;

// Wait for the page to save the workspace, which happens after the users
// table has already been updated
function waitForWorkspaceSave(page: Page): Promise<Response> {
    return page.waitForResponse(
        (response) =>
            response.url() === workspaceUrl &&
            response.request().method() === 'POST'
    );
}

test.beforeEach(async ({ page }) => {
    await resetDatabase();
    await storeAllTestData();
    await signIn(page);
});

test.afterAll(async () => {
    await disconnectPlaywrightDb();
});

test('lists the workspaces the user is in', async ({ page }) => {
    await page.goto('http://localhost:3001/user/workspace');

    await expect(
        page.getByRole('heading', { name: 'Your workspaces' })
    ).toBeVisible();
    await expect(page.getByRole('rowheader')).toHaveCount(3);
    for (const name of [
        'Test User 1 Personal Workspace',
        'Workspace Three',
        'Workspace Four',
    ]) {
        await expect(page.getByRole('link', { name })).toBeVisible();
    }
    await expect(
        page.getByRole('link', { name: user2PersonalWorkspace.name })
    ).not.toBeVisible();
});

test('can create a workspace', async ({ page }) => {
    await page.goto('http://localhost:3001/user/workspace');
    await page.getByRole('button', { name: 'Create a workspace' }).click();

    await page.waitForURL('http://localhost:3001/user/workspace/create');
    await page
        .getByRole('textbox', { name: 'Workspace name' })
        .fill('New Workspace');
    await page.getByRole('button', { name: 'Create workspace' }).click();

    await page.waitForURL(
        (url) =>
            url.pathname.startsWith('/user/workspace/') &&
            !url.pathname.endsWith('/create')
    );
    await expect(
        page.getByRole('heading', { name: 'Your workspace: New Workspace' })
    ).toBeVisible();
});

test('error shown when creating a workspace without a name', async ({
    page,
}) => {
    await page.goto('http://localhost:3001/user/workspace/create');
    await page.getByRole('button', { name: 'Create workspace' }).click();

    await expect(
        page.getByRole('heading', { name: 'There was a problem' })
    ).toBeVisible();
    await expect(page.getByText('Enter a workspace name.')).toBeVisible();
});

test('can rename a workspace', async ({ page }) => {
    await page.goto(workspaceUrl);
    await page
        .getByRole('textbox', { name: 'Workspace name' })
        .fill('Renamed Workspace');
    await page.getByRole('button', { name: 'Save workspace' }).click();

    await expect(
        page.getByRole('heading', { name: 'Your workspace: Renamed Workspace' })
    ).toBeVisible();
    await expect(page.getByText('Last updated today')).toBeVisible();
    await page.reload();
    await expect(
        page.getByRole('textbox', { name: 'Workspace name' })
    ).toHaveValue('Renamed Workspace');
});

test('can add and remove a user', async ({ page }) => {
    await page.goto(workspaceUrl);
    await expect(page.getByRole('button', { name: 'Remove' })).toBeDisabled();

    await page.getByLabel('Add a user to this workspace').fill(user2.email);
    let saved = waitForWorkspaceSave(page);
    await page.keyboard.press('Enter');
    await saved;
    const user2Row = page.getByRole('row', {
        name: `${user2.name} (${user2.email})`,
    });
    await expect(user2Row).toBeVisible();
    await expect(page.getByText('Last updated today')).toBeVisible();
    await expect(
        user2Row.getByRole('button', { name: 'Remove' })
    ).toBeEnabled();
    await page.reload();
    await expect(user2Row).toBeVisible();

    saved = waitForWorkspaceSave(page);
    await user2Row.getByRole('button', { name: 'Remove' }).click();
    await saved;
    await expect(user2Row).not.toBeVisible();
    await page.reload();
    await expect(user2Row).not.toBeVisible();
    await expect(
        page.getByRole('row', { name: `${user1.name} (${user1.email})` })
    ).toBeVisible();
});

test('error shown when adding a user who does not exist', async ({ page }) => {
    await page.goto(workspaceUrl);
    await page
        .getByLabel('Add a user to this workspace')
        .fill('nobody@example.com');
    await page.keyboard.press('Enter');

    await expect(
        page.getByText("User nobody@example.com doesn't exist.")
    ).toBeVisible();
});

test('cannot open a workspace the user is not in', async ({ page }) => {
    await page.goto(
        `http://localhost:3001/user/workspace/${user2PersonalWorkspace.id}`
    );

    await expect(
        page.getByRole('heading', { name: 'Workspace not found' })
    ).toBeVisible();
});
