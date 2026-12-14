import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { LANGUAGES, type Language, type MasterQrCard } from '@usta/shared';
import { requireUser } from '../auth/authenticate';
import { names } from '../catalog/dto';
import type { AppContext } from '../context';
import type { Env } from '../env';
import { toMasterCard } from '../jobs/dto';
import { AppError } from '../lib/errors';
import { publicStorageEndpoint } from '../storage/public-endpoint';

/** Android package and link scheme of the app (apps/mobile/app.json). */
export const APP_PACKAGE = 'uz.ustaapp.mobile';
export const APP_SCHEME = 'usta-app';
export const PLAY_STORE_URL = `https://play.google.com/store/apps/details?id=${APP_PACKAGE}`;

const idParams = z.object({ id: z.string().min(1) });
const langQuery = z.object({ lang: z.enum(LANGUAGES).optional() });

/** Public base address for profile links: PUBLIC_WEB_URL, or the address the phone used. */
export function publicWebBase(env: Env, request: FastifyRequest): string {
  if (env.PUBLIC_WEB_URL) return env.PUBLIC_WEB_URL.replace(/\/$/, '');
  return `${request.protocol}://${request.host}`;
}

/** The link inside a master's QR code. */
export const masterProfileLink = (base: string, masterId: string) => `${base}/m/${masterId}`;

/** The "open in the app" link in Telegram messages to masters (a request in the feed). */
export const masterRequestLink = (base: string, requestId: string) => `${base}/r/${requestId}`;

const escape = (text: string) =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const TEXTS: Record<
  Language,
  {
    title: string;
    verified: string;
    jobs: (n: number) => string;
    reviews: (n: number) => string;
    noReviews: string;
    works: string;
    open: string;
    install: string;
    hint: string;
    notFound: string;
    notFoundText: string;
    requestTitle: string;
    requestText: string;
  }
> = {
  'uz-Latn': {
    title: 'Tuzat ustasi',
    verified: 'Tekshirilgan usta',
    jobs: (n) => `${n} ta bajarilgan ish`,
    reviews: (n) => `${n} ta sharh`,
    noReviews: 'Hali sharh yo‘q',
    works: 'Ishlaydigan joylari',
    open: 'Ilovada ochish',
    install: 'Tuzat ilovasini o‘rnatish',
    hint: 'Ustaga so‘rov yuborish, narx va sharhlarni ko‘rish uchun Tuzat ilovasini oching.',
    notFound: 'Usta topilmadi',
    notFoundText: 'Bu usta hozir Tuzatda ishlamayapti. Ilovada boshqa ustalarni topasiz.',
    requestTitle: 'Yangi buyurtma',
    requestText: 'Buyurtmani ko‘rish va taklif yuborish uchun Tuzat ilovasini oching.',
  },
  'uz-Cyrl': {
    title: 'Tuzat устаси',
    verified: 'Текширилган уста',
    jobs: (n) => `${n} та бажарилган иш`,
    reviews: (n) => `${n} та шарҳ`,
    noReviews: 'Ҳали шарҳ йўқ',
    works: 'Ишлайдиган жойлари',
    open: 'Иловада очиш',
    install: 'Tuzat иловасини ўрнатиш',
    hint: 'Устага сўров юбориш, нарх ва шарҳларни кўриш учун Tuzat иловасини очинг.',
    notFound: 'Уста топилмади',
    notFoundText: 'Бу уста ҳозир Tuzatда ишламаяпти. Иловада бошқа усталарни топасиз.',
    requestTitle: 'Янги буюртма',
    requestText: 'Буюртмани кўриш ва таклиф юбориш учун Tuzat иловасини очинг.',
  },
  ru: {
    title: 'Мастер Tuzat',
    verified: 'Проверенный мастер',
    jobs: (n) => `Выполнено работ: ${n}`,
    reviews: (n) => `Отзывов: ${n}`,
    noReviews: 'Пока нет отзывов',
    works: 'Где работает',
    open: 'Открыть в приложении',
    install: 'Установить приложение Tuzat',
    hint: 'Откройте приложение Tuzat, чтобы отправить мастеру заявку и посмотреть цены и отзывы.',
    notFound: 'Мастер не найден',
    notFoundText:
      'Этот мастер сейчас не работает в Tuzat. В приложении вы найдёте других мастеров.',
    requestTitle: 'Новый заказ',
    requestText: 'Откройте приложение Tuzat, чтобы посмотреть заказ и отправить предложение.',
  },
};

