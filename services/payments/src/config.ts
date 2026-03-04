export const config = {
    port: parseInt(process.env.PORT || '3004', 10),
    environment: process.env.NODE_ENV || 'development',
    serviceName: process.env.SERVICE_NAME || 'payments',
    logLevel: process.env.LOG_LEVEL || 'info',
};
