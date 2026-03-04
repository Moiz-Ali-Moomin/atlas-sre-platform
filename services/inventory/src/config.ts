export const config = {
    port: parseInt(process.env.PORT || '3003', 10),
    environment: process.env.NODE_ENV || 'development',
    serviceName: process.env.SERVICE_NAME || 'inventory',
    logLevel: process.env.LOG_LEVEL || 'info',
};
