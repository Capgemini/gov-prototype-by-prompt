/**
 * Client-side validation for the generated prototype forms.
 *
 * This file is compiled to `public/js/form.js` with `npm run build:client`.
 * Do not edit the compiled file by hand.
 */

const ERROR_MESSAGE_SELECTOR = '.govuk-error-message';
const FORM_GROUP_SELECTOR = '.govuk-form-group';

function addAllErrorClasses(errorMessage: string | undefined) {
    if (errorMessage === undefined) return;
    for (const el of document.querySelectorAll<HTMLElement>(
        ERROR_MESSAGE_SELECTOR
    )) {
        showErrorMessage(el, errorMessage);
    }
    for (const el of document.querySelectorAll(FORM_GROUP_SELECTOR)) {
        el.classList.add('govuk-form-group--error');
    }
    for (const el of document.querySelectorAll('.govuk-select')) {
        el.classList.add('govuk-select--error');
    }
    for (const el of document.querySelectorAll('.govuk-input')) {
        el.classList.add('govuk-input--error');
    }
    for (const el of document.querySelectorAll('.govuk-textarea')) {
        el.classList.add('govuk-textarea--error');
    }
}

/**
 * Adds error classes to date input fields.
 * @param {HTMLElement} dateInputGroup the date input group element
 * @param {HTMLInputElement[]} inputs the three date input elements (day, month, year)
 * @param {string} errorMessage the error message to display
 * @returns {void}
 */
function addDateInputErrorClasses(
    dateInputGroup: HTMLElement,
    inputs: HTMLInputElement[],
    errorMessage: string | undefined
) {
    if (!errorMessage) return;

    // Add error classes to each input
    for (const input of inputs) {
        input.classList.add('govuk-input--error');
    }

    // Add and display the error message
    const errorElement =
        dateInputGroup.parentElement?.querySelector<HTMLElement>(
            ERROR_MESSAGE_SELECTOR
        );
    if (errorElement) showErrorMessage(errorElement, errorMessage);

    // Add error class to the form group
    dateInputGroup.parentElement?.parentElement?.classList.add(
        'govuk-form-group--error'
    );
}

function addInputErrorClasses(inputElement: Element, errorMessage: string) {
    const formGroup = inputElement.closest(FORM_GROUP_SELECTOR);
    if (!formGroup) return;

    // Add the error message and display it
    const errorElement = formGroup.querySelector<HTMLElement>(
        ERROR_MESSAGE_SELECTOR
    );
    if (errorElement) showErrorMessage(errorElement, errorMessage);

    // Add error classes to the input and form group
    inputElement.classList.add('govuk-input--error');
    formGroup.classList.add('govuk-form-group--error');
}

function addSelectErrorClasses(
    inputElement: HTMLSelectElement,
    errorMessage: string | undefined
) {
    if (!errorMessage) {
        return;
    }

    const parentElement = inputElement.closest(FORM_GROUP_SELECTOR);
    const errorElement = parentElement?.querySelector<HTMLElement>(
        ERROR_MESSAGE_SELECTOR
    );

    if (errorElement) {
        showErrorMessage(errorElement, errorMessage);
    }

    inputElement.classList.add('govuk-select--error');
    parentElement?.classList.add('govuk-form-group--error');
}

/**
 * Create an empty, hidden error message element.
 * @returns {HTMLParagraphElement} the error message element
 */
function createErrorElement(): HTMLParagraphElement {
    const errorElement = document.createElement('p');
    errorElement.className = 'govuk-error-message';
    errorElement.style.display = 'none';
    return errorElement;
}

function removeAllErrorClasses() {
    for (const el of document.querySelectorAll<HTMLElement>(
        ERROR_MESSAGE_SELECTOR
    )) {
        el.style.display = 'none';
    }
    for (const el of document.querySelectorAll(FORM_GROUP_SELECTOR)) {
        el.classList.remove('govuk-form-group--error');
    }
    for (const el of document.querySelectorAll('.govuk-select')) {
        el.classList.remove('govuk-select--error');
    }
    for (const el of document.querySelectorAll('.govuk-input')) {
        el.classList.remove('govuk-input--error');
    }
    for (const el of document.querySelectorAll('.govuk-textarea')) {
        el.classList.remove('govuk-textarea--error');
    }
}

/**
 * Sanitise text by placing it in a <span>.
 * @param {string} text the text to sanitise
 * @returns {string} the HTML-escaped text
 */
