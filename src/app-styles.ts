import path from 'node:path';
import * as sass from 'sass';

let compiledCss: string | undefined;

/**
 * Compile the app's own GOV.UK Frontend stylesheet (styles/govuk-app.scss).
 *
 * This is GOV.UK Frontend rebuilt with the Capgemini palette. It is used by the
 * app only (views/template.njk), never by live prototypes or the ZIP download,
 * which use the stock govuk-frontend CSS. The result is compiled on first use and
 * cached, so restart the server after changing the Sass files.
 *
 * @param {string} dirname The project root directory
 * @returns {string} The compiled CSS
 */
export function getAppStyles(dirname: string): string {
    compiledCss ??= sass.compile(path.join(dirname, 'styles/govuk-app.scss'), {
        loadPaths: [path.join(dirname, 'node_modules')],
        quietDeps: true,
        style: 'compressed',
    }).css;
    return compiledCss;
}
