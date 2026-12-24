import path from 'node:path';
import * as sass from 'sass';

const compiledCss = new Map<string, string>();

/**
 * Compile the app's own GOV.UK Frontend stylesheet (styles/govuk-app.scss).
 *
 * This is GOV.UK Frontend rebuilt with the Capgemini palette. It is used by the
 * app only (views/template.njk), never by live prototypes or the ZIP download,
 * which use the stock govuk-frontend CSS.
 *
 * The result is cached per project directory, so restart the server after
 * changing the Sass files. A failed compile is not cached: it throws an error that
 * names the problem, so call this at start-up to fail loudly instead of serving
 * pages with no CSS.
 *
 * @param {string} dirname The project root directory
 * @returns {string} The compiled CSS
 */
export function getAppStyles(dirname: string): string {
    const cached = compiledCss.get(dirname);
    if (cached !== undefined) {
        return cached;
    }

    let css: string;
    try {
        css = sass.compile(path.join(dirname, 'styles/govuk-app.scss'), {
            loadPaths: [path.join(dirname, 'node_modules')],
            quietDeps: true,
            style: 'compressed',
        }).css;
    } catch (error) {
        throw new Error(
            `Could not compile the app styles (styles/govuk-app.scss): ${
                error instanceof Error ? error.message : String(error)
            }`,
            { cause: error }
        );
    }
    compiledCss.set(dirname, css);
    return css;
}
