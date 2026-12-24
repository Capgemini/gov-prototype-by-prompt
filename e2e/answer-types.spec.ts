import { expect, Locator, Page, test } from '@playwright/test';

import { prototypeData5 } from '../config/mockTestData';
import {
    disconnectPlaywrightDb,
    resetDatabase,
    storeAllTestData,
} from '../config/playwright/playwright-db';

const prototypeUrl = `/prototype/${prototypeData5.id}`;

/**
 * Get the row for a question on the check answers page.
 * @param {Page} page The Playwright page.
 * @param {string} question The question text.
 * @returns {Locator} The summary list row.
 */
function checkAnswersRow(page: Page, question: string): Locator {
    return page.locator('.govuk-summary-list__row').filter({
        has: page
            .locator('.govuk-summary-list__key')
            .getByText(question, { exact: true }),
    });
}

/**
 * Fill in a day, month and year date input.
 * @param {Locator} group The group containing the date input.
 * @param {string} day The day.
 * @param {string} month The month.
 * @param {string} year The year.
 */
async function fillDate(
    group: Locator,
    day: string,
    month: string,
    year: string
): Promise<void> {
    await group.getByLabel('Day').fill(day);
    await group.getByLabel('Month').fill(month);
    await group.getByLabel('Year').fill(year);
}

// How to answer each type of question, and how the answer is shown on the
// check answers page
const answers: Record<
    string,
    { answer: (page: Page, question: string) => Promise<void>; shown: string }
> = {
    address: {
        answer: async (page) => {
            await page.getByLabel('Address Line 1').fill('1 Test Street');
            await page.getByLabel('Address line 2 (optional)').fill('Flat 2');
            await page.getByLabel('Town or city').fill('London');
            await page.getByLabel('County (optional)').fill('Greater London');
            await page.getByLabel('Postcode').fill('SW1A 1AA');
        },
        shown: '1 Test Street Flat 2 London Greater London SW1A 1AA',
    },
    bank_details: {
        answer: async (page) => {
            await page.getByLabel('Name on the account').fill('Test Name');
            await page.getByLabel('Sort code').fill('12-34-56');
            await page.getByLabel('Account number').fill('12345678');
            await page
                .getByLabel('Building society roll number (if you have one)')
                .fill('ABC-123');
        },
        shown: 'Test Name 12-34-56 12345678 ABC-123',
    },
    branching_choice: {
        answer: async (page) => {
            await page.getByRole('radio', { name: 'Yes' }).check();
        },
        shown: 'Yes',
    },
    country: {
        answer: async (page, question) => {
            await page
                .getByRole('combobox', { name: question })
                .selectOption('France');
        },
        shown: 'France',
    },
    date: {
        answer: async (page, question) => {
            await fillDate(
                page.getByRole('group', { name: question }),
                '1',
                '2',
                '2020'
            );
        },
        shown: '1 February 2020',
    },
    date_of_birth: {
        answer: async (page, question) => {
            await fillDate(
                page.getByRole('group', { name: question }),
                '31',
                '12',
                '1990'
            );
        },
        shown: '31 December 1990',
    },
    email: {
        answer: async (page, question) => {
            await page.getByLabel(question).fill('test@example.com');
        },
        shown: 'test@example.com',
    },
    emergency_contact_details: {
        answer: async (page) => {
            await page.getByLabel('Full name').fill('Contact Name');
            await page.getByLabel('Relationship').fill('Friend');
            await page
                .getByLabel('Phone number', { exact: true })
                .fill('07700900123');
            await page
                .getByLabel('Alternative phone number')
                .fill('07700900456');
        },
        shown: 'Contact Name Friend 07700900123 07700900456',
    },
    file_upload: {
        // The enhanced file upload labels its button, so set the file directly
        answer: async (page) => {
            await page.locator('main input[type="file"]').setInputFiles({
                buffer: Buffer.from('test'),
                mimeType: 'text/plain',
                name: 'evidence.txt',
            });
        },
        shown: 'evidence.txt',
    },
    gbp_currency_amount: {
        answer: async (page, question) => {
            await page.getByLabel(question).fill('100');
        },
        shown: '£100',
    },
    multiple_choice: {
        answer: async (page) => {
            await page.getByRole('checkbox', { name: 'Red' }).check();
            await page.getByRole('checkbox', { name: 'Blue' }).check();
        },
        shown: 'Red and Blue',
    },
    name: {
        answer: async (page, question) => {
            await page.getByLabel(question).fill('Test Person');
        },
        shown: 'Test Person',
    },
    national_insurance_number: {
        answer: async (page, question) => {
            await page.getByLabel(question).fill('QQ123456C');
        },
        shown: 'QQ123456C',
    },
    nationality: {
        answer: async (page, question) => {
            await page
                .getByRole('combobox', { name: question })
                .selectOption('French');
        },
        shown: 'French',
    },
    passport_information: {
        answer: async (page) => {
            await page.getByLabel('Passport Number').fill('AB1234567');
            await page
                .getByRole('combobox', { name: 'Country of issue' })
                .selectOption('France');
            await fillDate(
                page.getByRole('group', { name: 'Issue Date' }),
                '1',
                '2',
                '2020'
            );
            await fillDate(
                page.getByRole('group', { name: 'Expiry Date' }),
                '1',
                '2',
                '2030'
            );
            await page
                .getByRole('combobox', { name: 'Nationality' })
                .selectOption('French');
        },
        shown: 'AB1234567 France Issued on 1 February 2020 Expires on 1 February 2030 French',
    },
    phone_number: {
        answer: async (page, question) => {
            await page.getByLabel(question).fill('07700900123');
        },
        shown: '07700900123',
    },
    single_choice: {
        answer: async (page) => {
            await page.getByRole('radio', { name: 'Green' }).check();
        },
        shown: 'Green',
    },
    tax_code: {
        answer: async (page, question) => {
            await page.getByLabel(question).fill('1257L');
        },
        shown: '1257L',
    },
    text: {
        answer: async (page, question) => {
            await page.getByLabel(question).fill('Some text');
        },
        shown: 'Some text',
    },
    text_area: {
        answer: async (page, question) => {
            await page.getByLabel(question).fill('Some longer text');
        },
        shown: 'Some longer text',
    },
    vat_registration_number: {
        answer: async (page, question) => {
            await page.getByLabel(question).fill('GB123456789');
        },
        shown: 'GB123456789',
    },
};

