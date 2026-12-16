import 'dotenv/config';

const required = (name: string) => {
  const v = process.env[name];
  if (!v) throw new Error(`Missing environment variable ${name}. Copy .env.example to server/.env`);
  return v;
};
const production = process.env.NODE_ENV === 'production';
const accessSecret = required('JWT_ACCESS_SECRET');
const refreshSecret = required('JWT_REFRESH_SECRET');
if (production && (accessSecret.length < 32 || refreshSecret.length < 32 || !process.env.SMTP_HOST)) {
  throw new Error('Production needs JWT secrets of 32+ characters and SMTP settings');
}

export const env = {
  production,
  port: Number(process.env.PORT ?? 5000),
  databaseUrl: required('DATABASE_URL'),
  accessSecret,
  refreshSecret,
  clientUrl: (process.env.CLIENT_URL ?? 'http://localhost:5173').replace(/\/$/, ''),
  sameSite: (process.env.COOKIE_SAMESITE ?? 'lax') as 'lax' | 'strict' | 'none',
  trustProxy: Number(process.env.TRUST_PROXY ?? 0),
  authLimit: Number(process.env.RATE_LIMIT_AUTH ?? 30),
  writeLimit: Number(process.env.RATE_LIMIT_WRITE ?? 60),
  cloudinary: process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET
    ? { cloud_name: process.env.CLOUDINARY_CLOUD_NAME, api_key: process.env.CLOUDINARY_API_KEY, api_secret: process.env.CLOUDINARY_API_SECRET }
    : null,
  smtp: process.env.SMTP_HOST
    ? { host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT ?? 587), user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
    : null,
  mailFrom: process.env.MAIL_FROM ?? 'ThinkNest <no-reply@localhost>',
  uploadDir: process.env.UPLOAD_DIR ?? 'uploads',
};
