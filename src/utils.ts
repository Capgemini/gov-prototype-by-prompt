import { Request, Response } from 'express';
import {
    ValidationError as ExpressValidationError,
    validationResult,
} from 'express-validator';
import format from 'html-format';
import { ValidationError, Validator, ValidatorResultError } from 'jsonschema';
import fs from 'node:fs';
import sanitizeHtml from 'sanitize-html';

import commonPasswords from '../data/valid-common-passwords.json';
import { EnvironmentVariables, JsonSchema, TemplateData } from './types';
import { envVarSchema } from './validationSchemas/env';

/**
 * Formats an HTML string to be more readable.
 * @param {string} html The HTML string to be formatted.
 * @returns {string} The formatted HTML string.
 */
export function formatHtml(html: string): string {
    return format(html, '  ', 999999);
}

/**
 * Generate pagination objects for the GOV.UK pagination component.
 * See https://design-system.service.gov.uk/components/pagination/.
 * @param {number} page The current page, starting from 1.
 * @param {number} perPage The number of items per page.
 * @param {number} totalPages The total number of pages available.
 * @param {string} baseUrl The base URL to use for pagination links.
 * @returns {object} An object containing previous and next pagination links and items.
 */
export function generatePagination(
    page: number,
    perPage: number,
    totalPages: number,
    baseUrl: string
): {
    paginationItems: object[];
    paginationNextHref: string;
    paginationPreviousHref: string;
} {
    const paginationPreviousHref =
        page > 1
            ? `${baseUrl}&page=${String(page - 1)}&perPage=${String(perPage)}`
            : '';
    const paginationNextHref =
        page < totalPages
            ? `${baseUrl}&page=${String(page + 1)}&perPage=${String(perPage)}`
            : '';
    let paginationItems: object[];
    if (totalPages <= 5) {
        // Show all pages if total pages are 5 or less
        paginationItems = Array.from({ length: totalPages }, (_, i) => ({
            current: i + 1 === page,
            href: `${baseUrl}&page=${String(i + 1)}&perPage=${String(perPage)}`,
            number: i + 1,
        }));
    } else {
        // Otherwise show first, last, and current page with ellipsis
        paginationItems = [
            {
                current: page === 1,
                href: `${baseUrl}&page=1&perPage=${String(perPage)}`,
                number: 1,
            },
            ...(page > 3 ? [{ ellipsis: true }] : []),
            ...(page > 2
                ? [
                      {
                          current: false,
                          href: `${baseUrl}&page=${String(
                              page - 1
                          )}&perPage=${String(perPage)}`,
                          number: page - 1,
                      },
                  ]
                : []),
            ...(page > 1 && page < totalPages
                ? [
                      {
                          current: true,
                          href: `${baseUrl}&page=${String(page)}&perPage=${String(perPage)}`,
                          number: page,
                      },
                  ]
                : []),
            ...(page < totalPages - 1
                ? [
                      {
                          current: false,
                          href: `${baseUrl}&page=${String(
                              page + 1
                          )}&perPage=${String(perPage)}`,
                          number: page + 1,
                      },
                  ]
                : []),
            ...(totalPages - page > 2 ? [{ ellipsis: true }] : []),
            {
                current: page === totalPages,
                href: `${baseUrl}&page=${String(totalPages)}&perPage=${String(perPage)}`,
                number: totalPages,
            },
        ];
    }
    return {
        paginationItems,
        paginationNextHref,
        paginationPreviousHref,
    };
}

/**
 * Converts a given string into a slug format with letters, numbers, and dashes only.
 * @param {string} input The input string to be converted into a slug.
 * @returns {string} A slugified version of the input string.
 */
export function generateSlug(input: string): string {
    return input
        .toLowerCase() // Convert to lowercase
        .replace(/[^a-zA-Z0-9]+/g, '-') // Replace non-letters with dashes
        .replace(/-+/g, '-') // Collapse multiple dashes into one
        .replace(/(^-)|(-$)/g, ''); // Remove leading/trailing dashes
}

/**
 * Returns the content type for a given file based on its extension.
 * @param {string} file The filename to determine the content type for.
 * @returns {string} The content type for the file.
 */