const LANG_LABEL: Record<Language, string> = {
  'uz-Latn': 'O‘zbekcha',
  'uz-Cyrl': 'Ўзбекча',
  ru: 'Русский',
};

/** ?lang=..., otherwise Russian for Russian phones, otherwise Uzbek (Latin). */
function pickLanguage(request: FastifyRequest): Language {
  const { lang } = langQuery.parse(request.query);
  if (lang) return lang;
  const accept = String(request.headers['accept-language'] ?? '').toLowerCase();
  return accept.startsWith('ru') ? 'ru' : 'uz-Latn';
}

/** "Open in app": an Android intent link falls back to the Play Store when the app is missing. */
function openAppHref(request: FastifyRequest, path: string): string {
  const ua = String(request.headers['user-agent'] ?? '');
  if (/android/i.test(ua)) {
    return `intent://${path}#Intent;scheme=${APP_SCHEME};package=${APP_PACKAGE};S.browser_fallback_url=${encodeURIComponent(PLAY_STORE_URL)};end`;
  }
  return `${APP_SCHEME}://${path}`;
}

interface PageData {
  name: string;
  photoUrl: string | null;
  verified: boolean;
  trades: string[];
  districts: string[];
  ratingAvg: number;
  ratingCount: number;
  completedJobs: number;
  openHref: string;
}

function page(lang: Language, path: string, title: string, body: string): string {
  const switcher = LANGUAGES.map((l) =>
    l === lang
      ? `<strong>${LANG_LABEL[l]}</strong>`
      : `<a href="${path}?lang=${l}">${LANG_LABEL[l]}</a>`,
  ).join(' · ');
  return `<!doctype html>
<html lang="${lang.startsWith('uz') ? 'uz' : 'ru'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title)}</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#F6F7F4;color:#15201E;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;line-height:1.5}
main{max-width:480px;margin:0 auto;padding:20px 16px 40px}
.brand{display:flex;align-items:center;justify-content:space-between;margin-bottom:20px}
.logo{font-weight:800;font-size:24px;letter-spacing:-.5px;color:#0F6B5C}
.langs{font-size:13px;color:#4F5B59}.langs a{color:#0F6B5C}
.card{background:#fff;border-radius:20px;padding:24px 20px;box-shadow:0 6px 20px rgba(21,32,30,.08);text-align:center}
.avatar{width:96px;height:96px;border-radius:50%;object-fit:cover;background:#E3F1EE;color:#0F6B5C;font-weight:800;font-size:36px;display:flex;align-items:center;justify-content:center;margin:0 auto 12px}
h1{font-size:24px;margin:0 0 4px}
.trade{color:#4F5B59;margin:0 0 12px}
.badge{display:inline-block;background:#E3F1EE;color:#0A4F44;border-radius:999px;padding:4px 12px;font-size:13px;font-weight:600;margin-bottom:12px}
.stats{display:flex;justify-content:center;gap:16px;flex-wrap:wrap;font-size:15px;margin-bottom:8px}
.star{color:#C77700;font-weight:700}
.muted{color:#5B6866;font-size:14px}
.btn{display:block;text-align:center;text-decoration:none;border-radius:14px;padding:16px;font-weight:700;font-size:17px;margin-top:12px}
.primary{background:#0F6B5C;color:#fff}.secondary{background:#E3F1EE;color:#0F6B5C}
</style>
</head>
<body><main>
<div class="brand"><span class="logo">Tuzat</span><span class="langs">${switcher}</span></div>
${body}
</main></body></html>`;
}

function renderMasterPage(lang: Language, path: string, d: PageData): string {
  const t = TEXTS[lang];
  const initial = escape((d.name.trim()[0] ?? 'T').toUpperCase());
  const avatar = d.photoUrl
    ? `<img class="avatar" src="${escape(d.photoUrl)}" alt="">`
    : `<div class="avatar">${initial}</div>`;
  const rating =
    d.ratingCount > 0
      ? `<span class="star">★ ${d.ratingAvg.toFixed(1)}</span><span>${escape(t.reviews(d.ratingCount))}</span>`
      : `<span class="muted">${escape(t.noReviews)}</span>`;
  const body = `<div class="card">
${avatar}
<h1>${escape(d.name)}</h1>
<p class="trade">${escape(d.trades.join(', '))}</p>
${d.verified ? `<span class="badge">✓ ${escape(t.verified)}</span>` : ''}
<div class="stats">${rating}<span>${escape(t.jobs(d.completedJobs))}</span></div>
${d.districts.length ? `<p class="muted">${escape(t.works)}: ${escape(d.districts.join(', '))}</p>` : ''}
</div>
<a class="btn primary" href="${escape(d.openHref)}">${escape(t.open)}</a>
<a class="btn secondary" href="${escape(PLAY_STORE_URL)}">${escape(t.install)}</a>
<p class="muted" style="text-align:center;margin-top:16px">${escape(t.hint)}</p>`;
  return page(lang, path, `${d.name} — ${t.title}`, body);
}

