import opentelemetry, { Span } from '@opentelemetry/api';
import { NextFunction, Request, Response } from 'express';
import { ValidatorResultError } from 'jsonschema';
import mongoose from 'mongoose';

import {
    canUserAccessPrototype,
    getPrototypeById,
    getUserById,
} from '../database/mongoose-store';
import { IPrototypeData } from '../types/schemas/prototype-schema';
import { IUser } from '../types/schemas/user-schema';
import {
    getEnvironmentVariables,
    prepareJsonValidationErrorMessage,
} from '../utils';

const logUserIdInAzureAppInsights =
    getEnvironmentVariables().LOG_USER_ID_IN_AZURE_APP_INSIGHTS;

// The HTTP server span for each request. Route-level handlers (including
// verifyUser) run inside their own Express handler span, so the active span
// there is a child span. App Insights reads custom dimensions on the request
// from the server span, so the user ID must be set on that one too.
const requestSpans = new WeakMap<object, Span>();

/**
 * Sets the user ID on the active span and on the request's HTTP server span.
 */
const setUserIdOnSpans = (req: Request, userId: string) => {
    if (!logUserIdInAzureAppInsights) return;
    const activeSpan = opentelemetry.trace.getActiveSpan();
    activeSpan?.setAttribute('user.id', userId);
    const requestSpan = requestSpans.get(req);
    if (requestSpan && requestSpan !== activeSpan)
        requestSpan.setAttribute('user.id', userId);
};

/**
 * Middleware to attach request data to the Nunjucks environment.
 * Also sets anonymous user and body attributes on the active OpenTelemetry span.
 */
export const attachRequestData = (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    res.locals.req = req;

    // Set anonymous user attributes on the active OpenTelemetry span
    const activeSpan = opentelemetry.trace.getActiveSpan();
    if (activeSpan) {
        requestSpans.set(req, activeSpan);
        if (logUserIdInAzureAppInsights) {
            // Log an anonymous user, will be replaced in verifyUser
            activeSpan.setAttribute('user.id', 'anonymous');
        }

        // Log the body if it exists
        if (req.body) {
            // Remove sensitive information from the body
            const body = structuredClone(req.body) as Record<string, unknown>;
            for (const key of Object.keys(body)) {
                if (
                    key.toLowerCase().includes('password') ||
                    key.toLowerCase().includes('secret')
                ) {
                    body[key] = '***';
                }
            }
            activeSpan.setAttribute('request.body', JSON.stringify(body));
        }

        // Log the response JSON and content type if they exist
        const oldJson = res.json;
        res.json = function (data) {
            activeSpan.setAttribute('response.json', JSON.stringify(data));
            res.json = oldJson; // restore original
            return res.json(data);
        };
        const oldSetHeader = res.setHeader.bind(res);
        res.setHeader = function (name: string, value: string) {
            if (name.toLowerCase() === 'content-type') {
                activeSpan.setAttribute('response.content_type', value);
            }
            return oldSetHeader(name, value);
        };
    }
    next();
};

/**
 * Middleware to check prototype exists and the current user can access it,
 * or that the user has entered the correct password for a live prototype.
 */
export const verifyLivePrototype = async (
    req: Request<{ id: string }> & {
        prototypeData?: IPrototypeData;
        user?: IUser;
    },
    res: Response,
    next: NextFunction
) => {
    // Try to get the user from the session
    let user: IUser | undefined;
    if (req.session.currentUserId) {
        user = (await getUserById(req.session.currentUserId)) ?? undefined;
    }

    // Attach the user to the tracing span if they exist
    if (user) {
        setUserIdOnSpans(req, user.id);
        if (user.isActive) {
            req.user = user;
            res.locals.currentUser = user;
        }
    }

    // Get prototype data
    const userId = user?.id;
    const prototypeId = req.params.id;
    const prototypeData = await getPrototypeById(prototypeId);
    const secFetchDest = req.header('sec-fetch-dest');

    // If it doesn't exist
    if (!prototypeData) {
        // Prepare the response
        let status: number;
        let message: string;
        let render: string;
        if (!user) {
            status = 401;
            message = 'You are not signed in';
            render = 'not-signed-in.njk';
        } else if (user.isActive) {
            status = 404;
            message = 'Prototype not found';
            render = 'prototype-not-found.njk';
        } else {
            status = 403;
            message = 'Your account has been deactivated';
            render = 'account-deactivated.njk';
        }

        // Send the response
        if (secFetchDest === 'empty') {
            res.status(status).json({ message });
        } else {
            res.status(status).render(render, {
                insideIframe: secFetchDest === 'iframe',
            });
        }
        return;
    }

    // Get prototype access data
    const sessionPassword = req.session.livePrototypePasswords?.[prototypeId];
    const userCanAccessPrototype =
        userId && (await canUserAccessPrototype(userId, prototypeData.id));

    // If the prototype is public
    if (prototypeData.livePrototypePublic) {
        if (
            !prototypeData.livePrototypePublicPassword ||
            prototypeData.livePrototypePublicPassword === '' ||
            prototypeData.livePrototypePublicPassword === sessionPassword ||
            (userCanAccessPrototype && user?.isActive !== false)
        ) {
            req.prototypeData = prototypeData;
            next();
            return;
        } else {
            res.render('password-protected.njk', {
                insideIframe: req.header('sec-fetch-dest') === 'iframe',
                prototypeId: prototypeData.id,
            });
            return;
        }
    }

    // Otherwise it is not public, prepare the response
    let status: number;
    let message: string;
    let render: string;
    if (!user) {
        status = 401;
        message = 'You are not signed in';
        render = 'not-signed-in.njk';
    } else if (!user.isActive) {
        status = 403;
        message = 'Your account has been deactivated';
        render = 'account-deactivated.njk';
    } else if (userCanAccessPrototype) {
        req.prototypeData = prototypeData;
        next();
        return;
    } else {
        status = 404;
        message = 'Prototype not found';
        render = 'prototype-not-found.njk';
    }

    // Send the response
    if (secFetchDest === 'empty') {
        res.status(status).json({ message });
    } else {
        res.status(status).render(render, {
            insideIframe: secFetchDest === 'iframe',
        });
    }
};

