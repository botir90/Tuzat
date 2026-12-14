import { createHash, randomBytes } from 'node:crypto';
import { TELEGRAM_LINK_TTL_MINUTES, type Language } from '@usta/shared';
import { names } from '../catalog/dto';
import type { AppContext } from '../context';
import type { Env } from '../env';
import type { Language as DbLanguage } from '../generated/prisma/client';
import { masterRequestLink } from '../qrcard/routes';
import { languageFromDb } from '../users/dto';
import { escapeHtml, type TelegramUpdate } from './bot';

/** The feature is on only when the server has a bot. */
export const telegramAvailable = (env: Env) =>
  Boolean(env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_BOT_USERNAME);

const hashCode = (code: string) => createHash('sha256').update(code).digest('hex');

/** A fresh one-time link for the app's "Connect Telegram" button. Older codes stop working. */
export async function createLinkUrl(ctx: AppContext, userId: string): Promise<string> {
  // 24 random bytes → 32 characters [A-Za-z0-9_-], allowed in Telegram's ?start= (max 64).
  const code = randomBytes(24).toString('base64url');
  const expiresAt = new Date(ctx.now().getTime() + TELEGRAM_LINK_TTL_MINUTES * 60_000);
  await ctx.prisma.$transaction([
    ctx.prisma.telegramLinkCode.deleteMany({ where: { userId } }),
    ctx.prisma.telegramLinkCode.create({ data: { codeHash: hashCode(code), userId, expiresAt } }),
  ]);
  return `https://t.me/${ctx.env.TELEGRAM_BOT_USERNAME}?start=${code}`;
}

// ---------- Texts (3 languages) ----------

const BOT_TEXTS: Record<
  Language,
  {
    linked: (name: string) => string;
    badCode: string;
    hello: string;
    stopped: string;
    resumed: string;
    notLinked: string;
    help: string;
  }
> = {
  'uz-Latn': {
    linked: (name) =>
      `✅ ${name}, Telegram ulandi. Endi sizga mos yangi buyurtmalar shu yerga keladi.\n\nO‘chirish: /stop · Yoqish: /on`,
    badCode:
      'Havola eskirgan yoki allaqachon ishlatilgan. Tuzat ilovasida “Telegram xabarlari” → “Ulash” tugmasini qayta bosing.',
    hello:
      'Assalomu alaykum! Bu Tuzat ustalari uchun bot: yangi buyurtmalar haqida xabar beradi.\n\nUlash uchun Tuzat ilovasida: Usta → “Telegram xabarlari” → “Ulash”.',
    stopped: '🔕 Xabarlar o‘chirildi. Qayta yoqish: /on',
    resumed: '🔔 Xabarlar yoqildi. O‘chirish: /stop',
    notLinked: 'Bu chat hali ulanmagan. Tuzat ilovasida “Telegram xabarlari” → “Ulash” ni bosing.',
    help: 'Buyruqlar: /stop — xabarlarni o‘chirish, /on — yoqish.',
  },
  'uz-Cyrl': {
    linked: (name) =>
      `✅ ${name}, Telegram уланди. Энди сизга мос янги буюртмалар шу ерга келади.\n\nЎчириш: /stop · Ёқиш: /on`,
    badCode:
      'Ҳавола эскирган ёки аллақачон ишлатилган. Tuzat иловасида “Telegram хабарлари” → “Улаш” тугмасини қайта босинг.',
    hello:
      'Ассалому алайкум! Бу Tuzat усталари учун бот: янги буюртмалар ҳақида хабар беради.\n\nУлаш учун Tuzat иловасида: Уста → “Telegram хабарлари” → “Улаш”.',
    stopped: '🔕 Хабарлар ўчирилди. Қайта ёқиш: /on',
    resumed: '🔔 Хабарлар ёқилди. Ўчириш: /stop',
    notLinked: 'Бу чат ҳали уланмаган. Tuzat иловасида “Telegram хабарлари” → “Улаш” ни босинг.',
    help: 'Буйруқлар: /stop — хабарларни ўчириш, /on — ёқиш.',
  },
  ru: {
    linked: (name) =>
      `✅ ${name}, Telegram подключён. Теперь сюда будут приходить новые подходящие заказы.\n\nВыключить: /stop · Включить: /on`,
    badCode:
      'Ссылка устарела или уже использована. В приложении Tuzat снова нажмите «Уведомления в Telegram» → «Подключить».',
    hello:
      'Здравствуйте! Это бот для мастеров Tuzat: он сообщает о новых заказах.\n\nЧтобы подключить, в приложении Tuzat: Мастер → «Уведомления в Telegram» → «Подключить».',
    stopped: '🔕 Уведомления выключены. Включить снова: /on',
    resumed: '🔔 Уведомления включены. Выключить: /stop',
    notLinked:
      'Этот чат ещё не подключён. В приложении Tuzat нажмите «Уведомления в Telegram» → «Подключить».',
    help: 'Команды: /stop — выключить уведомления, /on — включить.',
  },
};

