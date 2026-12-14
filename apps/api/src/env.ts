import 'dotenv/config';
import { z } from 'zod';

// Validate environment variables once at startup, so a missing value
// fails fast with a clear message instead of a strange error later.
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  HOST: z.string().default('0.0.0.0'),
  DATABASE_URL: z.string().min(1),

  /** Secret for signing access tokens (JWT). Long random string. */
  JWT_ACCESS_SECRET: z.string().min(32),
  /** Secret mixed into OTP code hashes. Long random string. */
  OTP_SECRET: z.string().min(32),
  ACCESS_TOKEN_TTL_SECONDS: z.coerce
    .number()
    .int()
    .positive()
    .default(15 * 60),
  /** Separate secret for admin panel tokens. Long random string. */
  ADMIN_JWT_SECRET: z.string().min(32),
  /** Address of the admin panel (allowed by CORS). */
  ADMIN_ORIGIN: z.string().default('http://localhost:5173'),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(30),

  /** "console" prints OTP codes to the terminal (development); "eskiz" sends real SMS. */
  SMS_PROVIDER: z.enum(['console', 'eskiz']).default('console'),
  /** Eskiz.uz cabinet login (SMS_PROVIDER=eskiz). */
  ESKIZ_EMAIL: z.string().optional(),
  ESKIZ_PASSWORD: z.string().optional(),
  /** Sender name approved in Eskiz; 4546 is Eskiz's default short number. */
  ESKIZ_FROM: z.string().default('4546'),
  /** 'expo' sends real push notifications, 'log' prints them in the terminal. */
  PUSH_PROVIDER: z.enum(['expo', 'log']).default('expo'),

  /** S3-compatible file storage (SeaweedFS in docker-compose for development). */
  S3_ENDPOINT: z.url(),
  /** Address phones use to reach storage. Optional in development (derived from the request). */
  S3_PUBLIC_ENDPOINT: z.url().optional(),
  /** Public web address for links in QR codes (https://tuzat.uz). Optional in development (derived from the request). */
  PUBLIC_WEB_URL: z.url().optional(),
  S3_REGION: z.string().default('us-east-1'),
  S3_BUCKET: z.string().min(1),
  S3_ACCESS_KEY: z.string().min(1),
  S3_SECRET_KEY: z.string().min(1),

  /** LiveKit Cloud (in-app voice calls). Without these, calls are switched off (503). */
  LIVEKIT_URL: z.string().startsWith('wss://').optional(),
  LIVEKIT_API_KEY: z.string().min(1).optional(),
  LIVEKIT_API_SECRET: z.string().min(1).optional(),

  /** Telegram bot for masters (from @BotFather). Without it the Telegram feature is hidden. */
  TELEGRAM_BOT_TOKEN: z.string().min(20).optional(),
  /** The bot's username without @, e.g. tuzat_usta_bot (for t.me links). */
  TELEGRAM_BOT_USERNAME: z
    .string()
    .regex(/^[A-Za-z0-9_]{5,32}$/)
    .optional(),
  /** Set on a real server: Telegram calls POST /telegram/webhook with this secret. Without it the API polls Telegram itself. */
  TELEGRAM_WEBHOOK_SECRET: z
    .string()
    .regex(/^[A-Za-z0-9_-]{16,256}$/)
    .optional(),

  /** Online escrow (Click/Payme). Off until we have an MChJ and a marketplace contract. */
  ONLINE_PAYMENTS_ENABLED: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  /** 'fake' = development provider that pays instantly; real providers come later. */
  PAYMENT_PROVIDER: z.enum(['fake']).default('fake'),
  /** Platform commission on labor (parts are not charged), percent. */
  COMMISSION_PERCENT: z.coerce.number().min(0).max(30).default(5),
  /** New masters pay no commission for this many days. */
  COMMISSION_FREE_DAYS: z.coerce.number().int().min(0).default(90),
});

export type Env = z.infer<typeof envSchema>;

export function parseEnv(source: NodeJS.ProcessEnv): Env {
  return envSchema.parse(source);
}

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const result = envSchema
    .refine((e) => e.SMS_PROVIDER !== 'eskiz' || (e.ESKIZ_EMAIL && e.ESKIZ_PASSWORD), {
      message: 'SMS_PROVIDER=eskiz needs ESKIZ_EMAIL and ESKIZ_PASSWORD',
      path: ['ESKIZ_EMAIL'],
    })
    .safeParse(source);
  if (!result.success) {
    console.error('Invalid environment variables:', z.prettifyError(result.error));
    process.exit(1);
  }
  return result.data;
}
