import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { LANGUAGES, type Language } from '@usta/shared';
import { PRIVACY, type LegalPage } from './texts';

const langQuery = z.object({ lang: z.enum(LANGUAGES).optional() });

const escape = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const LANG_LABEL: Record<Language, string> = {
  'uz-Latn': 'O‘zbekcha',
  'uz-Cyrl': 'Ўзбекча',
  ru: 'Русский',
};

/** A plain, readable page (no scripts, no external files). */
function renderPage(page: LegalPage, lang: Language, path: string, onlyHeading?: string): string {
  const sections = onlyHeading
    ? page.sections.filter((s) => s.heading === onlyHeading)
    : page.sections;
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
<title>${escape(page.title)}</title>
<style>
body{margin:0;background:#F6F7F4;color:#15201E;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;line-height:1.55}
main{max-width:720px;margin:0 auto;padding:24px 16px 48px}
h1{font-size:24px;margin:8px 0 4px}h2{font-size:18px;margin:28px 0 8px}
.muted{color:#4F5B59;font-size:14px}a{color:#0F6B5C}
</style>
</head>
<body><main>
<p class="muted">${switcher}</p>
<h1>${escape(page.title)}</h1>
<p class="muted">${escape(page.updated)}</p>
${sections
  .map(
    (s) =>
      `<h2>${escape(s.heading)}</h2>\n${s.paragraphs.map((p) => `<p>${escape(p)}</p>`).join('\n')}`,
  )
  .join('\n')}
</main></body></html>`;
}

/**
 * Public pages for the Play Store listing:
 * /privacy (privacy policy) and /account-deletion (how to delete the account).
 */
export function registerLegalRoutes(app: FastifyInstance): void {
  app.get('/privacy', async (request, reply) => {
    const { lang = 'uz-Latn' } = langQuery.parse(request.query);
    return reply.type('text/html; charset=utf-8').send(renderPage(PRIVACY[lang], lang, '/privacy'));
  });

  app.get('/account-deletion', async (request, reply) => {
    const { lang = 'uz-Latn' } = langQuery.parse(request.query);
    const page = PRIVACY[lang];
    const heading = page.sections.at(-1)!.heading;
    return reply
      .type('text/html; charset=utf-8')
      .send(renderPage(page, lang, '/account-deletion', heading));
  });
}