const REQUEST_TEXTS: Record<
  Language,
  {
    newRequest: string;
    emergency: string;
    direct: string;
    now: string;
    today: string;
    forOther: string;
    footer: string;
    open: string;
  }
> = {
  'uz-Latn': {
    newRequest: '🔔 <b>Yangi buyurtma</b>',
    emergency: '🚨 <b>SHOSHILINCH buyurtma</b>',
    direct: '🔁 <b>Mijoz sizni yana chaqirdi</b>',
    now: 'Hozir',
    today: 'Bugun',
    forOther: 'Boshqa odam uchun',
    footer: 'Taklif yuborish uchun ilovani oching. O‘chirish: /stop',
    open: 'Ilovada ochish',
  },
  'uz-Cyrl': {
    newRequest: '🔔 <b>Янги буюртма</b>',
    emergency: '🚨 <b>ШОШИЛИНЧ буюртма</b>',
    direct: '🔁 <b>Мижоз сизни яна чақирди</b>',
    now: 'Ҳозир',
    today: 'Бугун',
    forOther: 'Бошқа одам учун',
    footer: 'Таклиф юбориш учун иловани очинг. Ўчириш: /stop',
    open: 'Иловада очиш',
  },
  ru: {
    newRequest: '🔔 <b>Новый заказ</b>',
    emergency: '🚨 <b>СРОЧНЫЙ заказ</b>',
    direct: '🔁 <b>Клиент снова вызывает вас</b>',
    now: 'Сейчас',
    today: 'Сегодня',
    forOther: 'Для другого человека',
    footer: 'Чтобы отправить предложение, откройте приложение. Выключить: /stop',
    open: 'Открыть в приложении',
  },
};

const toLanguage = (value: DbLanguage | null) => languageFromDb(value ?? 'uz_Latn');

/** "15.12, 14:00" in Uzbekistan time. */
function formatUzTime(date: Date): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Tashkent',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('day')}.${get('month')}, ${get('hour')}:${get('minute')}`;
}

// ---------- Incoming messages ----------

