import { Router, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { config } from '../config';

const router = Router();

// In-memory user store (production would use a database)
interface User {
    id: string;
    email: string;
    passwordHash: string;
    name: string;
    createdAt: string;
}

const users: Map<string, User> = new Map();

// ── Register ──────────────────────────────────────────────────────────────────
router.post('/api/v1/auth/register', async (req: Request, res: Response) => {
    try {
        const { email, password, name } = req.body;

        if (!email || !password || !name) {
            res.status(400).json({
                status: 'error',
                message: 'Email, password, and name are required',
            });
            return;
        }

        // Check if user exists
        const existingUser = Array.from(users.values()).find((u) => u.email === email);
        if (existingUser) {
            res.status(409).json({
                status: 'error',
                message: 'User with this email already exists',
            });
            return;
        }

        const passwordHash = await bcrypt.hash(password, config.bcryptRounds);
        const user: User = {
            id: uuidv4(),
            email,
            passwordHash,
            name,
            createdAt: new Date().toISOString(),
        };

        users.set(user.id, user);

        const token = jwt.sign(
            { userId: user.id, email: user.email },
            config.jwtSecret,
            { expiresIn: config.jwtExpiresIn as any }
        );

        res.status(201).json({
            status: 'success',
            data: {
                user: { id: user.id, email: user.email, name: user.name },
                token,
            },
        });
    } catch (error) {
        res.status(500).json({ status: 'error', message: 'Internal server error' });
    }
});

// ── Login ─────────────────────────────────────────────────────────────────────
router.post('/api/v1/auth/login', async (req: Request, res: Response) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            res.status(400).json({
                status: 'error',
                message: 'Email and password are required',
            });
            return;
        }

        const user = Array.from(users.values()).find((u) => u.email === email);
        if (!user) {
            res.status(401).json({
                status: 'error',
                message: 'Invalid credentials',
            });
            return;
        }

        const isValid = await bcrypt.compare(password, user.passwordHash);
        if (!isValid) {
            res.status(401).json({
                status: 'error',
                message: 'Invalid credentials',
            });
            return;
        }

        const token = jwt.sign(
            { userId: user.id, email: user.email },
            config.jwtSecret,
            { expiresIn: config.jwtExpiresIn as any }
        );

        res.status(200).json({
            status: 'success',
            data: {
                user: { id: user.id, email: user.email, name: user.name },
                token,
            },
        });
    } catch (error) {
        res.status(500).json({ status: 'error', message: 'Internal server error' });
    }
});

// ── Validate Token ────────────────────────────────────────────────────────────
router.post('/api/v1/auth/validate', (req: Request, res: Response) => {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            res.status(401).json({
                status: 'error',
                message: 'No token provided',
            });
            return;
        }

        const token = authHeader.substring(7);
        const decoded = jwt.verify(token, config.jwtSecret);

        res.status(200).json({
            status: 'success',
            data: { valid: true, decoded },
        });
    } catch (error) {
        res.status(401).json({
            status: 'error',
            message: 'Invalid or expired token',
        });
    }
});

// ── Get Current User ──────────────────────────────────────────────────────────
router.get('/api/v1/auth/me', (req: Request, res: Response) => {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            res.status(401).json({ status: 'error', message: 'No token provided' });
            return;
        }

        const token = authHeader.substring(7);
        const decoded = jwt.verify(token, config.jwtSecret) as { userId: string };
        const user = users.get(decoded.userId);

        if (!user) {
            res.status(404).json({ status: 'error', message: 'User not found' });
            return;
        }

        res.status(200).json({
            status: 'success',
            data: { id: user.id, email: user.email, name: user.name },
        });
    } catch (error) {
        res.status(401).json({ status: 'error', message: 'Invalid or expired token' });
    }
});

export default router;
