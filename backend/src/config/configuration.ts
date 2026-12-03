export default () => ({
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: parseInt(process.env.PORT ?? '6060', 10),
  databaseUrl: process.env.DATABASE_URL,
  auth: {
    jwtSecret: process.env.AUTH_JWT_SECRET ?? 'rasa-fest-secret-key-change-in-production-2026',
    jwtExpiresIn: parseInt(process.env.AUTH_JWT_EXPIRES_IN ?? '86400', 10),
  },
  razorpay: {
    keyId: process.env.RAZORPAY_KEY_ID ?? '',
    keySecret: process.env.RAZORPAY_KEY_SECRET ?? '',
    webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET ?? '',
  },
  r2: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID ?? '',
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY ?? '',
    bucketName: process.env.R2_BUCKET_NAME ?? '',
    endpoint: process.env.R2_ENDPOINT ?? '',
    publicUrl: (process.env.R2_PUBLIC_URL ?? '').replace(/\/+$/, ''),
    region: process.env.R2_REGION ?? 'auto',
  },
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:3000',
  siteUrl: (process.env.PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(/\/+$/, ''),
  resend: {
    apiKey: process.env.RESEND_API_KEY ?? '',
    from: process.env.RESEND_FROM_EMAIL ?? '',
  },
  whatsapp: {
    phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID ?? '',
    accessToken: process.env.WHATSAPP_ACCESS_TOKEN ?? '',
    templateName: process.env.WHATSAPP_TEMPLATE_NAME ?? 'rasa_ticket_confirmation',
    languageCode: process.env.WHATSAPP_LANGUAGE_CODE ?? 'en',
  },
  holds: {
    ttlMinutes: parseInt(process.env.HOLD_TTL_MINUTES ?? '10', 10),
  },
  ga4: {
    propertyId: (process.env.GA4_PROPERTY_ID ?? '').trim(),
    clientEmail: (process.env.GA4_CLIENT_EMAIL ?? '').trim(),
    privateKey: (process.env.GA4_PRIVATE_KEY ?? '').replace(/\\n/g, '\n').trim(),
    credentialsJson: (process.env.GA4_CREDENTIALS_JSON ?? '').trim(),
    gtmContainerId: (process.env.GTM_CONTAINER_ID ?? 'GTM-M8KKSX3F').trim(),
  },
});
