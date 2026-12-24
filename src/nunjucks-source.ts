/**
 * Helpers for writing prototype data into generated Nunjucks templates.
 *
 * Prototype data comes from users and the LLM, so it must only ever be written
 * into a template as a string literal, never as template code. Otherwise text
 * such as "{{ ... }}" in a question would run on the server.
 */

/**
 * A Nunjucks expression written by the app, which is output as code rather
 * than as a string.
 */
export class NunjucksExpression {
    constructor(readonly code: string) {}
}

/**
 * Mark code written by the app as a Nunjucks expression. Never pass prototype
 * data to this: use nunjucksString() for that inside the code.
 * @param {string} code The Nunjucks expression
 * @returns {NunjucksExpression} The marked expression
 */
export function nunjucksExpression(code: string): NunjucksExpression {
    return new NunjucksExpression(code);
}

/**
 * Write text as a Nunjucks string literal, escaping anything that would end the
 * string early.
 * @param {string} text The text to write
 * @param {string} quote The quote character to use
 * @returns {string} The Nunjucks string literal
 */
export function nunjucksString(text: string, quote: "'" | '"' = '"'): string {
    const escaped = text
        .replaceAll('\\', '\\\\')
        .replaceAll(quote, `\\${quote}`)
        .replaceAll('\n', '\\n')
        .replaceAll('\r', '\\r');
    return `${quote}${escaped}${quote}`;
}

/**
 * Write text as Nunjucks that outputs it in the page, HTML-escaped.
 * @param {string} text The text to output
 * @returns {string} The Nunjucks output tag
 */
export function nunjucksText(text: string): string {
    return `{{ ${nunjucksString(text)} }}`;
}
