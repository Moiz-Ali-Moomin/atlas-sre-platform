import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { v4 as uuidv4 } from 'uuid';

import { config } from './config';
import { logger } from './middleware/logger';
import { metricsMiddleware, register } from './middleware/metrics';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import proxyRoutes from './routes/proxy';

const app = express();

// ── Security ──────────────────────────────────────────────────────────────────
app.use(helmet());
app.use(cors());

// ── Rate Limiting ─────────────────────────────────────────────────────────────
app.use(
    rateLimit({
        windowMs: config.rateLimit.windowMs,
        max: config.rateLimit.maxRequests,
        standardHeaders: true,
        legacyHeaders: false,
        message: { status: 'error', message: 'Too many requests, please try again later' },
    })
);

// ── Body Parsing ──────────────────────────────────────────────────────────────
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// ── Request ID Injection ──────────────────────────────────────────────────────
app.use((req, _res, next) => {
    req.headers['x-request-id'] = req.headers['x-request-id'] || uuidv4();
    next();
});

// ── Metrics ───────────────────────────────────────────────────────────────────
app.use(metricsMiddleware);

// ── Health Checks ─────────────────────────────────────────────────────────────
app.get('/health', (_req, res) => {
    res.status(200).json({
        status: 'healthy',
        service: config.serviceName,
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
    });
});

app.get('/ready', (_req, res) => {
    res.status(200).json({
        status: 'ready',
        service: config.serviceName,
        timestamp: new Date().toISOString(),
    });
});

// ── Prometheus Metrics Endpoint ───────────────────────────────────────────────
app.get('/metrics', async (_req, res) => {
    try {
        res.set('Content-Type', register.contentType);
        res.end(await register.metrics());
    } catch (err) {
        res.status(500).end();
    }
});

// ── Proxy Routes ──────────────────────────────────────────────────────────────
app.use(proxyRoutes);

// ── Error Handling ────────────────────────────────────────────────────────────
app.use(notFoundHandler);
app.use(errorHandler);

// ── Graceful Startup & Shutdown ───────────────────────────────────────────────
const server = app.listen(config.port, () => {
    logger.info(`${config.serviceName} started`, {
        port: config.port,
        environment: config.environment,
        pid: process.pid,
    });
});

const shutdown = (signal: string) => {
    logger.info(`Received ${signal}, shutting down gracefully...`);
    server.close(() => {
        logger.info('Server closed');
        process.exit(0);
    });

    setTimeout(() => {
        logger.error('Forceful shutdown after timeout');
        process.exit(1);
    }, 30000);
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

export default app;
