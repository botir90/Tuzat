import { timingSafeEqual } from 'node:crypto';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { telegramToggleSchema, type TelegramLinkDto, type TelegramSettings } from '@usta/shared';
import { requireUser } from '../auth/authenticate';
import type { AppContext } from '../context';
import { AppError, notFound } from '../lib/errors';
import type { TelegramUpdate } from './bot';
import { createLinkUrl, handleTelegramUpdate, telegramAvailable } from './service';

const sameSecret = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

/**
 * Telegram notifications for masters (M8 feature 5):
 * - GET/PATCH/DELETE /master/telegram: status, on/off, unlink
 * - POST /master/telegram/link: one-time t.me deep link
 * - POST /telegram/webhook: updates from Telegram on a real server (secret header)
 */
export function registerTelegramRoutes(app: FastifyInstance, ctx: AppContext): void {
  const { prisma } = ctx;

  async function requireMaster(request: FastifyRequest) {
    const user = await requireUser(ctx, request);
    if (user.role !== 'MASTER') throw new AppError('NOT_A_MASTER', 403);
    return user;
  }

  async function settings(userId: string): Promise<TelegramSettings> {
    const link = await prisma.telegramLink.findUnique({ where: { userId } });
    return {
      available: telegramAvailable(ctx.env),
      linked: Boolean(link),
      enabled: link?.enabled ?? false,
    };
  }

  app.get('/master/telegram', async (request): Promise<TelegramSettings> => {
    const user = await requireMaster(request);
    return settings(user.id);
  });

  app.post('/master/telegram/link', async (request): Promise<TelegramLinkDto> => {
    const user = await requireMaster(request);
    if (!telegramAvailable(ctx.env)) throw new AppError('TELEGRAM_OFF', 503);
    return { url: await createLinkUrl(ctx, user.id) };
  });

  app.patch('/master/telegram', async (request): Promise<TelegramSettings> => {
    const user = await requireMaster(request);
    const { enabled } = telegramToggleSchema.parse(request.body);
    const { count } = await prisma.telegramLink.updateMany({
      where: { userId: user.id },
      data: { enabled },
    });
    if (count === 0) throw notFound();
    return settings(user.id);
  });

  app.delete('/master/telegram', async (request): Promise<TelegramSettings> => {
    const user = await requireMaster(request);
    await prisma.telegramLink.deleteMany({ where: { userId: user.id } });
    return settings(user.id);
  });

  app.post('/telegram/webhook', async (request, reply) => {
    const secret = ctx.env.TELEGRAM_WEBHOOK_SECRET;
    const given = request.headers['x-telegram-bot-api-secret-token'];
    // Without the right secret anybody could pretend to be Telegram.
    if (!secret || typeof given !== 'string' || !sameSecret(given, secret)) throw notFound();
    await handleTelegramUpdate(ctx, request.body as TelegramUpdate);
    return reply.code(200).send({ ok: true });
  });
}
