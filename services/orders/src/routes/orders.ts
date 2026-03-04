import { Router, Request, Response } from 'express';
import axios from 'axios';
import { v4 as uuidv4 } from 'uuid';
import { config } from '../config';

const router = Router();

interface OrderItem { productId: string; quantity: number; price: number; }
interface Order {
    id: string;
    userId: string;
    items: OrderItem[];
    totalAmount: number;
    status: 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';
    paymentId?: string;
    createdAt: string;
    updatedAt: string;
}

const orders: Map<string, Order> = new Map();

// ── Create Order ──────────────────────────────────────────────────────
router.post('/api/v1/orders', async (req: Request, res: Response) => {
    try {
        const { userId, items } = req.body;
        if (!userId || !items || !Array.isArray(items) || items.length === 0) {
            res.status(400).json({ status: 'error', message: 'userId and items are required' });
            return;
        }

        // Check inventory availability
        for (const item of items) {
            try {
                const invResponse = await axios.get(
                    `${config.inventoryServiceUrl}/api/v1/inventory/${item.productId}`
                );
                if (invResponse.data.data.quantity < item.quantity) {
                    res.status(409).json({ status: 'error', message: `Insufficient stock for product ${item.productId}` });
                    return;
                }
            } catch {
                // If inventory service is down, proceed with order (eventual consistency)
            }
        }

        const totalAmount = items.reduce((sum: number, item: OrderItem) => sum + item.price * item.quantity, 0);

        // Process payment
        let paymentId: string | undefined;
        try {
            const payResponse = await axios.post(`${config.paymentsServiceUrl}/api/v1/payments`, {
                orderId: 'pending',
                amount: totalAmount,
                currency: 'USD',
                method: 'card',
            });
            paymentId = payResponse.data.data.id;
        } catch {
            // Payment service down — mark order as pending
        }

        const order: Order = {
            id: uuidv4(),
            userId,
            items,
            totalAmount,
            status: paymentId ? 'confirmed' : 'pending',
            paymentId,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
        };

        orders.set(order.id, order);

        // Reserve inventory
        for (const item of items) {
            try {
                await axios.post(`${config.inventoryServiceUrl}/api/v1/inventory/${item.productId}/reserve`, {
                    quantity: item.quantity,
                });
            } catch { /* best-effort */ }
        }

        res.status(201).json({ status: 'success', data: order });
    } catch (error) {
        res.status(500).json({ status: 'error', message: 'Internal server error' });
    }
});

// ── List Orders ───────────────────────────────────────────────────────
router.get('/api/v1/orders', (_req: Request, res: Response) => {
    const allOrders = Array.from(orders.values()).sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    res.status(200).json({ status: 'success', data: allOrders, total: allOrders.length });
});

// ── Get Order by ID ───────────────────────────────────────────────────
router.get('/api/v1/orders/:id', (req: Request, res: Response) => {
    const order = orders.get(req.params.id);
    if (!order) {
        res.status(404).json({ status: 'error', message: 'Order not found' });
        return;
    }
    res.status(200).json({ status: 'success', data: order });
});

// ── Update Order Status ───────────────────────────────────────────────
router.patch('/api/v1/orders/:id/status', (req: Request, res: Response) => {
    const order = orders.get(req.params.id);
    if (!order) {
        res.status(404).json({ status: 'error', message: 'Order not found' });
        return;
    }
    const { status } = req.body;
    const validStatuses = ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'];
    if (!validStatuses.includes(status)) {
        res.status(400).json({ status: 'error', message: `Invalid status. Must be one of: ${validStatuses.join(', ')}` });
        return;
    }
    order.status = status;
    order.updatedAt = new Date().toISOString();
    res.status(200).json({ status: 'success', data: order });
});

// ── Cancel Order ──────────────────────────────────────────────────────
router.delete('/api/v1/orders/:id', (req: Request, res: Response) => {
    const order = orders.get(req.params.id);
    if (!order) {
        res.status(404).json({ status: 'error', message: 'Order not found' });
        return;
    }
    order.status = 'cancelled';
    order.updatedAt = new Date().toISOString();
    res.status(200).json({ status: 'success', data: order });
});

export default router;
