import express, { NextFunction, Request, Response } from 'express';
import path from 'node:path';

import { getAppStyles } from '../app-styles';
import { getContentType, getHmrcAssetsVersion } from '../utils';

export function setupStaticAssets(app: express.Express, dirname: string) {
    // Compile the app's own GOV.UK CSS now, so a broken stylesheet stops the server
    // starting instead of serving every page with no CSS
    const appStyles = getAppStyles(dirname);

    // Serve the Ace code editor
    app.use(
        '/assets/ace-editor-src-min',
        express.static(path.join(dirname, 'node_modules/ace-builds/src-min'))
    );
    app.use(
        '/assets/ace-linters',
        express.static(path.join(dirname, 'node_modules/ace-linters/build'))
    );
    app.use(
        '/assets/mermaid',
        express.static(path.join(dirname, 'node_modules/mermaid/dist'))
    );

    // Serve the app's own GOV.UK CSS, built from Sass with the Capgemini palette
    // The browser keeps a copy but revalidates it with the ETag Express adds, so
    // changed styles are picked up straight away and unchanged ones cost a 304
    app.get('/assets/css/govuk-app.css', (req: Request, res: Response) => {
        res.type('text/css').set('Cache-Control', 'no-cache').send(appStyles);
    });

    // Serve GOV.UK CSS and JS assets
    const govukAssets = [
        'govuk-frontend.min.css',
        'govuk-frontend.min.css.map',
        'govuk-frontend.min.js',
        'govuk-frontend.min.js.map',
    ];

    for (const file of govukAssets) {
        app.use(
            `/assets/${file}`,
            (req: Request, res: Response, next: NextFunction) => {
                res.type(getContentType(file));
                next();
            },
            express.static(
                path.join(
                    dirname,
                    'node_modules/govuk-frontend/dist/govuk',
                    file
                )
            )
        );
    }

    // Serve GOV.UK fonts and images
    app.use(
        '/assets',
        express.static(
            path.join(dirname, 'node_modules/govuk-frontend/dist/govuk/assets')
        )
    );

    // Serve HMRC CSS and JS assets
    const hmrcVersion = getHmrcAssetsVersion();
    const hmrcAssets = [
        `hmrc-frontend-${hmrcVersion}.min.css`,
        `hmrc-frontend-${hmrcVersion}.min.js`,
    ];
    for (const file of hmrcAssets) {
        app.use(
            `/assets/${file}`,
            (req: Request, res: Response, next: NextFunction) => {
                res.type(getContentType(file));
                next();
            },
            express.static(
                path.join(dirname, 'node_modules/hmrc-frontend/hmrc', file)
            )
        );
    }

    // Serve HMRC GOV.UK assets where the HMRC CSS expects them
    app.use('/assets/govuk', (req: Request, res: Response) => {
        res.redirect(301, `/assets${req.path}`);
    });

    // Serve local assets
    app.use('/assets', express.static(path.join(dirname, 'public')));
}