/** Handles /start <code>, /stop, /on from Telegram (webhook or polling). */
export async function handleTelegramUpdate(ctx: AppContext, update: TelegramUpdate): Promise<void> {
  const message = update.message;
  // Only private chats with the bot; groups are ignored.
  if (!message?.text || message.chat.type !== 'private') return;
  const chatId = String(message.chat.id);
  const [command = '', argument] = message.text.trim().split(/\s+/, 2);
  const { prisma } = ctx;

  const link = await prisma.telegramLink.findUnique({
    where: { chatId },
    include: { user: { select: { language: true } } },
  });
  const chatLanguage = toLanguage(link?.user.language ?? null);
  const reply = (text: string) => ctx.telegram.send(chatId, escapeHtml(text));

  if (command === '/start' && argument) {
    const now = ctx.now();
    const code = await prisma.telegramLinkCode.findUnique({
      where: { codeHash: hashCode(argument) },
      include: { user: true },
    });
    const user = code?.user;
    const valid =
      code &&
      user &&
      code.expiresAt > now &&
      user.role === 'MASTER' &&
      !user.isBlocked &&
      user.deletedAt === null;
    if (!valid) {
      await reply(BOT_TEXTS[chatLanguage].badCode);
      return;
    }
    await prisma.$transaction([
      // One chat ↔ one master: a phone shared by two masters keeps only the newest link.
      prisma.telegramLink.deleteMany({ where: { chatId, userId: { not: user.id } } }),
      prisma.telegramLink.upsert({
        where: { userId: user.id },
        create: { userId: user.id, chatId, enabled: true, linkedAt: now },
        update: { chatId, enabled: true, linkedAt: now },
      }),
      prisma.telegramLinkCode.deleteMany({ where: { userId: user.id } }),
    ]);
    const language = toLanguage(user.language);
    await reply(BOT_TEXTS[language].linked(user.name ?? ''));
    return;
  }

  if (command === '/start') {
    await reply(link ? BOT_TEXTS[chatLanguage].help : BOT_TEXTS[chatLanguage].hello);
    return;
  }
  if (command === '/stop' || command === '/on') {
    if (!link) {
      await reply(BOT_TEXTS[chatLanguage].notLinked);
      return;
    }
    const enabled = command === '/on';
    await prisma.telegramLink.update({ where: { chatId }, data: { enabled } });
    await reply(enabled ? BOT_TEXTS[chatLanguage].resumed : BOT_TEXTS[chatLanguage].stopped);
    return;
  }
  await reply(link ? BOT_TEXTS[chatLanguage].help : BOT_TEXTS[chatLanguage].hello);
}

// ---------- New request → Telegram ----------

/**
 * Sends a short message about a new matching request to these masters' Telegram chats
 * (only linked + enabled ones). The exact address and the customer are never sent.
 */
export async function notifyMastersOnTelegram(
  ctx: AppContext,
  masterIds: string[],
  requestId: string,
  kind: 'new' | 'emergency' | 'direct',
): Promise<void> {
  if (masterIds.length === 0 || !telegramAvailable(ctx.env)) return;
  const [links, request] = await Promise.all([
    ctx.prisma.telegramLink.findMany({
      where: {
        userId: { in: masterIds },
        enabled: true,
        user: { isBlocked: false, deletedAt: null },
      },
      include: { user: { select: { language: true } } },
    }),
    ctx.prisma.request.findUnique({
      where: { id: requestId },
      include: { category: true, district: { include: { region: true } } },
    }),
  ]);
  if (!request || links.length === 0) return;

  for (const link of links) {
    const language = toLanguage(link.user.language);
    const t = REQUEST_TEXTS[language];
    const time =
      request.desiredTime === 'NOW' || request.isEmergency
        ? t.now
        : request.desiredTime === 'TODAY'
          ? t.today
          : request.scheduledAt
            ? formatUzTime(request.scheduledAt)
            : t.today;
    const lines = [
      kind === 'emergency' ? t.emergency : kind === 'direct' ? t.direct : t.newRequest,
      `🔧 ${escapeHtml(names(request.category)[language])}`,
      `📍 ${escapeHtml(names(request.district)[language])}, ${escapeHtml(names(request.district.region)[language])}`,
      `🕐 ${escapeHtml(time)}`,
      request.recipientPhone ? `👤 ${escapeHtml(t.forOther)}` : null,
      '',
      `<i>${escapeHtml(t.footer)}</i>`,
    ].filter((line) => line !== null);
    // The button needs a public https address (PUBLIC_WEB_URL); without it the text is enough.
    const base = ctx.env.PUBLIC_WEB_URL?.replace(/\/$/, '');
    const button = base ? { text: t.open, url: masterRequestLink(base, request.id) } : undefined;
    const result = await ctx.telegram.send(link.chatId, lines.join('\n'), button);
    // The master blocked the bot: stop trying (they can link again from the app).
    if (result === 'blocked') {
      await ctx.prisma.telegramLink.update({
        where: { userId: link.userId },
        data: { enabled: false },
      });
    }
  }
}
