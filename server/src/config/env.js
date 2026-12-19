import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGODB_URI: z.string().min(1),
  CLIENT_ORIGIN: z.url(),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'silent']).default('info'),
  // AI analysis (optional). Any OpenAI-compatible API. Without a key and model, the app uses
  // the rule-based suggestion only. These stay on the backend and are never sent to the browser.
  LLM_BASE_URL: z.url().default('https://openrouter.ai/api/v1'),
  LLM_API_KEY: z.string().optional(),
  LLM_MODEL: z.string().optional(),
});

const result = envSchema.safeParse(process.env);

if (!result.success) {
  // Only names and reasons are printed, never the values (they may be secrets).
  const problems = result.error.issues.map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`);
  console.error(`Invalid environment variables:\n${problems.join('\n')}\nCopy .env.example to .env and fill it in.`);
  process.exit(1);
}

export const env = result.data;
