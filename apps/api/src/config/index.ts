export const config = {
  app: {
    port: parseInt(process.env['APP_PORT'] ?? '3001', 10),
    env: process.env['APP_ENV'] ?? 'development',
    domain: process.env['APP_DOMAIN'] ?? 'moda.app',
    superadminSubdomain: process.env['SUPERADMIN_SUBDOMAIN'] ?? 'app',
    allowedOrigins: (process.env['ALLOWED_ORIGINS'] ?? 'http://localhost:3000').split(','),
  },
  database: {
    url: process.env['DATABASE_URL'] ?? '',
  },
  redis: {
    url: process.env['REDIS_URL'] ?? 'redis://localhost:6379',
  },
  jwt: {
    secret: process.env['JWT_SECRET'] ?? '',
    expiresIn: process.env['JWT_EXPIRES_IN'] ?? '15m',
    refreshSecret: process.env['JWT_REFRESH_SECRET'] ?? '',
    refreshExpiresIn: process.env['JWT_REFRESH_EXPIRES_IN'] ?? '7d',
  },
  stripe: {
    secretKey: process.env['STRIPE_SECRET_KEY'] ?? '',
    webhookSecret: process.env['STRIPE_WEBHOOK_SECRET'] ?? '',
    billingSecretKey: process.env['STRIPE_BILLING_SECRET_KEY'] ?? '',
    billingWebhookSecret: process.env['STRIPE_BILLING_WEBHOOK_SECRET'] ?? '',
  },
  storage: {
    bucket: process.env['S3_BUCKET'] ?? '',
    region: process.env['S3_REGION'] ?? 'sa-east-1',
    accessKey: process.env['S3_ACCESS_KEY'] ?? '',
    secretKey: process.env['S3_SECRET_KEY'] ?? '',
    endpoint: process.env['S3_ENDPOINT'] ?? '',
  },
  smtp: {
    host: process.env['SMTP_HOST'] ?? '',
    port: parseInt(process.env['SMTP_PORT'] ?? '587', 10),
    user: process.env['SMTP_USER'] ?? '',
    pass: process.env['SMTP_PASS'] ?? '',
    from: process.env['SMTP_FROM'] ?? 'noreply@moda.app',
  },
} as const;