test.beforeEach(async () => {
    await resetDatabase();
    await storeAllTestData();
});

test.afterAll(async () => {
    await disconnectPlaywrightDb();
});

test('every answer type can be answered and is shown on the check answers page', async ({
    page,
}) => {
    const questions = prototypeData5.json.questions;
    await page.goto(`${prototypeUrl}/start`);
    await page.getByRole('button', { name: 'Start now' }).click();

    // Answer each question in turn
    for (const [index, question] of questions.entries()) {
        await page.waitForURL(`${prototypeUrl}/question-${String(index + 1)}`);
        await expect(
            page.getByRole('heading', {
                level: 1,
                name: question.question_text,
            })
        ).toBeVisible();
        await answers[question.answer_type].answer(
            page,
            question.question_text
        );
        await page.getByRole('button', { name: 'Continue' }).click();
    }

    // Check every answer is shown on the check answers page
    await page.waitForURL(`${prototypeUrl}/check-answers`);
    for (const question of questions) {
        await expect(
            checkAnswersRow(page, question.question_text).locator(
                '.govuk-summary-list__value'
            )
        ).toHaveText(answers[question.answer_type].shown);
    }
});

test('every question page shows the saved answer when going back to it', async ({
    page,
}) => {
    const questions = prototypeData5.json.questions;
    await page.goto(`${prototypeUrl}/start`);
    await page.getByRole('button', { name: 'Start now' }).click();
    for (const question of questions) {
        await answers[question.answer_type].answer(
            page,
            question.question_text
        );
        await page.getByRole('button', { name: 'Continue' }).click();
    }
    await page.waitForURL(`${prototypeUrl}/check-answers`);

    // Each Change link opens the question with the answer filled in
    for (const [index, question] of questions.entries()) {
        if (question.answer_type === 'file_upload') {
            // Browsers never fill in file inputs
            continue;
        }
        await page.goto(`${prototypeUrl}/check-answers`);
        await checkAnswersRow(page, question.question_text)
            .getByRole('link', { name: /^Change/ })
            .click();
        await page.waitForURL(
            new RegExp(`${prototypeUrl}/question-${String(index + 1)}`)
        );

        const inputs = page.locator(
            'main input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]), main textarea, main select'
        );
        for (const input of await inputs.all()) {
            await expect(input).not.toHaveValue('');
            await expect(input).not.toHaveValue('choose');
            await expect(input).not.toHaveValue(/data\[/);
        }
        await expect(
            page.locator(
                'main input[type="checkbox"]:checked, main input[type="radio"]:checked'
            )
        ).toHaveCount(
            question.answer_type === 'multiple_choice'
                ? 2
                : ['branching_choice', 'single_choice'].includes(
                        question.answer_type
                    )
                  ? 1
                  : 0
        );
    }
});
