import { Router, Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';

const router = Router();

interface Payment {
    id: string;
    orderId: string;
    amount: number;
    currency: string;
    method: 'card' | 'bank_transfer' | 'wallet';
    status: 'pending' | 'processing' | 'completed' | 'failed' | 'refunded';
    transactionRef: string;
    createdAt: string;
    updatedAt: string;
}

const payments: Map<string, Payment> = new Map();

// ── Process Payment ───────────────────────────────────────────────────
router.post('/api/v1/payments', (req: Request, res: Response) => {
    const { orderId, amount, currency, method } = req.body;
    if (!orderId || !amount || !currency) {
        res.status(400).json({ status: 'error', message: 'orderId, amount, and currency are required' });
        return;
    }

    // Simulate payment processing (80% success rate for demo)
    const isSuccessful = Math.random() > 0.2;

    const payment: Payment = {
        id: uuidv4(),
        orderId,
        amount,
        currency: currency || 'USD',
        method: method || 'card',
        status: isSuccessful ? 'completed' : 'failed',
        transactionRef: `TXN-${Date.now()}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
    };

    payments.set(payment.id, payment);
    const statusCode = isSuccessful ? 201 : 402;
    res.status(statusCode).json({ status: isSuccessful ? 'success' : 'error', data: payment });
});

// ── Get Payment by ID ─────────────────────────────────────────────────
router.get('/api/v1/payments/:id', (req: Request, res: Response) => {
    const payment = payments.get(req.params.id);
    if (!payment) {
        res.status(404).json({ status: 'error', message: 'Payment not found' });
        return;
    }
    res.status(200).json({ status: 'success', data: payment });
});

// ── List Payments ─────────────────────────────────────────────────────
router.get('/api/v1/payments', (_req: Request, res: Response) => {
    const all = Array.from(payments.values()).sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    res.status(200).json({ status: 'success', data: all, total: all.length });
});

// ── Refund Payment ────────────────────────────────────────────────────
router.post('/api/v1/payments/:id/refund', (req: Request, res: Response) => {
    const payment = payments.get(req.params.id);
    if (!payment) {
        res.status(404).json({ status: 'error', message: 'Payment not found' });
        return;
    }
    if (payment.status !== 'completed') {
        res.status(400).json({ status: 'error', message: 'Can only refund completed payments' });
        return;
    }
    payment.status = 'refunded';
    payment.updatedAt = new Date().toISOString();
    res.status(200).json({ status: 'success', data: payment });
});

// ── Get Payments by Order ─────────────────────────────────────────────
router.get('/api/v1/payments/order/:orderId', (req: Request, res: Response) => {
    const orderPayments = Array.from(payments.values()).filter(
        (p) => p.orderId === req.params.orderId
    );
    res.status(200).json({ status: 'success', data: orderPayments, total: orderPayments.length });
});

export default router;