export function getContentType(file: string): string {
    if (file.endsWith('.css')) {
        return 'text/css';
    } else if (file.endsWith('.js')) {
        return 'application/javascript';
    } else if (file.endsWith('.js.map') || file.endsWith('.css.map')) {
        return 'application/json';
    }
    return 'text/plain';
}

export function getEnvironmentVariables(): EnvironmentVariables {
    return envVarSchema.parse(process.env);
}

/**
 * Prepare the JSON schema for validation by removing 'null' types
 * and updating the required fields recursively.
 * Also remove properties that the AI uses but the user does not input.
 * This is only used to validate the JSON input from the user, not from the LLM.
 * The schema is cloned to avoid modifying the original.
 * @param {JsonSchema} formSchema The JSON schema to prepare for validation.
 * @param {boolean} removeAIProperties Whether to remove AI-specific properties that are not part of user input. Defaults to true.
 * @returns {JsonSchema} The modified JSON schema with 'null' types removed and required fields updated.
 */
export function getFormSchemaForJsonInputValidation(
    formSchema: JsonSchema,
    removeAIProperties = true
): JsonSchema {
    // Create a clone of the schema to avoid modifying the original
    formSchema = structuredClone(formSchema);

    // Recursively update the schema to remove 'null' types, update required fields, and move examples to description
    formSchema = updateJsonSchemaFields(formSchema);

    // Remove AI-specific properties that are not part of user input
    if (removeAIProperties) {
        delete formSchema.properties?.changes_made;
        delete formSchema.properties?.explanation;
        delete formSchema.properties?.suggestions;
    }

    return formSchema;
}

/**
 * Create a jsonschema ValidationError instance from plain field values.
 * @param {Pick<ValidationError, 'argument' | 'instance' | 'message' | 'name' | 'path' | 'property' | 'schema' | 'stack'>} fields the error fields.
 * @returns {ValidationError} a ValidationError instance with the given fields.
 */
function createValidationError(
    fields: Pick<
        ValidationError,
        | 'argument'
        | 'instance'
        | 'message'
        | 'name'
        | 'path'
        | 'property'
        | 'schema'
        | 'stack'
    >
): ValidationError {
    return Object.assign(new ValidationError(), fields);
}

/**
 * Get the version of the HMRC frontend assets.
 * This reads the VERSION.txt file from the HMRC frontend package.
 * If the file does not exist, it throws an error.
 * @returns {string} The version of the HMRC frontend assets.
 */
let cachedHmrcAssetsVersion: null | string = null;
export function getHmrcAssetsVersion(): string {
    if (cachedHmrcAssetsVersion !== null) {
        return cachedHmrcAssetsVersion;
    }
    const versionFilePath = 'node_modules/hmrc-frontend/hmrc/VERSION.txt';
    if (fs.existsSync(versionFilePath)) {
        cachedHmrcAssetsVersion = fs
            .readFileSync(versionFilePath, 'utf8')
            .trim();
        return cachedHmrcAssetsVersion;
    }
    throw new Error('HMRC frontend assets version file not found');
}

export function handleValidationErrors(req: Request, res: Response): boolean {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        const errorArray = errors.array();
        let errorMessage: string;

        // Use the validation error message if there's only one or they're all the same
        if (
            errorArray.length === 1 ||
            errorArray.every((err) => err.msg === errorArray[0].msg)
        ) {
            errorMessage = errorArray[0].msg as string;
        } else {
            errorMessage = 'Resolve the errors and try again.';
        }

        res.status(400).json({
            errors: errorArray,
            message: errorMessage,
        });
        return true;
    }
    return false;
}

/**
 * Whether a request was made by a script (e.g. fetch), so should get a JSON
 * response rather than an HTML page. Sec-Fetch-Dest isn't always sent (e.g. by
 * older browsers, or over plain HTTP on non-localhost origins), so when it is
 * missing, also treat requests that sent the X-CSRF-Token header (only our
 * scripts do this), XHR requests, and requests with a JSON body or that prefer
 * JSON as script requests.
 * @param {Request} req The request.
 * @returns {boolean} True if the request was made by a script.
 */
export function isScriptRequest(req: Request): boolean {
    const secFetchDest = req.header('sec-fetch-dest');
    if (secFetchDest !== undefined) return secFetchDest === 'empty';
    return (
        req.header('x-csrf-token') !== undefined ||
        req.xhr ||
        req.is('application/json') === 'application/json' ||
        req.accepts(['html', 'json']) === 'json'
    );
}

