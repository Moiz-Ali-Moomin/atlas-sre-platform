import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { config } from './config';
import { logger } from './middleware/logger';
import { metricsMiddleware, register } from './middleware/metrics';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import authRoutes from './routes/auth';

const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(metricsMiddleware);

// ── Health checks ─────────────────────────────────────────────────────
app.get('/health', (_req, res) => {
    res.status(200).json({ status: 'healthy', service: config.serviceName, timestamp: new Date().toISOString(), uptime: process.uptime() });
});
app.get('/ready', (_req, res) => {
    res.status(200).json({ status: 'ready', service: config.serviceName, timestamp: new Date().toISOString() });
});
app.get('/metrics', async (_req, res) => {
    try { res.set('Content-Type', register.contentType); res.end(await register.metrics()); }
    catch { res.status(500).end(); }
});

// ── Routes ────────────────────────────────────────────────────────────
app.use(authRoutes);
app.use(notFoundHandler);
app.use(errorHandler);

// ── Server ────────────────────────────────────────────────────────────
const server = app.listen(config.port, () => {
    logger.info(`${config.serviceName} started`, { port: config.port, environment: config.environment, pid: process.pid });
});

const shutdown = (signal: string) => {
    logger.info(`Received ${signal}, shutting down gracefully...`);
    server.close(() => { logger.info('Server closed'); process.exit(0); });
    setTimeout(() => { logger.error('Forceful shutdown'); process.exit(1); }, 30000);
};
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

export default app;
