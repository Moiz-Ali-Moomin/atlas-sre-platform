import { Request, Response, NextFunction } from 'express';
import { logger } from './logger';

export interface AppError extends Error {
    statusCode?: number;
    isOperational?: boolean;
}

export function errorHandler(err: AppError, req: Request, res: Response, _next: NextFunction): void {
    const statusCode = err.statusCode || 500;
    const message = err.isOperational ? err.message : 'Internal Server Error';

    logger.error('Request error', {
        error: err.message,
        stack: err.stack,
        statusCode,
        method: req.method,
        path: req.path,
        requestId: req.headers['x-request-id'],
    });

    res.status(statusCode).json({
        status: 'error',
        statusCode,
        message,
        timestamp: new Date().toISOString(),
    });
}

export function notFoundHandler(req: Request, res: Response): void {
    res.status(404).json({
        status: 'error',
        statusCode: 404,
        message: `Route ${req.method} ${req.path} not found`,
        timestamp: new Date().toISOString(),
    });
}