/**
 * Prepare a user-friendly error message for JSON parsing and validation errors.
 * @param {Error} error The error object to prepare the message from.
 * @returns {string} A user-friendly error message.
 */
export function prepareJsonValidationErrorMessage(error: Error): string {
    let errorMessage = `An unexpected error occurred: ${error}`;
    if (error instanceof SyntaxError) {
        errorMessage = `The JSON did not parse correctly.<br>${error.message}`;
    } else if (error instanceof ValidatorResultError) {
        const validationErrors = error.errors as unknown as ValidationError[];
        const validationMessages = validationErrors
            .map((e) => {
                // Increment all numbers in square brackets by 1
                let property = e.property.startsWith('instance.')
                    ? e.property.slice('instance.'.length)
                    : e.property;
                property = property.replace(
                    /\[(\d+)\]/g,
                    (_, n) => `[${String(Number(n) + 1)}]`
                );
                return `<strong>${property}</strong>: ${e.message}`;
            })
            .join('</li><li>');
        errorMessage = `The JSON did not validate against the schema.<br><ul><li>${validationMessages}</li></ul>`;
    }
    return errorMessage;
}

/**
 * Prepare the JSON schema for validation.
 * Recursively remove 'null' types and move examples to description
 * @param {JsonSchema} formSchema The JSON schema to prepare for validation.
 * @returns {JsonSchema} The modified JSON schema.
 */
export function updateJsonSchemaFields(formSchema: JsonSchema): JsonSchema {
    for (const key in formSchema.properties) {
        const property = formSchema.properties[key];

        // If the property type is an array and includes 'null',
        // remove 'null' from the type array and update the required fields.
        if (Array.isArray(property.type) && property.type.includes('null')) {
            property.type = property.type.filter(
                (type: string) => type !== 'null'
            );
            if (Array.isArray(formSchema.required)) {
                formSchema.required = formSchema.required.filter(
                    (requiredField: string) => requiredField !== key
                );
            }
        }

        // Move the examples to description if examples exist
        if (property.examples && property.examples.length > 0) {
            const examplesText =
                property.examples.length === 1
                    ? `For example, '${property.examples[0]}'.`
                    : `For example, ${property.examples
                          .map((example: string) => `'${example}'`)
                          .join(' or ')}.`;
            property.description = property.description
                ? property.description + ' ' + examplesText
                : examplesText;
            delete property.examples;
        }

        // If the property has a type of 'object',
        // recursively call this function to prepare nested schemas.
        if (property.items?.type === 'object') {
            property.items = updateJsonSchemaFields(property.items);
        }
    }
    return formSchema;
}

/**
 * Validates password and retyped password against accepted criteria.
 * @param {string} password1 The password to be validated.
 * @param {string} password1 The password retyped for confirmation.
 * @returns {Partial<ExpressValidationError>[]} Array of errors that may be generated when validating password.
 */
export function validatePasswords(
    password1: string,
    password2?: string
): Partial<ExpressValidationError>[] {
    const errors: Partial<ExpressValidationError>[] = [];

    if (password1 !== password2) {
        errors.push(
            { msg: 'The passwords must match', path: 'password1' },
            { msg: 'The passwords must match', path: 'password2' }
        );
    } else if (password1.length < 12) {
        errors.push(
            {
                msg: 'The password must be at least 12 characters long',
                path: 'password1',
            },
            {
                msg: 'The password must be at least 12 characters long',
                path: 'password2',
            }
        );
    } else if (!/(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z\d])/.test(password1)) {
        errors.push(
            {
                msg: 'The password must contain at least one letter, one number, and one symbol',
                path: 'password1',
            },
            {
                msg: 'The password must contain at least one letter, one number, and one symbol',
                path: 'password2',
            }
        );
    } else if (commonPasswords.passwords.includes(password1)) {
        errors.push(
            {
                msg: 'This password is too common',
                path: 'password1',
            },
            {
                msg: 'This password is too common',
                path: 'password2',
            }
        );
    }
    return errors;
}

/**
 * Validate the response text against the provided schema.
 * It parses the JSON, validates it, and removes any null values.
 * @param {string} responseText The JSON string to validate.
 * @param {object} schema The JSON schema to validate against.
 * @returns {TemplateData} The validated and cleaned TemplateData object.
 */
