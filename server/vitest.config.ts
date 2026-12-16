import { defineConfig } from 'vitest/config';

// Integration tests run against a real database that gets truncated: point TEST_DATABASE_URL at a throwaway one.
export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'], fileParallelism: false, testTimeout: 30000, hookTimeout: 30000,
    env: {
      NODE_ENV: 'test', JWT_ACCESS_SECRET: 'test-access-secret-test-access-secret', JWT_REFRESH_SECRET: 'test-refresh-secret-test-refresh-secret',
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? 'postgresql://postgres:postgres@localhost:5432/thinknest_test',
      CLIENT_URL: 'http://localhost:5173', RATE_LIMIT_AUTH: '10000', RATE_LIMIT_WRITE: '10000', UPLOAD_DIR: 'uploads/test',
      SMTP_HOST: '', CLOUDINARY_CLOUD_NAME: '',
    },
  },
});