function sanitiseHtml(text: string): string {
    const textElement = document.createElement('span');
    textElement.textContent = text; // escape everything
    return textElement.innerHTML;
}

/**
 * Display an error message in an error message element.
 * @param {HTMLElement} errorElement the error message element
 * @param {string} errorMessage the error message to display
 * @returns {void}
 */
function showErrorMessage(errorElement: HTMLElement, errorMessage: string) {
    errorElement.style.display = '';
    errorElement.innerHTML = `<span class="govuk-visually-hidden">Error:</span> ${sanitiseHtml(errorMessage)}`;
}

/**
 * Validate the date input fields.
 * This checks that the dates are valid and reasonable.
 * This also checks that the date of birth is in the past and meets any minimum or maximum age requirements.
 * @param {HTMLElement} dateInputGroup the date input group element
 * @param {HTMLInputElement} dayInput the day input element
 * @param {HTMLInputElement} monthInput the month input element
 * @param {HTMLInputElement} yearInput the year input element
 * @returns {boolean} true if there are errors, false otherwise
 */
function validateDateInput(
    dateInputGroup: HTMLElement,
    dayInput: HTMLInputElement,
    monthInput: HTMLInputElement,
    yearInput: HTMLInputElement
): boolean {
    const inputs = [dayInput, monthInput, yearInput];
    const data = dateInputGroup.dataset;
    const day = Number.parseInt(dayInput.value);
    const month = Number.parseInt(monthInput.value);
    const year = Number.parseInt(yearInput.value);

    // Check that the date inputs are present, valid numbers, and within a reasonable range
    if (
        dayInput.value.trim() === '' ||
        monthInput.value.trim() === '' ||
        yearInput.value.trim() === '' ||
        Number.isNaN(Number(dayInput.value)) ||
        Number.isNaN(Number(monthInput.value)) ||
        Number.isNaN(Number(yearInput.value)) ||
        day < 1 ||
        day > 31 ||
        month < 1 ||
        month > 12 ||
        year < 1 ||
        year > 9999
    ) {
        addDateInputErrorClasses(dateInputGroup, inputs, data.invalidErrorText);
        return true;
    }

    const inputDate = new Date(year, month - 1, day);

    // Check that the date of birth is in the past
    if (Object.hasOwn(data, 'dateOfBirthErrorText')) {
        const today = new Date();
        today.setHours(0, 0, 0, 0); // Set time to midnight for comparison
        if (inputDate > today) {
            addDateInputErrorClasses(
                dateInputGroup,
                inputs,
                data.dateOfBirthErrorText
            );
            return true;
        }
    }

    // Check that the date of birth is greater than or equal to the minimum age
    if (
        data.dateOfBirthMinimumAge !== undefined &&
        Object.hasOwn(data, 'dateOfBirthMinimumAgeErrorText')
    ) {
        const minimumAge = Number.parseInt(data.dateOfBirthMinimumAge);
        const latestDate = new Date();
        latestDate.setHours(0, 0, 0, 0); // Set time to midnight for comparison
        latestDate.setFullYear(latestDate.getFullYear() - minimumAge);
        // If user DoB is greater than the latest date, show error
        if (inputDate > latestDate) {
            addDateInputErrorClasses(
                dateInputGroup,
                inputs,
                data.dateOfBirthMinimumAgeErrorText
            );
            return true;
        }
    }

    // Check that the date of birth is smaller than or equal to the maximum age
    if (
        data.dateOfBirthMaximumAge !== undefined &&
        Object.hasOwn(data, 'dateOfBirthMaximumAgeErrorText')
    ) {
        const maximumAge = Number.parseInt(data.dateOfBirthMaximumAge);
        const earliestDate = new Date();
        earliestDate.setHours(0, 0, 0, 0);
        earliestDate.setFullYear(earliestDate.getFullYear() - maximumAge - 1); // Subtract one year to ensure the maximum age is inclusive
        // If user DoB is earlier or equal to the earliest date, show error
        if (inputDate <= earliestDate) {
            addDateInputErrorClasses(
                dateInputGroup,
                inputs,
                data.dateOfBirthMaximumAgeErrorText
            );
            return true;
        }
    }
    return false;
}

/**
 * Validate the form on submit.
 * @param {Event} event the submit event
 * @returns {void}
 */
