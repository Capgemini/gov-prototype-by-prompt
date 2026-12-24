import { expect, Page, test } from '@playwright/test';

import { prototypeData1, prototypeData3 } from '../config/mockTestData';
import {
    disconnectPlaywrightDb,
    resetDatabase,
    storeAllTestData,
} from '../config/playwright/playwright-db';
import { signIn } from './utils';

const prototypeUrl = `http://localhost:3001/prototype/${prototypeData1.id}`;
const branchingPrototypeUrl = `http://localhost:3001/prototype/${prototypeData3.id}`;
const [nameQuestion, jobQuestion] = prototypeData1.json.questions.map(
    ({ question_text }) => question_text
);

/**
 * Answer a text question and continue to the next page.
 * @param {Page} page The Playwright page.
 * @param {string} question The question text.
 * @param {string} answer The answer to enter.
 */
async function answerQuestion(
    page: Page,
    question: string,
    answer: string
): Promise<void> {
    await page.getByRole('textbox', { name: question }).fill(answer);
    await page.getByRole('button', { name: 'Continue' }).click();
}

test.beforeEach(async ({ page }) => {
    await resetDatabase();
    await storeAllTestData();
    await signIn(page);
});

test.afterAll(async () => {
    await disconnectPlaywrightDb();
});

test('start page displays correctly', async ({ page }) => {
    await page.goto(`${prototypeUrl}/start`);

    await expect(
        page.getByRole('heading', { name: prototypeData1.json.title })
    ).toBeVisible();
    await expect(page.getByText(prototypeData1.json.description)).toBeVisible();
    await expect(
        page.getByRole('heading', { name: 'Before you start' })
    ).toBeVisible();
    await expect(
        page.getByText(prototypeData1.json.before_you_start)
    ).toBeVisible();
    await expect(page.getByText('This is a non-functioning')).toBeVisible();
});

test('can answer every question and send the answers', async ({ page }) => {
    await page.goto(`${prototypeUrl}/start`);
    await page.getByRole('button', { name: 'Start now' }).click();

    await page.waitForURL(`${prototypeUrl}/question-1`);
    await expect(page.getByText('Question 1 of 2')).toBeVisible();
    await answerQuestion(page, nameQuestion, 'Test User');

    await page.waitForURL(`${prototypeUrl}/question-2`);
    await expect(page.getByText('Question 2 of 2')).toBeVisible();
    await answerQuestion(page, jobQuestion, 'Tester');

    await page.waitForURL(`${prototypeUrl}/check-answers`);
    await expect(
        page.getByRole('definition').getByText('Test User')
    ).toBeVisible();
    await expect(
        page.getByRole('definition').getByText('Tester')
    ).toBeVisible();
    await page.getByRole('button', { name: 'Accept and send' }).click();

    await page.waitForURL(`${prototypeUrl}/confirmation`);
    await expect(
        page.getByRole('heading', { name: 'Test complete' })
    ).toBeVisible();
    await expect(
        page.getByRole('heading', { name: 'What happens next' })
    ).toBeVisible();
    await expect(
        page.getByText(prototypeData1.json.what_happens_next)
    ).toBeVisible();
});

test('error shown when a required question is not answered', async ({
    page,
}) => {
    await page.goto(`${prototypeUrl}/question-1`);
    await page.getByRole('button', { name: 'Continue' }).click();

    await expect(
        page.getByText('Error: Answer this question to continue')
    ).toBeVisible();
    expect(page.url()).toBe(`${prototypeUrl}/question-1`);
});

test('back link returns to the previous question with the answer kept', async ({
    page,
}) => {
    await page.goto(`${prototypeUrl}/question-1`);
    await answerQuestion(page, nameQuestion, 'Test User');
    await page.waitForURL(`${prototypeUrl}/question-2`);

    await page.getByRole('link', { name: 'Back' }).click();

    await page.waitForURL(`${prototypeUrl}/question-1?back=true`);
    await expect(page.getByRole('textbox', { name: nameQuestion })).toHaveValue(
        'Test User'
    );
});

test('can change an answer from the check answers page', async ({ page }) => {
    await page.goto(`${prototypeUrl}/question-1`);
    await answerQuestion(page, nameQuestion, 'Test User');
    await answerQuestion(page, jobQuestion, 'Tester');
    await page.waitForURL(`${prototypeUrl}/check-answers`);

    await page.getByRole('link', { name: `Change ${nameQuestion}` }).click();
    await expect(page.getByRole('textbox', { name: nameQuestion })).toHaveValue(
        'Test User'
    );
    await answerQuestion(page, nameQuestion, 'Changed User');

    await page.waitForURL(`${prototypeUrl}/check-answers`);
    await expect(
        page.getByRole('definition').getByText('Changed User')
    ).toBeVisible();
    await expect(
        page.getByRole('definition').getByText('Tester')
    ).toBeVisible();
});

test('branching question skips to check answers when the answer ends the form', async ({
    page,
}) => {
    await page.goto(`${branchingPrototypeUrl}/question-1`);
    await page.getByRole('radio', { name: 'No' }).check();
    await page.getByRole('button', { name: 'Continue' }).click();

    await page.waitForURL(`${branchingPrototypeUrl}/check-answers`);
});

test('branching question goes to the next question for other answers', async ({
    page,
}) => {
    await page.goto(`${branchingPrototypeUrl}/question-1`);
    await page.getByRole('radio', { name: 'Yes' }).check();
    await page.getByRole('button', { name: 'Continue' }).click();

    await page.waitForURL(`${branchingPrototypeUrl}/question-2`);
    await expect(
        page.getByRole('textbox', {
            name: prototypeData3.json.questions[1].question_text,
        })
    ).toBeVisible();
});
