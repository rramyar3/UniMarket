require('dotenv').config();
const env = process.env;

if (env.NODE_ENV === 'production' && !env.JWT_SECRET) {
  throw new Error('JWT_SECRET must be set in production');
}

module.exports = {
  port: Number(env.PORT) || 4000,
  databaseUrl: env.DATABASE_URL || 'postgres://postgres:postgres@localhost:5432/unimarket',
  jwtSecret: env.JWT_SECRET || 'dev-only-secret-change-me',
  jwtExpiresIn: env.JWT_EXPIRES_IN || '8h',
  bcryptRounds: Number(env.BCRYPT_ROUNDS) || 10,
  emailDomain: (env.UNI_EMAIL_DOMAIN || '').trim().toLowerCase().replace(/^@/, ''),
  clientOrigin: env.CLIENT_ORIGIN || 'http://localhost:5173',
};
