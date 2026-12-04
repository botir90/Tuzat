import type { Language } from '@usta/shared';
import type { Language as DbLanguage } from '../generated/prisma/client';
import type { AppContext } from '../context';
import type { PushMessage } from './push';
import { languageFromDb } from '../users/dto';

/** Notification texts in the three app languages. {{name}} placeholders are filled in. */
const TEXTS = {
  newRequest: {
    'uz-Latn': { title: 'Yangi buyurtma', body: '{{category}} — {{district}}' },
    'uz-Cyrl': { title: 'Янги буюртма', body: '{{category}} — {{district}}' },
    ru: { title: 'Новый заказ', body: '{{category}} — {{district}}' },
  },
  newEmergencyRequest: {
    'uz-Latn': { title: 'SHOSHILINCH: {{category}}', body: '{{district}} · hozir usta kerak' },
    'uz-Cyrl': { title: 'ШОШИЛИНЧ: {{category}}', body: '{{district}} · ҳозир уста керак' },
    ru: { title: 'СРОЧНО: {{category}}', body: '{{district}} · мастер нужен сейчас' },
  },
  applianceService: {
    'uz-Latn': { title: '{{name}}: xizmat vaqti keldi', body: 'Ustani bir bosishda chaqiring.' },
    'uz-Cyrl': { title: '{{name}}: хизмат вақти келди', body: 'Устани бир босишда чақиринг.' },
    ru: { title: '{{name}}: пора на обслуживание', body: 'Вызовите мастера в одно касание.' },
  },
  directRequest: {
    'uz-Latn': {
      title: 'Mijoz sizni yana chaqirdi',
      body: '{{category}} — {{district}}. Taklif yuboring.',
    },
    'uz-Cyrl': {
      title: 'Мижоз сизни яна чақирди',
      body: '{{category}} — {{district}}. Таклиф юборинг.',
    },
    ru: {
      title: 'Клиент снова зовёт вас',
      body: '{{category}} — {{district}}. Отправьте предложение.',
    },
  },
  newOffer: {
    'uz-Latn': { title: 'Yangi taklif', body: "{{master}}: {{price}} so'm" },
    'uz-Cyrl': { title: 'Янги таклиф', body: '{{master}}: {{price}} сўм' },
    ru: { title: 'Новое предложение', body: '{{master}}: {{price}} сум' },
  },
  offerAccepted: {
    'uz-Latn': { title: 'Taklifingiz qabul qilindi!', body: '{{category}} — {{district}}' },
    'uz-Cyrl': { title: 'Таклифингиз қабул қилинди!', body: '{{category}} — {{district}}' },
    ru: { title: 'Ваше предложение принято!', body: '{{category}} — {{district}}' },
  },
  jobStatus: {
    'uz-Latn': { title: "Ish holati o'zgardi", body: '{{status}}' },
    'uz-Cyrl': { title: 'Иш ҳолати ўзгарди', body: '{{status}}' },
    ru: { title: 'Статус работы изменился', body: '{{status}}' },
  },
  priceChange: {
    'uz-Latn': {
      title: "Usta narxni o'zgartirmoqchi",
      body: "Yangi narx: {{price}} so'm. Tasdiqlang yoki rad eting.",
    },
    'uz-Cyrl': {
      title: 'Уста нархни ўзгартирмоқчи',
      body: 'Янги нарх: {{price}} сўм. Тасдиқланг ёки рад этинг.',
    },
    ru: {
      title: 'Мастер предлагает новую цену',
      body: 'Новая цена: {{price}} сум. Подтвердите или отклоните.',
    },
  },
  priceChangeAnswered: {
    'uz-Latn': { title: 'Mijoz javob berdi', body: '{{answer}}' },
    'uz-Cyrl': { title: 'Мижоз жавоб берди', body: '{{answer}}' },
    ru: { title: 'Клиент ответил', body: '{{answer}}' },
  },
  newReview: {
    'uz-Latn': { title: 'Yangi baho', body: '{{stars}} ★ — {{category}}' },
    'uz-Cyrl': { title: 'Янги баҳо', body: '{{stars}} ★ — {{category}}' },
    ru: { title: 'Новая оценка', body: '{{stars}} ★ — {{category}}' },
  },
  masterVerified: {
    'uz-Latn': {
      title: 'Profilingiz tasdiqlandi!',
      body: "Endi buyurtmalarni ko'rishingiz va taklif yuborishingiz mumkin.",
    },
    'uz-Cyrl': {
      title: 'Профилингиз тасдиқланди!',
      body: 'Энди буюртмаларни кўришингиз ва таклиф юборишингиз мумкин.',
    },
    ru: {
      title: 'Ваш профиль подтверждён!',
      body: 'Теперь вы можете видеть заказы и отправлять предложения.',
    },
  },
  masterRejected: {
    'uz-Latn': { title: 'Profil tasdiqlanmadi', body: '{{reason}}' },
    'uz-Cyrl': { title: 'Профиль тасдиқланмади', body: '{{reason}}' },
    ru: { title: 'Профиль не подтверждён', body: '{{reason}}' },
  },
  guaranteeClaim: {
    'uz-Latn': {
      title: 'Kafolat: muammo qaytdi',
      body: "{{category}}. Mijoz bilan bog'lanib, bepul qayta tashrif kelishing.",
    },
    'uz-Cyrl': {
      title: 'Кафолат: муаммо қайтди',
      body: '{{category}}. Мижоз билан боғланиб, бепул қайта ташриф келишинг.',
    },
    ru: {
      title: 'Гарантия: проблема вернулась',
      body: '{{category}}. Свяжитесь с клиентом и договоритесь о бесплатном визите.',
    },
  },
  chatMessage: {
    'uz-Latn': { title: '{{name}}', body: '{{preview}}' },
    'uz-Cyrl': { title: '{{name}}', body: '{{preview}}' },
    ru: { title: '{{name}}', body: '{{preview}}' },
  },
  incomingCall: {
    'uz-Latn': { title: "Qo'ng'iroq: {{name}}", body: 'Javob berish uchun bosing' },
    'uz-Cyrl': { title: 'Қўнғироқ: {{name}}', body: 'Жавоб бериш учун босинг' },
    ru: { title: 'Звонок: {{name}}', body: 'Нажмите, чтобы ответить' },
  },
  missedCall: {
    'uz-Latn': { title: "O'tkazib yuborilgan qo'ng'iroq", body: '{{name}}' },
    'uz-Cyrl': { title: 'Ўтказиб юборилган қўнғироқ', body: '{{name}}' },
    ru: { title: 'Пропущенный звонок', body: '{{name}}' },
  },
  paymentReminder: {
    'uz-Latn': {
      title: 'Ish yaxshi bajarildimi?',
      body: "Tasdiqlang yoki muammo haqida yozing. Javob bo'lmasa, pul tez orada ustaga o'tadi.",
    },
    'uz-Cyrl': {
      title: 'Иш яхши бажарилдими?',
      body: 'Тасдиқланг ёки муаммо ҳақида ёзинг. Жавоб бўлмаса, пул тез орада устага ўтади.',
    },
    ru: {
      title: 'Работа выполнена хорошо?',
      body: 'Подтвердите или сообщите о проблеме. Без ответа деньги скоро уйдут мастеру.',
    },
  },
} satisfies Record<string, Record<Language, { title: string; body: string }>>;

