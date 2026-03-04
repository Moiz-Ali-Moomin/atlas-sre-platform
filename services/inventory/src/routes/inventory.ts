import { Router, Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';

const router = Router();

interface Product {
    id: string;
    name: string;
    sku: string;
    quantity: number;
    reservedQuantity: number;
    price: number;
    category: string;
    updatedAt: string;
}

const products: Map<string, Product> = new Map();

// Seed sample products
const seedProducts: Omit<Product, 'id'>[] = [
    { name: 'Wireless Headphones', sku: 'WH-1001', quantity: 150, reservedQuantity: 0, price: 79.99, category: 'electronics', updatedAt: new Date().toISOString() },
    { name: 'USB-C Cable', sku: 'UC-2001', quantity: 500, reservedQuantity: 0, price: 12.99, category: 'accessories', updatedAt: new Date().toISOString() },
    { name: 'Laptop Stand', sku: 'LS-3001', quantity: 75, reservedQuantity: 0, price: 49.99, category: 'accessories', updatedAt: new Date().toISOString() },
    { name: 'Mechanical Keyboard', sku: 'MK-4001', quantity: 200, reservedQuantity: 0, price: 129.99, category: 'electronics', updatedAt: new Date().toISOString() },
    { name: 'Monitor Light Bar', sku: 'ML-5001', quantity: 100, reservedQuantity: 0, price: 39.99, category: 'accessories', updatedAt: new Date().toISOString() },
];

seedProducts.forEach((p) => {
    const id = uuidv4();
    products.set(id, { ...p, id });
});

// ── List Products ─────────────────────────────────────────────────────
router.get('/api/v1/inventory', (_req: Request, res: Response) => {
    const all = Array.from(products.values());
    res.status(200).json({ status: 'success', data: all, total: all.length });
});

// ── Get Product by ID ─────────────────────────────────────────────────
router.get('/api/v1/inventory/:id', (req: Request, res: Response) => {
    const product = products.get(req.params.id);
    if (!product) {
        res.status(404).json({ status: 'error', message: 'Product not found' });
        return;
    }
    res.status(200).json({ status: 'success', data: product });
});

// ── Create Product ────────────────────────────────────────────────────
router.post('/api/v1/inventory', (req: Request, res: Response) => {
    const { name, sku, quantity, price, category } = req.body;
    if (!name || !sku || quantity === undefined || !price) {
        res.status(400).json({ status: 'error', message: 'name, sku, quantity, and price are required' });
        return;
    }
    const product: Product = {
        id: uuidv4(),
        name,
        sku,
        quantity,
        reservedQuantity: 0,
        price,
        category: category || 'general',
        updatedAt: new Date().toISOString(),
    };
    products.set(product.id, product);
    res.status(201).json({ status: 'success', data: product });
});

// ── Update Stock ──────────────────────────────────────────────────────
router.patch('/api/v1/inventory/:id', (req: Request, res: Response) => {
    const product = products.get(req.params.id);
    if (!product) {
        res.status(404).json({ status: 'error', message: 'Product not found' });
        return;
    }
    const { quantity, price, name } = req.body;
    if (quantity !== undefined) product.quantity = quantity;
    if (price !== undefined) product.price = price;
    if (name !== undefined) product.name = name;
    product.updatedAt = new Date().toISOString();
    res.status(200).json({ status: 'success', data: product });
});

// ── Reserve Stock ─────────────────────────────────────────────────────
router.post('/api/v1/inventory/:id/reserve', (req: Request, res: Response) => {
    const product = products.get(req.params.id);
    if (!product) {
        res.status(404).json({ status: 'error', message: 'Product not found' });
        return;
    }
    const { quantity } = req.body;
    const available = product.quantity - product.reservedQuantity;
    if (quantity > available) {
        res.status(409).json({ status: 'error', message: 'Insufficient available stock', available });
        return;
    }
    product.reservedQuantity += quantity;
    product.updatedAt = new Date().toISOString();
    res.status(200).json({ status: 'success', data: product });
});

// ── Release Reservation ───────────────────────────────────────────────
router.post('/api/v1/inventory/:id/release', (req: Request, res: Response) => {
    const product = products.get(req.params.id);
    if (!product) {
        res.status(404).json({ status: 'error', message: 'Product not found' });
        return;
    }
    const { quantity } = req.body;
    product.reservedQuantity = Math.max(0, product.reservedQuantity - quantity);
    product.updatedAt = new Date().toISOString();
    res.status(200).json({ status: 'success', data: product });
});

export default router;