/**
 * Middleware to check prototype exists and the current user can access it.
 */
export const verifyPrototype = async (
    req: Request<{ id: string }> & { prototypeData?: IPrototypeData },
    res: Response,
    next: NextFunction
) => {
    const prototypeId = req.params.id;
    const prototypeData = await getPrototypeById(prototypeId);
    const user = (req as unknown as Request & { user: IUser }).user;
    if (
        !prototypeData ||
        !(await canUserAccessPrototype(user.id, prototypeData.id))
    ) {
        const secFetchDest = req.header('sec-fetch-dest');
        if (secFetchDest === 'empty') {
            res.status(404).json({ message: 'Prototype not found' });
            return;
        }
        res.status(404).render('prototype-not-found.njk', {
            insideIframe: secFetchDest === 'iframe',
        });
    } else {
        req.prototypeData = prototypeData;
        next();
    }
};

/**
 * Middleware to verify the user and attach them to the request and tracing span.
 */
export const verifyUser = async (
    req: Request & { user?: IUser },
    res: Response,
    next: NextFunction
) => {
    // Try to get the user from the session
    let user: IUser | undefined;
    if (req.session.currentUserId) {
        user = (await getUserById(req.session.currentUserId)) ?? undefined;
    }

    const secFetchDest = req.header('sec-fetch-dest');

    if (user) {
        // If the user is found
        setUserIdOnSpans(req, user.id);

        // Only continue if the user is active
        if (user.isActive) {
            req.user = user;
            res.locals.currentUser = user;
            next();
            return;
        } else {
            if (secFetchDest === 'empty') {
                res.status(403).json({
                    message: 'Your account has been deactivated',
                });
                return;
            }
            res.status(403).render('account-deactivated.njk', {
                insideIframe: secFetchDest === 'iframe',
            });
            return;
        }
    } else {
        // If they are not logged in or the user does not exist
        req.session.currentUserId = undefined;
        if (req.originalUrl === '/') {
            res.redirect('/user/sign-in'); // Redirect to sign in if on homepage
            return;
        }
        if (secFetchDest === 'empty') {
            res.status(401).json({ message: 'You are not signed in' });
            return;
        }
        res.status(401).render('not-signed-in.njk', {
            insideIframe: secFetchDest === 'iframe',
        });
    }
};

/**
 * Middleware to verify the user and that they're an admin, and attach them to the request and tracing span.
 */
export const verifyAdminUser = async (
    req: Request & { user?: IUser },
    res: Response,
    next: NextFunction
) => {
    // Try to get the user from the session
    let user: IUser | undefined;
    if (req.session.currentUserId) {
        user = (await getUserById(req.session.currentUserId)) ?? undefined;
    }

    const secFetchDest = req.header('sec-fetch-dest');

    if (user) {
        // If the user is found
        setUserIdOnSpans(req, user.id);

        // Stop if the user is deactivated
        if (!user.isActive) {
            if (secFetchDest === 'empty') {
                res.status(403).json({
                    message: 'Your account has been deactivated',
                });
                return;
            }
            res.status(403).render('account-deactivated.njk', {
                insideIframe: secFetchDest === 'iframe',
            });
            return;
        } else if (user.isAdmin) {
            req.user = user;
            res.locals.currentUser = user;
            next();
            return;
        } else {
            if (secFetchDest === 'empty') {
                res.status(404).json({ message: 'Page not found' });
                return;
            }
            res.status(404).render('page-not-found.njk', {
                insideIframe: secFetchDest === 'iframe',
            });
        }
    } else {
        // If they are not logged in or the user does not exist
        req.session.currentUserId = undefined;
        if (req.originalUrl === '/') {
            res.redirect('/user/sign-in'); // Redirect to sign in if on homepage
            return;
        }
        if (secFetchDest === 'empty') {
            res.status(401).json({ message: 'You are not signed in' });
            return;
        }
        res.status(401).render('not-signed-in.njk', {
            insideIframe: secFetchDest === 'iframe',
        });
    }
};

