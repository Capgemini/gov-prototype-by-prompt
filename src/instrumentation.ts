import { setLogLevel } from '@azure/logger';
import { AzureMonitorTraceExporter } from '@azure/monitor-opentelemetry-exporter';
import { trace } from '@opentelemetry/api';
import { registerInstrumentations } from '@opentelemetry/instrumentation';
import {
    ExpressInstrumentation,
    ExpressLayerType,
} from '@opentelemetry/instrumentation-express';
import { HttpInstrumentation } from '@opentelemetry/instrumentation-http';
import { resourceFromAttributes } from '@opentelemetry/resources';
import { NodeSDK } from '@opentelemetry/sdk-node';
import { BatchSpanProcessor, TracerProvider } from '@opentelemetry/sdk-trace';
import { ATTR_SERVICE_NAME } from '@opentelemetry/semantic-conventions';
import 'dotenv/config';

// Load environment variables
const nodeEnv = process.env.NODE_ENV ?? 'development';
const connectionString =
    process.env.APPLICATIONINSIGHTS_CONNECTION_STRING ?? undefined;

/**
 * Initializes OpenTelemetry for the application.
 * See https://opentelemetry.io/docs/languages/js/getting-started/nodejs/#example-application
 * See https://github.com/Azure/azure-sdk-for-js/tree/main/sdk/monitor/monitor-opentelemetry-exporter#currently-supported-environments
 */
if (nodeEnv === 'production' && connectionString) {
    console.log('Running in production mode, initialising OpenTelemetry...');

    const sdk = new NodeSDK({
        instrumentations: [],
    });

    // Create an exporter instance
    const traceExporter = new AzureMonitorTraceExporter({
        connectionString,
    });

    // Create and configure the tracer provider
    const tracerProvider = new TracerProvider({
        resource: resourceFromAttributes({
            [ATTR_SERVICE_NAME]: 'gov-prototype-by-prompt',
        }),
        spanProcessors: [
            new BatchSpanProcessor({
                exporter: traceExporter,
                exportTimeoutMillis: 15000,
                maxQueueSize: 1000,
            }),
        ],
    });

    // Register Tracer Provider as global
    trace.setGlobalTracerProvider(tracerProvider);

    // Set the log level for Azure
    setLogLevel('warning');

    // Register instrumentations for express and the HTTP layer
    registerInstrumentations({
        instrumentations: [
            new HttpInstrumentation({
                ignoreIncomingRequestHook(req) {
                    // Ignore spans from static assets or health check endpoint.
                    const url = req.url ?? '';
                    const isStaticAsset = url.startsWith('/assets');
                    const isHealthCheck = url.startsWith('/api/health');
                    return isStaticAsset || isHealthCheck;
                },
            }),
            // Sets http.route on the HTTP span, which App Insights uses for
            // the operation name. Middleware spans are ignored to keep the
            // span volume down: the route is recorded before that check.
            new ExpressInstrumentation({
                ignoreLayersType: [ExpressLayerType.MIDDLEWARE],
            }),
        ],
    });

    sdk.start();
} else {
    console.log(
        'Running in development mode, OpenTelemetry is not initialised.'
    );
}