function validateForm(event: Event) {
    let hasErrors = false;

    // Clear all previous error messages
    removeAllErrorClasses();

    // Validate select inputs
    const selects = document.querySelectorAll<HTMLSelectElement>(
        '.govuk-select[data-required-error-text]'
    );
    for (const select of selects) {
        if (select.value === 'choose' || select.value.trim() === '') {
            addSelectErrorClasses(select, select.dataset.requiredErrorText);
            hasErrors = true;
        }
    }

    // Validate radio buttons
    const radioGroup = document.querySelector<HTMLElement>(
        '.govuk-radios[data-required-error-text]'
    );
    if (radioGroup) {
        const radios = document.querySelectorAll<HTMLInputElement>(
            '.govuk-radios__input'
        );
        const radioChecked = [...radios].some((r) => r.checked);
        if (!radioChecked) {
            addAllErrorClasses(radioGroup.dataset.requiredErrorText);
            event.preventDefault();
            return;
        }
    }

    // Validate checkboxes
    const checkboxGroup = document.querySelector<HTMLElement>(
        '.govuk-checkboxes[data-required-error-text]'
    );
    if (checkboxGroup) {
        const checkboxes = document.querySelectorAll<HTMLInputElement>(
            '.govuk-checkboxes__input'
        );
        const checkboxChecked = [...checkboxes].some((r) => r.checked);
        if (!checkboxChecked) {
            addAllErrorClasses(checkboxGroup.dataset.requiredErrorText);
            event.preventDefault();
            return;
        }
    }

    // Validate date inputs
    const dateInputGroups =
        document.querySelectorAll<HTMLElement>('.govuk-date-input');
    for (const dateInputGroup of dateInputGroups) {
        // Get all the date input fields
        const dayInput = dateInputGroup.querySelector<HTMLInputElement>(
            '.govuk-date-input__input--day'
        );
        const monthInput = dateInputGroup.querySelector<HTMLInputElement>(
            '.govuk-date-input__input--month'
        );
        const yearInput = dateInputGroup.querySelector<HTMLInputElement>(
            '.govuk-date-input__input--year'
        );
        if (!dayInput || !monthInput || !yearInput) continue;

        // If they're required and any are empty, add error classes
        if (
            Object.hasOwn(dateInputGroup.dataset, 'requiredErrorText') &&
            (!dayInput.value.trim() ||
                !monthInput.value.trim() ||
                !yearInput.value.trim())
        ) {
            addDateInputErrorClasses(
                dateInputGroup,
                [dayInput, monthInput, yearInput],
                dateInputGroup.dataset.requiredErrorText
            );

            hasErrors = true;
        }

        // If all date inputs are empty, do not validate further
        if (!(
            dayInput.value.trim() === '' &&
            monthInput.value.trim() === '' &&
            yearInput.value.trim() === ''
        )) {
            hasErrors =
                validateDateInput(
                    dateInputGroup,
                    dayInput,
                    monthInput,
                    yearInput
                ) || hasErrors;
        }
    }

    // Validate text inputs
    for (const textInput of document.querySelectorAll<HTMLInputElement>(
        '.govuk-input'
    )) {
        if (validateTextInput(textInput)) {
            hasErrors = true;
        }
    }

    // For date, text, and select inputs
    if (hasErrors) {
        event.preventDefault();
    }

    // Validate text areas
    const textarea = document.querySelector<HTMLTextAreaElement>(
        '.govuk-textarea[data-required-error-text]'
    );
    if (textarea?.value.trim() === '') {
        addAllErrorClasses(textarea.dataset.requiredErrorText);
        event.preventDefault();
    }

    // Validate file uploads
    const fileUpload = document.querySelector<HTMLInputElement>(
        '.govuk-file-upload[data-required-error-text]'
    );
    if (fileUpload?.value.trim() === '') {
        addAllErrorClasses(fileUpload.dataset.requiredErrorText);
        event.preventDefault();
    }
}

/**
 * Validate the text input field.
 * This checks that it is present if required, and that it matches the expected format for various types of inputs.
 * @param {HTMLInputElement} textInput the text input element
 * @returns {boolean} true if there are errors, false otherwise
 */
