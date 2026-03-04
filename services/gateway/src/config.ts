export const config = {
    port: parseInt(process.env.PORT || '3000', 10),
    environment: process.env.NODE_ENV || 'development',
    serviceName: process.env.SERVICE_NAME || 'gateway',
    logLevel: process.env.LOG_LEVEL || 'info',

    // Downstream service URLs
    services: {
        auth: process.env.AUTH_SERVICE_URL || 'http://auth-service:3001',
        orders: process.env.ORDERS_SERVICE_URL || 'http://orders-service:3002',
        inventory: process.env.INVENTORY_SERVICE_URL || 'http://inventory-service:3003',
        payments: process.env.PAYMENTS_SERVICE_URL || 'http://payments-service:3004',
    },

    // Rate limiting
    rateLimit: {
        windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '60000', 10),
        maxRequests: parseInt(process.env.RATE_LIMIT_MAX || '100', 10),
    },
};
