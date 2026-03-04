import winston from 'winston';
import { config } from '../config';

export const logger = winston.createLogger({
    level: config.logLevel,
    format: winston.format.combine(
        winston.format.timestamp({ format: 'ISO' }),
        winston.format.errors({ stack: true }),
        winston.format.json()
    ),
    defaultMeta: {
        service: config.serviceName,
        environment: config.environment,
    },
    transports: [
        new winston.transports.Console({
            format: winston.format.combine(
                winston.format.timestamp({ format: 'ISO' }),
                winston.format.json()
            ),
        }),
    ],
});
