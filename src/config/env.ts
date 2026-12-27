import dotenv from 'dotenv';
import { z } from 'zod';

// Load variables from .env into process.env before validating.
dotenv.config();

const envSchema = z.object({
  // Server
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .default('info'),

  // PostgreSQL
  DB_HOST: z.string().trim().min(1, 'DB_HOST is required'),
  DB_PORT: z.coerce.number().int().min(1).max(65535).default(5432),
  DB_NAME: z.string().trim().min(1, 'DB_NAME is required'),
  DB_USER: z.string().trim().min(1, 'DB_USER is required'),
  DB_PASSWORD: z.string().default(''),

  // OpenAI-compatible LLM provider
  LLM_BASE_URL: z.url('LLM_BASE_URL must be a valid URL'),
  LLM_API_KEY: z.string().trim().min(1, 'LLM_API_KEY is required'),
  LLM_MODEL: z.string().trim().min(1, 'LLM_MODEL is required'),
  LLM_TIMEOUT_MS: z.coerce.number().int().positive().default(15000),
}).superRefine((data, ctx) => {
  // Require a non-empty database password in production while allowing
  // passwordless local Homebrew PostgreSQL in development.
  if (data.NODE_ENV === 'production' && data.DB_PASSWORD.length === 0) {
    ctx.addIssue({
      code: 'custom',
      path: ['DB_PASSWORD'],
      message: 'DB_PASSWORD is required when NODE_ENV=production',
    });
  }
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => `  - ${issue.path.join('.') || 'env'}: ${issue.message}`)
    .join('\n');

  // Fail fast at startup rather than crashing on the first incoming request.
  console.error(`Invalid environment configuration:\n${details}`);
  process.exit(1);
}

export type Env = z.infer<typeof envSchema>;
export const env: Env = parsed.data;
