import { APP_NAME } from '@usta/shared';
import { buildApp } from './app';
import { createContext } from './context';
import { remindAppliances } from './myhome/routes';
import { sweepPayments } from './payments/service';
import { createPrismaClient } from './db';
import { loadEnv } from './env';
import { expireOldRequests } from './requests/expire';
import { ExpoPushSender, LogPushSender } from './push/push';
import { EskizSmsSender } from './sms/eskiz';
import { ConsoleSmsSender } from './sms/sms';
import { S3Storage } from './storage/storage';
import { HttpTelegramBot, LogTelegramBot } from './telegram/bot';
import { handleTelegramUpdate } from './telegram/service';

const env = loadEnv();
const prisma = createPrismaClient(env.DATABASE_URL);
const storage = new S3Storage({
  endpoint: env.S3_ENDPOINT,
  region: env.S3_REGION,
  bucket: env.S3_BUCKET,
  accessKeyId: env.S3_ACCESS_KEY,
  secretAccessKey: env.S3_SECRET_KEY,
});
if (env.NODE_ENV !== 'production') {
  await storage.ensureBucket().catch((error: unknown) => {
    console.warn('File storage is not reachable (is docker compose running?):', error);
  });
}

const push =
  env.PUSH_PROVIDER === 'expo'
    ? new ExpoPushSender((message, error) => console.error(message, error ?? ''))
    : new LogPushSender();

const sms =
  env.SMS_PROVIDER === 'eskiz'
    ? new EskizSmsSender({
        email: env.ESKIZ_EMAIL!,
        password: env.ESKIZ_PASSWORD!,
        from: env.ESKIZ_FROM,
        log: (message) => console.error(message),
      })
    : new ConsoleSmsSender();

// Telegram bot for masters: only with a token from @BotFather (in .env, never in git).
const telegramBot = env.TELEGRAM_BOT_TOKEN
  ? new HttpTelegramBot(env.TELEGRAM_BOT_TOKEN, (message, error) =>
      console.error(message, error ?? ''),
    )
  : null;

const ctx = createContext({
  prisma,
  env,
  sms,
  storage,
  push,
  telegram: telegramBot ?? new LogTelegramBot(),
});

const app = buildApp(ctx, { logger: true });

// Every 5 minutes: expire old requests, release due payments.
const expiryTimer = setInterval(
  () => {
    expireOldRequests(prisma, new Date()).catch((error: unknown) => app.log.error(error));
    // Online payments: reminders and the automatic release after 24 h.
    sweepPayments(ctx).catch((error: unknown) => app.log.error(error));
    // "My home": service reminders for appliances.
    remindAppliances(ctx).catch((error: unknown) => app.log.error(error));
  },
  5 * 60 * 1000,
);

// Real server: Telegram calls our webhook. Development: we ask Telegram ourselves (polling).
let stopTelegram: (() => void) | null = null;
if (telegramBot && env.TELEGRAM_WEBHOOK_SECRET && env.PUBLIC_WEB_URL) {
  await telegramBot.setWebhook(
    `${env.PUBLIC_WEB_URL.replace(/\/$/, '')}/telegram/webhook`,
    env.TELEGRAM_WEBHOOK_SECRET,
  );
} else if (telegramBot) {
  stopTelegram = telegramBot.startPolling((update) => handleTelegramUpdate(ctx, update));
}

app.addHook('onClose', async () => {
  clearInterval(expiryTimer);
  stopTelegram?.();
  // Let notifications that are being sent finish before the database closes.
  await ctx.background.drain();
  await prisma.$disconnect();
});

// Stop cleanly on Ctrl+C or when the hosting platform stops the process.
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    void app.close().then(() => process.exit(0));
  });
}

try {
  await app.listen({ port: env.PORT, host: env.HOST });
  app.log.info(`${APP_NAME} API is running`);
} catch (error) {
  app.log.error(error);
  process.exit(1);
}
