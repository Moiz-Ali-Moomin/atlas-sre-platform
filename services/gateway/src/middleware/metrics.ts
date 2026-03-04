import client from 'prom-client';
import { Request, Response, NextFunction } from 'express';

// Create a Registry
const register = new client.Registry();

// Add default metrics (GC, memory, event loop, etc.)
client.collectDefaultMetrics({ register });

// HTTP request duration histogram
export const httpRequestDuration = new client.Histogram({
    name: 'http_request_duration_seconds',
    help: 'Duration of HTTP requests in seconds',
    labelNames: ['method', 'route', 'status_code'],
    buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
    registers: [register],
});

// HTTP request counter
export const httpRequestTotal = new client.Counter({
    name: 'http_requests_total',
    help: 'Total number of HTTP requests',
    labelNames: ['method', 'route', 'status_code'],
    registers: [register],
});

// Active connections gauge
export const activeConnections = new client.Gauge({
    name: 'http_active_connections',
    help: 'Number of active HTTP connections',
    registers: [register],
});

// Middleware to track request metrics
export function metricsMiddleware(req: Request, res: Response, next: NextFunction): void {
    if (req.path === '/metrics' || req.path === '/health' || req.path === '/ready') {
        next();
        return;
    }

    activeConnections.inc();
    const end = httpRequestDuration.startTimer();

    res.on('finish', () => {
        const route = req.route?.path || req.path;
        const labels = {
            method: req.method,
            route: route,
            status_code: res.statusCode.toString(),
        };

        end(labels);
        httpRequestTotal.inc(labels);
        activeConnections.dec();
    });

    next();
}

export { register };
