import fs from 'node:fs';
import path from 'node:path';

import { getAppStyles } from '../app-styles';

describe('app styles', () => {
    const dirname = path.resolve(__dirname, '../../');

    it('compiles with the Capgemini palette and the overrides', () => {
        const css = getAppStyles(dirname);
        expect(css).toContain('--govuk-brand-colour: #0058ab');
        expect(css).toContain('background-color:var(--govuk-success-colour)');
    });

    it('was written against the installed govuk-frontend version', () => {
        // styles/_palette-overrides.scss repeats govuk-frontend selectors and colours
        // verbatim, so it must be re-checked whenever govuk-frontend changes
        const overrides = fs.readFileSync(
            path.join(dirname, 'styles/_palette-overrides.scss'),
            'utf8'
        );
        const writtenFor = /govuk-frontend-version: (\d+\.\d+\.\d+)/.exec(
            overrides
        )?.[1];
        const installed = (
            JSON.parse(
                fs.readFileSync(
                    path.join(
                        dirname,
                        'node_modules/govuk-frontend/package.json'
                    ),
                    'utf8'
                )
            ) as { version: string }
        ).version;

        expect(writtenFor).toBe(installed);
    });
});