export function validateTemplateDataText(
    responseText: string,
    schema: object
): TemplateData {
    // Parse the JSON
    let templateData = JSON.parse(responseText) as TemplateData;

    // Validate the JSON against the schema
    const v = new Validator();
    v.validate(templateData, schema, {
        required: true,
        throwAll: true,
    });

    // Parse the JSON and transform null values to undefined
    templateData = JSON.parse(responseText, (key, value) => {
        // eslint-disable-next-line @typescript-eslint/no-unsafe-return
        return value ?? undefined;
    }) as TemplateData;

    // Strip any HTML tags from the generated content to prevent HTML/script
    // injection into prototypes, without affecting Markdown or other text
    templateData = stripHtmlDeep(templateData);

    // Some models add empty trailing questions (e.g. a blank "submit" question).
    // Remove them and point anything that referenced them to the end of the form.
    removeBlankTrailingQuestions(templateData);

    // Collate further validation errors
    const validationErrors: ValidationError[] = [];

    for (const [index, question] of templateData.questions.entries()) {
        // Remove extra properties if not applicable
        if (question.answer_type !== 'date_of_birth') {
            delete question.date_of_birth_minimum_age;
            delete question.date_of_birth_maximum_age;
        }
        if (
            question.answer_type !== 'multiple_choice' &&
            question.answer_type !== 'single_choice'
        ) {
            delete question.options;
        }
        if (
            question.detailed_explanation ||
            [
                'address',
                'bank_details',
                'date',
                'date_of_birth',
                'emergency_contact_details',
                'passport_information',
            ].includes(question.answer_type)
        ) {
            delete question.hint_text;
        }
        if (question.answer_type === 'branching_choice') {
            delete question.next_question_value;
        } else {
            delete question.options_branching;
        }
        if (question.required) {
            question.required_error_text =
                question.required_error_text ??
                'Answer this question to continue';
        } else {
            delete question.required_error_text;
        }

        // Make sure questions with options have at least one option
        if (
            ((question.answer_type === 'multiple_choice' ||
                question.answer_type === 'single_choice') &&
                (!question.options || question.options.length === 0)) ||
            (question.answer_type === 'branching_choice' &&
                (!question.options_branching ||
                    question.options_branching.length === 0))
        ) {
            validationErrors.push(
                createValidationError({
                    argument: undefined,
                    instance: question,
                    message: `must have at least one ${question.answer_type} option`,
                    name: 'required',
                    path: ['questions', index],
                    property: `instance.questions[${String(index)}]`,
                    schema: {},
                    stack: `instance.questions[${String(index)}] must have at least one ${question.answer_type} option`,
                })
            );
        }

        // Get the valid values for next_question_value
        const validNextQuestionValues = new Set<number>([
            -1,
            ...Array.from(
                { length: templateData.questions.length - index - 1 },
                (_, i) => index + 2 + i
            ),
        ]);

        // If there's only one valid value for next_question_value, set it automatically
        if (validNextQuestionValues.size === 1) {
            const validValue = Array.from(validNextQuestionValues)[0];
            if (question.answer_type === 'branching_choice') {
                for (const option of question.options_branching ?? []) {
                    option.next_question_value = validValue;
                }
            } else {
                question.next_question_value = validValue;
            }
        }

        // Throw an error if the next_question_value for non-branching questions is invalid
        if (
            question.answer_type !== 'branching_choice' &&
            (question.next_question_value === undefined ||
                !validNextQuestionValues.has(question.next_question_value))
        ) {
            validationErrors.push(
                createValidationError({
                    argument: undefined,
                    instance: question,
                    message: `must be one of ${Array.from(
                        validNextQuestionValues
                    ).join(', ')}, not ${String(question.next_question_value)}`,
                    name: 'invalid',
                    path: ['questions', index],
                    property: `instance.questions[${String(index)}].next_question_value`,
                    schema: {},
                    stack: `instance.questions[${String(index)}].next_question_value must be one of ${Array.from(
                        validNextQuestionValues
                    ).join(', ')}, not ${String(question.next_question_value)}`,
                })
            );
        }

        // Throw an error if the next_question_value for branching questions is invalid
        if (question.answer_type === 'branching_choice') {
            for (const [optionIndex, option] of (
                question.options_branching ?? []
            ).entries()) {
                if (!validNextQuestionValues.has(option.next_question_value)) {
                    validationErrors.push(
                        createValidationError({
                            argument: undefined,
                            instance: option,
                            message: `must be one of ${Array.from(
                                validNextQuestionValues
                            ).join(
                                ', '
                            )}, not ${String(option.next_question_value)}`,
                            name: 'invalid',
                            path: [
                                'questions',
                                index,
                                'options_branching',
                                optionIndex,
                            ],
                            property: `instance.questions[${String(index)}].options_branching[${String(optionIndex)}]`,
                            schema: {},
                            stack: `instance.questions[${String(index)}].options_branching[${String(optionIndex)}] must be one of ${Array.from(
                                validNextQuestionValues
                            ).join(
                                ', '
                            )}, not ${String(option.next_question_value)}`,
                        })
                    );
                }
            }
        }
    }

    // If there are validation errors, throw them
    if (validationErrors.length > 0) {
        // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
        throw new ValidatorResultError({
            errors: validationErrors,
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
        } as any);
    }

    return templateData;
}

