export default () => ({
  app: {
    name: process.env.APP_NAME ?? 'auth-service',
    environment: process.env.NODE_ENV ?? 'development',
    port: Number.parseInt(process.env.APP_PORT ?? '3000', 10)
  },
  database: {
    url: process.env.DATABASE_URL ?? 'postgres://user:password@localhost:5432/auth_service'
  },
  auth: {
    jwtAccessSecret: process.env.JWT_ACCESS_SECRET ?? 'change-me-in-prod',
    jwtAccessTtl: process.env.JWT_ACCESS_TTL ?? '15m',
    jwtRefreshSecret: process.env.JWT_REFRESH_SECRET ?? 'change-me-in-prod-too',
    jwtRefreshTtl: process.env.JWT_REFRESH_TTL ?? '7d',
    bcryptSaltRounds: Number.parseInt(process.env.BCRYPT_SALT_ROUNDS ?? '10', 10)
  }
});