export type NotificationKind = keyof typeof TEXTS;

function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => values[key] ?? '');
}

/**
 * Sends a notification to all phones of the given users, each in their own language.
 * `values` may depend on the language (e.g. category names), so it is a function.
 */
export async function notifyUsers(
  ctx: AppContext,
  userIds: string[],
  kind: NotificationKind,
  values: (language: Language) => Record<string, string>,
  data: Record<string, string>,
  delivery: Pick<PushMessage, 'priority' | 'channelId'> = {},
): Promise<void> {
  if (userIds.length === 0) return;
  const tokens = await ctx.prisma.pushToken.findMany({
    where: { userId: { in: userIds } },
    include: { user: { select: { language: true } } },
  });
  const messages = tokens.map(({ token, user }) => {
    const language = languageFromDb((user.language ?? 'uz_Latn') as DbLanguage);
    const text = TEXTS[kind][language];
    const filled = values(language);
    return {
      to: token,
      title: fill(text.title, filled),
      body: fill(text.body, filled),
      data,
      ...delivery,
    };
  });
  await ctx.push.send(messages);
}

/** Fire-and-forget: the user's action must not wait for (or fail because of) a push. */
export function notifyInBackground(ctx: AppContext, work: Promise<void>): void {
  ctx.background.run(work);
}