/**
 * Decode the HTML entities sanitize-html introduces for bare '&', '<', '>',
 * '"' and "'" characters, so plain text and Markdown syntax round-trip
 * unchanged instead of being left double-encoded.
 * @param {string} text The sanitised text to decode entities in.
 * @returns {string} The text with basic HTML entities decoded.
 */
function decodeBasicHtmlEntities(text: string): string {
    return text
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&amp;/g, '&');
}

/**
 * Remove trailing questions that have no question text (in place), keeping at
 * least one question. Any next_question_value that pointed at a removed
 * question is changed to -1 (end of the form).
 * @param {TemplateData} templateData The template data to clean.
 */
function removeBlankTrailingQuestions(templateData: TemplateData): void {
    const { questions } = templateData;
    const originalLength = questions.length;
    while (
        questions.length > 1 &&
        // question_text may be missing at runtime, as the model output is untrusted
        // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
        (questions[questions.length - 1].question_text ?? 'x').trim() === ''
    ) {
        questions.pop();
    }
    if (questions.length === originalLength) return;
    for (const question of questions) {
        if (
            question.next_question_value !== undefined &&
            question.next_question_value > questions.length
        ) {
            question.next_question_value = -1;
        }
        for (const option of question.options_branching ?? []) {
            if (option.next_question_value > questions.length) {
                option.next_question_value = -1;
            }
        }
    }
}

/**
 * Recursively strip HTML tags from every string value in an object or array,
 * leaving Markdown syntax and other plain text content untouched.
 * @param {T} value The value to strip HTML tags from.
 * @returns {T} The value with HTML tags stripped from any nested strings.
 */
function stripHtmlDeep<T>(value: T): T {
    if (typeof value === 'string') {
        return stripHtmlFromString(value) as unknown as T;
    }
    if (Array.isArray(value)) {
        return value.map((item: unknown) =>
            stripHtmlDeep(item)
        ) as unknown as T;
    }
    if (value !== null && typeof value === 'object') {
        for (const key of Object.keys(value)) {
            (value as Record<string, unknown>)[key] = stripHtmlDeep(
                (value as Record<string, unknown>)[key]
            );
        }
        return value;
    }
    return value;
}

/**
 * Remove HTML tags from a string using sanitize-html, then decode the HTML
 * entities sanitize-html introduces for bare characters, so plain text and
 * Markdown syntax round-trip unchanged. If the text was entity-encoded
 * markup (e.g. '&lt;script&gt;'), decoding it would reconstruct a real tag,
 * so decoding is only applied when re-sanitising the decoded text is a
 * no-op; otherwise the safely-escaped sanitised text is kept as-is.
 * @param {string} text The text to strip HTML tags from.
 * @returns {string} The text with HTML tags removed.
 */
function stripHtmlFromString(text: string): string {
    const sanitizeHtmlOptions: sanitizeHtml.IOptions = {
        allowedAttributes: {},
        allowedTags: [],
    };

    const sanitised = sanitizeHtml(text, sanitizeHtmlOptions);
    const decoded = decodeBasicHtmlEntities(sanitised);
    const isSafeToDecode =
        decodeBasicHtmlEntities(sanitizeHtml(decoded, sanitizeHtmlOptions)) ===
        decoded;
    return isSafeToDecode ? decoded : sanitised;
}
