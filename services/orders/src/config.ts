export const config = {
    port: parseInt(process.env.PORT || '3002', 10),
    environment: process.env.NODE_ENV || 'development',
    serviceName: process.env.SERVICE_NAME || 'orders',
    logLevel: process.env.LOG_LEVEL || 'info',
    inventoryServiceUrl: process.env.INVENTORY_SERVICE_URL || 'http://inventory-service:3003',
    paymentsServiceUrl: process.env.PAYMENTS_SERVICE_URL || 'http://payments-service:3004',
};
