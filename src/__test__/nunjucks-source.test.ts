import path from 'node:path';
import nunjucks from 'nunjucks';

import {
    arrayOrStringIncludes,
    convertToGovukMarkdown,
    formatList,
    govukDate,
    isArray,
    isoDateFromDateInput,
} from '../filters';
import {
    generateBasePage,
    generateCheckAnswersPage,
    generateConfirmationPage,
    generateQuestionPage,
    generateStartPage,
} from '../form-generator';
import {
    nunjucksExpression,
    nunjucksString,
    nunjucksText,
} from '../nunjucks-source';
import { TemplateData, TemplateField } from '../types';

// marked is ESM-only, so return the markdown text unchanged
jest.mock('marked', () => ({
    marked: { parse: (text: string) => text, use: jest.fn() },
}));

// Text that runs as template code, or breaks out of a string, if it is not
// escaped properly
const injection = `X{{ 7 * 7 }}\\'"{% if true %}`;

const rootDir = path.join(__dirname, '../..');
const env = new nunjucks.Environment(
    new nunjucks.FileSystemLoader([
        path.join(rootDir, 'node_modules/hmrc-frontend/'),
        path.join(rootDir, 'node_modules/govuk-frontend/dist/'),
        path.join(rootDir, 'views/'),
    ]),
    { autoescape: true }
);
env.addFilter('govukDate', govukDate);
env.addFilter('isoDateFromDateInput', isoDateFromDateInput);
env.addFilter('govukMarkdown', convertToGovukMarkdown);
env.addFilter('formatList', formatList);
env.addFilter('includes', arrayOrStringIncludes);
env.addFilter('isArray', isArray);

describe('nunjucksString', () => {
    it.each([
        'plain text',
        injection,
        'back\\slash at the end\\',
        'line one\nline two\r\n',
        '}} %} #}',
    ])('renders %j as the same text', (text) => {
        expect(env.renderString(`{{ ${nunjucksString(text)} }}`, {})).toBe(
            env.renderString('{{ text }}', { text })
        );
    });

    it('can use single quotes', () => {
        expect(nunjucksString(`it's`, "'")).toBe(`'it\\'s'`);
        expect(
            env.renderString(`{{ ${nunjucksString(injection, "'")} }}`, {})
        ).toBe(env.renderString('{{ text }}', { text: injection }));
    });
});

describe('nunjucksText', () => {
    it('outputs the text HTML-escaped', () => {
        expect(env.renderString(nunjucksText('<b>{{ 7 * 7 }}</b>'), {})).toBe(
            '&lt;b&gt;{{ 7 * 7 }}&lt;/b&gt;'
        );
    });
});

describe('nunjucksExpression', () => {
    it('keeps the code', () => {
        expect(nunjucksExpression("data['question-1']").code).toBe(
            "data['question-1']"
        );
    });
});

describe('generated prototype pages', () => {
    const urlPrefix = 'prototype/test';
    const question = (
        answerType: string,
        extra: Partial<TemplateField> = {}
    ): TemplateField => ({
        answer_type: answerType,
        detailed_explanation: {
            explanation_text: injection,
            question_title: injection,
        },
        hint_text: injection,
        next_question_value: -1,
        question_text: injection,
        required: true,
        required_error_text: injection,
        ...extra,
    });
    const answerTypes = [
        'address',
        'bank_details',
        'country',
        'date',
        'date_of_birth',
        'email',
        'emergency_contact_details',
        'file_upload',
        'gbp_currency_amount',
        'name',
        'national_insurance_number',
        'nationality',
        'passport_information',
        'phone_number',
        'tax_code',
        'text',
        'text_area',
        'vat_registration_number',
    ];
    const templateData: TemplateData = {
        before_you_start: injection,
        description: injection,
        duration: 5,
        form_type: injection,
        questions: [
            ...answerTypes.map((answerType) => question(answerType)),
            question('single_choice', { options: [injection, 'Other'] }),
            question('multiple_choice', { options: [injection, 'Other'] }),
            question('branching_choice', {
                next_question_value: undefined,
                options_branching: [
                    { next_question_value: -1, text_value: injection },
                    { next_question_value: -1, text_value: 'Other' },
                ],
            }),
        ],
        show_progress_indicators: true,
        title: injection,
        what_happens_next: injection,
    };
    const render = (page: string) =>
        env.renderString(
            page.replace(
                '{% extends "form-base.njk" %}',
                generateBasePage('/assets', 'GOV.UK', true)
            ),
            { csrfToken: 'token', data: {} }
        );

    const pages: [string, () => string][] = [
        ['start', () => generateStartPage(templateData, urlPrefix)],
        ...templateData.questions.map(
            (field, index): [string, () => string] => [
                `${field.answer_type} question`,
                () =>
                    generateQuestionPage(templateData, urlPrefix, index, true),
            ]
        ),
        [
            'check answers',
            () =>
                generateCheckAnswersPage(
                    templateData,
                    urlPrefix,
                    undefined,
                    true
                ),
        ],
        ['confirmation', () => generateConfirmationPage(templateData)],
    ];

    it.each(pages)(
        '%s page does not run prototype data as code',
        (_, generate) => {
            const html = render(generate());

            expect(html).not.toContain('X49');
            expect(html).toContain('X{{ 7 * 7 }}');
        }
    );
});