/**
 * Middleware to verify that a user is not already signed in.
 */
export const verifyNotUser = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    // Try to get the user from the session
    let user: IUser | undefined;
    if (req.session.currentUserId) {
        user = (await getUserById(req.session.currentUserId)) ?? undefined;
    }

    // If the user is found, redirect to home
    if (user) {
        res.redirect('/'); // Redirect to home if user is already logged in
    } else {
        next();
    }
};

/**
 * Middleware to handle invalid or missing CSRF tokens, e.g. when the session
 * has expired. Any other error is passed on to the next error handler.
 */
export const csrfErrorHandler = (
    err: unknown,
    req: Request,
    res: Response,
    next: NextFunction
) => {
    if (
        typeof err !== 'object' ||
        err === null ||
        (err as { code?: unknown }).code !== 'EBADCSRFTOKEN' ||
        res.headersSent
    ) {
        next(err);
        return;
    }

    // Respond with JSON to script requests (fetch) and HTML to everything
    // else. Sec-Fetch-Dest isn't always sent (e.g. by older browsers, or over
    // plain HTTP on non-localhost origins), so when it is missing also treat
    // requests that sent the X-CSRF-Token header (only our scripts do this),
    // or that prefer JSON, as script requests.
    const secFetchDest = req.header('sec-fetch-dest');
    const isScriptRequest =
        secFetchDest === 'empty' ||
        (secFetchDest === undefined &&
            (req.header('x-csrf-token') !== undefined ||
                req.xhr ||
                req.is('application/json') === 'application/json' ||
                req.accepts(['html', 'json']) === 'json'));
    if (isScriptRequest) {
        res.status(403).json({
            message:
                'Your session has expired. Refresh the page and try again.',
        });
    } else {
        res.status(403).render('session-expired.njk', {
            insideIframe: secFetchDest === 'iframe',
        });
    }
};

/**
 * Middleware to log and handle errors globally.
 */
export const errorHandler = (
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    err: any,
    req: Request,
    res: Response,
    next: NextFunction
) => {
    const errorMessage =
        typeof err === 'object' &&
        err !== null &&
        'message' in err &&
        typeof (err as { message?: unknown }).message === 'string'
            ? (err as { message: string }).message
            : 'An unknown error occurred';
    const errorName =
        typeof err === 'object' &&
        err !== null &&
        'name' in err &&
        typeof (err as { name?: unknown }).name === 'string'
            ? (err as { name: string }).name
            : 'Unknown Error';
    const errorStack =
        typeof err === 'object' &&
        err !== null &&
        'stack' in err &&
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        err.stack !== undefined
            ? (err as { stack?: unknown }).stack
            : 'No stack trace available';
    console.error('Error occurred:', errorMessage, errorName);
    let errorValidation: string | undefined;
    if (err instanceof ValidatorResultError) {
        errorValidation = prepareJsonValidationErrorMessage(err);
    }
    console.error(errorStack);
    if (errorValidation) console.error(errorValidation);
    const activeSpan = opentelemetry.trace.getActiveSpan();
    let errorId: string | undefined;
    if (activeSpan) {
        errorId = new mongoose.Types.ObjectId().toString();
        activeSpan.setAttribute('error.name', errorName);
        activeSpan.setAttribute('error.message', errorMessage);
        activeSpan.setAttribute('error.stack', String(errorStack));
        activeSpan.setAttribute('error.id', errorId);
        if (errorValidation)
            activeSpan.setAttribute('error.validation', errorValidation);
    }

    // Wrap the error message in JSON if the request is an API call
    if (!res.headersSent) {
        if (req.header('sec-fetch-dest') === 'empty') {
            res.status(500).json({
                message:
                    'Sorry, there is a problem with the service. If this persists, please contact support' +
                    (errorId
                        ? ` and provide the following error ID: ${errorId}.`
                        : '.'),
            });
        } else {
            // Otherwise, render the error page
            res.status(500).render('error.njk', {
                errorId: errorId,
            });
        }
        return;
    }
    next(err);
};

/**
 * Controller to handle when no other route is matched.
 */
export const notFoundHandler = (req: Request, res: Response) => {
    const secFetchDest = req.header('sec-fetch-dest');
    if (secFetchDest === 'empty') {
        res.status(404).json({ message: 'Page not found' });
        return;
    }
    res.status(404).render('page-not-found.njk', {
        insideIframe: secFetchDest === 'iframe',
    });
};
