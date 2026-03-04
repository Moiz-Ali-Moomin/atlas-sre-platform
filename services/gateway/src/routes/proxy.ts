import { Router, Request, Response } from 'express';
import axios from 'axios';
import { v4 as uuidv4 } from 'uuid';
import { config } from '../config';
import { logger } from '../middleware/logger';

const router = Router();

// Proxy helper with circuit breaker pattern
async function proxyRequest(
    serviceUrl: string,
    path: string,
    method: string,
    body: unknown,
    headers: Record<string, string>
): Promise<{ status: number; data: unknown }> {
    const requestId = headers['x-request-id'] || uuidv4();

    try {
        const response = await axios({
            method,
            url: `${serviceUrl}${path}`,
            data: body,
            headers: {
                'Content-Type': 'application/json',
                'x-request-id': requestId,
            },
            timeout: 10000,
        });
        return { status: response.status, data: response.data };
    } catch (error: unknown) {
        if (axios.isAxiosError(error) && error.response) {
            return { status: error.response.status, data: error.response.data };
        }
        logger.error('Downstream service unavailable', {
            service: serviceUrl,
            path,
            requestId,
            error: error instanceof Error ? error.message : 'Unknown error',
        });
        return {
            status: 503,
            data: { status: 'error', message: 'Service temporarily unavailable' },
        };
    }
}

// ── Auth Routes ──────────────────────────────────────────────────────────────
router.all('/api/v1/auth/*', async (req: Request, res: Response) => {
    const path = req.path.replace('/api/v1/auth', '');
    const result = await proxyRequest(
        config.services.auth,
        `/api/v1/auth${path}`,
        req.method,
        req.body,
        req.headers as Record<string, string>
    );
    res.status(result.status).json(result.data);
});

// ── Orders Routes ────────────────────────────────────────────────────────────
router.all('/api/v1/orders/*', async (req: Request, res: Response) => {
    const path = req.path.replace('/api/v1/orders', '');
    const result = await proxyRequest(
        config.services.orders,
        `/api/v1/orders${path}`,
        req.method,
        req.body,
        req.headers as Record<string, string>
    );
    res.status(result.status).json(result.data);
});

router.all('/api/v1/orders', async (req: Request, res: Response) => {
    const result = await proxyRequest(
        config.services.orders,
        '/api/v1/orders',
        req.method,
        req.body,
        req.headers as Record<string, string>
    );
    res.status(result.status).json(result.data);
});

// ── Inventory Routes ─────────────────────────────────────────────────────────
router.all('/api/v1/inventory/*', async (req: Request, res: Response) => {
    const path = req.path.replace('/api/v1/inventory', '');
    const result = await proxyRequest(
        config.services.inventory,
        `/api/v1/inventory${path}`,
        req.method,
        req.body,
        req.headers as Record<string, string>
    );
    res.status(result.status).json(result.data);
});

router.all('/api/v1/inventory', async (req: Request, res: Response) => {
    const result = await proxyRequest(
        config.services.inventory,
        '/api/v1/inventory',
        req.method,
        req.body,
        req.headers as Record<string, string>
    );
    res.status(result.status).json(result.data);
});

// ── Payment Routes ───────────────────────────────────────────────────────────
router.all('/api/v1/payments/*', async (req: Request, res: Response) => {
    const path = req.path.replace('/api/v1/payments', '');
    const result = await proxyRequest(
        config.services.payments,
        `/api/v1/payments${path}`,
        req.method,
        req.body,
        req.headers as Record<string, string>
    );
    res.status(result.status).json(result.data);
});

router.all('/api/v1/payments', async (req: Request, res: Response) => {
    const result = await proxyRequest(
        config.services.payments,
        '/api/v1/payments',
        req.method,
        req.body,
        req.headers as Record<string, string>
    );
    res.status(result.status).json(result.data);
});

export default router;