function validateTextInput(textInput: HTMLInputElement): boolean {
    const postcodeRegex = /^[a-z]{1,2}\d[a-z\d]?\s*\d[a-z]{2}$/i;
    const sortCodeRegex = /^(?!(?:0{6}|00-00-00))(?:\d{6}|\d\d-\d\d-\d\d)$/;
    const areDigitsRegex = /^\d+$/;
    const buildingSocietyRollRegex = /^[a-zA-Z0-9\-/. ]+$/;
    const passportNumberRegex = /^[A-Z0-9]{6,9}$/;
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const niRegex = /^[A-Z]{2}\d{6}[A-D]$/i;
    const phoneRegex = /^((0|44|\+44|\+44\(0\)|\+440))?(\d){9,10}$/;
    const taxCodeRegex =
        /^(NT|[SC]?(0T|D[0123]|BR|K[1-9]\d{0,5}|[1-9]\d{0,5}[LMNT])( W1| M1| X)?)$/i;
    const vatRegistrationNumberRegex = /^GB\d{9}|^\d{9}$/i;

    const data = textInput.dataset;
    const trimmed = textInput.value.trim();

    // Check if present if required
    if (Object.hasOwn(data, 'requiredErrorText') && trimmed === '') {
        addInputErrorClasses(textInput, data.requiredErrorText ?? '');
        return true;
    } else if (trimmed === '') {
        // If not required, do not validate further
        return false;
    }

    // Each check has a failing condition, and the error text to display
    const attributeError = (name: string, hasError: boolean) =>
        hasError ? textInput.getAttribute(name) : null;
    const errorText =
        // Postcode
        (Object.hasOwn(data, 'properPostcodeErrorText') &&
        !postcodeRegex.test(trimmed)
            ? data.properPostcodeErrorText
            : null) ??
        // Bank Sort Code
        attributeError('invalid-sort-code', !sortCodeRegex.test(trimmed)) ??
        // Bank Account Number format
        attributeError(
            'invalid-account-number',
            !areDigitsRegex.test(trimmed)
        ) ??
        // Bank Account Number length
        attributeError(
            'invalid-account-number-length',
            textInput.value.length < 6 || textInput.value.length > 8
        ) ??
        // Passport Number
        attributeError(
            'invalid-passport-number',
            !passportNumberRegex.test(trimmed)
        ) ??
        // Building Society Roll Number length
        attributeError(
            'invalid-length-building-society-number',
            textInput.value.length >= 18
        ) ??
        // Building Society Roll Number format
        attributeError(
            'invalid-characters-building-society-number',
            !buildingSocietyRollRegex.test(trimmed)
        ) ??
        // Email
        (Object.hasOwn(data, 'emailErrorText') && !emailRegex.test(trimmed)
            ? data.emailErrorText
            : null) ??
        // National Insurance Number
        (Object.hasOwn(data, 'nationalInsuranceNumberErrorText') &&
        !niRegex.test(textInput.value.replaceAll(/\s/g, ''))
            ? data.nationalInsuranceNumberErrorText
            : null) ??
        // Phone Number
        (Object.hasOwn(data, 'phoneNumberErrorText') &&
        !phoneRegex.test(trimmed.replaceAll(/\s/g, ''))
            ? data.phoneNumberErrorText
            : null) ??
        // Tax Code
        (Object.hasOwn(data, 'taxCodeErrorText') && !taxCodeRegex.test(trimmed)
            ? data.taxCodeErrorText
            : null) ??
        // VAT Registration Number
        (Object.hasOwn(data, 'vatRegistrationNumberErrorText') &&
        !vatRegistrationNumberRegex.test(textInput.value.replaceAll(/\s/g, ''))
            ? data.vatRegistrationNumberErrorText
            : null);

    if (typeof errorText !== 'string') return false;
    addInputErrorClasses(textInput, errorText);
    return true;
}

// Validate the form on submit
const form = document.querySelector('form');
if (form) {
    form.addEventListener('submit', validateForm);
}

// Create the error message element for all non-fieldset inputs
for (const labelElement of document.querySelectorAll(
    '.govuk-label:not(.govuk-date-input__label, .govuk-checkboxes__label, .govuk-radios__label)'
)) {
    labelElement.parentNode?.insertBefore(
        createErrorElement(),
        labelElement.nextSibling
    );
}

// Create the error message element for all fieldset inputs (date, checkbox, radio)
for (const labelElement of document.querySelectorAll(
    '.govuk-label.govuk-date-input__label, .govuk-label.govuk-checkboxes__label, .govuk-label.govuk-radios__label'
)) {
    const inputGroup = labelElement.closest(
        '.govuk-date-input, .govuk-checkboxes, .govuk-radios'
    );
    if (inputGroup?.parentNode?.querySelector(ERROR_MESSAGE_SELECTOR)) continue;
    inputGroup?.parentNode?.insertBefore(
        createErrorElement(),
        inputGroup.previousSibling
    );
}

// Mark this file as a module so its declarations are not global
export {};