function renderNotFound(lang: Language, path: string): string {
  const t = TEXTS[lang];
  return page(
    lang,
    path,
    t.notFound,
    `<div class="card"><h1>${escape(t.notFound)}</h1><p class="muted">${escape(t.notFoundText)}</p></div>
<a class="btn primary" href="${escape(PLAY_STORE_URL)}">${escape(t.install)}</a>`,
  );
}

function sendHtml(reply: FastifyReply, status: number, html: string) {
  return reply
    .code(status)
    .header(
      'content-security-policy',
      "default-src 'none'; img-src https: http: data:; style-src 'unsafe-inline'",
    )
    .type('text/html; charset=utf-8')
    .send(html);
}

/**
 * Master QR card (M8 feature 3):
 * - GET /master/qr-card: the verified master's link and card data for the printable card.
 * - GET /m/:id: the public page the QR opens (no phone number on it; "open in app" + install).
 */
export function registerQrCardRoutes(app: FastifyInstance, ctx: AppContext): void {
  const { prisma, storage } = ctx;

  /** Only verified, not blocked, not deleted masters have a public profile. */
  const findPublicMaster = (id: string) =>
    prisma.user.findFirst({
      where: {
        id,
        isBlocked: false,
        deletedAt: null,
        masterProfile: { verificationStatus: 'VERIFIED' },
      },
      include: {
        masterProfile: {
          include: {
            categories: { orderBy: { sortOrder: 'asc' } },
            districts: { orderBy: { sortOrder: 'asc' } },
          },
        },
      },
    });

  app.get('/master/qr-card', async (request): Promise<MasterQrCard> => {
    const user = await requireUser(ctx, request);
    if (user.role !== 'MASTER') throw new AppError('NOT_A_MASTER', 403);
    const master = await findPublicMaster(user.id);
    if (!master?.masterProfile) throw new AppError('MASTER_NOT_VERIFIED', 403);
    const firstCategory = master.masterProfile.categories[0];
    return {
      url: masterProfileLink(publicWebBase(ctx.env, request), master.id),
      master: await toMasterCard(master, storage, publicStorageEndpoint(ctx.env, request)),
      categoryName: firstCategory ? names(firstCategory) : null,
    };
  });

  app.get('/m/:id', async (request, reply) => {
    const { id } = idParams.parse(request.params);
    const lang = pickLanguage(request);
    const path = `/m/${encodeURIComponent(id)}`;
    const master = await findPublicMaster(id);
    const profile = master?.masterProfile;
    if (!master || !profile) return sendHtml(reply, 404, renderNotFound(lang, path));
    const card = await toMasterCard(master, storage, publicStorageEndpoint(ctx.env, request));
    return sendHtml(
      reply,
      200,
      renderMasterPage(lang, path, {
        name: master.name ?? TEXTS[lang].title,
        photoUrl: card.photoUrl,
        verified: card.verified,
        trades: profile.categories.map((c) => names(c)[lang]),
        districts: profile.districts.map((d) => names(d)[lang]),
        ratingAvg: profile.ratingAvg,
        ratingCount: profile.ratingCount,
        completedJobs: profile.completedJobsCount,
        openHref: openAppHref(request, `masters/${master.id}`),
      }),
    );
  });

  /**
   * Opens a request in the master app (button in Telegram messages). Shows nothing about the
   * request itself: the app checks that this master may see it.
   */
  app.get('/r/:id', async (request, reply) => {
    const { id } = idParams.parse(request.params);
    const lang = pickLanguage(request);
    const t = TEXTS[lang];
    const openHref = openAppHref(request, `master/request/${encodeURIComponent(id)}`);
    const body = `<div class="card"><h1>${escape(t.requestTitle)}</h1><p class="muted">${escape(t.requestText)}</p></div>
<a class="btn primary" href="${escape(openHref)}">${escape(t.open)}</a>
<a class="btn secondary" href="${escape(PLAY_STORE_URL)}">${escape(t.install)}</a>`;
    return sendHtml(reply, 200, page(lang, `/r/${encodeURIComponent(id)}`, t.requestTitle, body));
  });
}
