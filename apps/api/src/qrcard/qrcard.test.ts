import { describe, expect, it } from 'vitest';
import { masterQrCardSchema } from '@usta/shared';
import { createCatalog, createMaster } from '../../test/fixtures';
import { bearer, login, useTestApp } from '../../test/helpers';
import { PLAY_STORE_URL } from './routes';

describe('master QR card', () => {
  const t = useTestApp();

  async function setup(verified = true) {
    const catalog = await createCatalog(t.ctx.prisma);
    const master = await createMaster(t, '+998901112233', {
      categoryIds: [catalog.plumber.id, catalog.electrician.id],
      districtIds: [catalog.urganch.id],
      name: 'Akmal <Karimov>',
      verified,
    });
    return { catalog, master };
  }

  const page = (id: string, headers: Record<string, string> = {}, query = '') =>
    t.app.inject({ method: 'GET', url: `/m/${id}${query}`, headers });

  it('a verified master gets the link and card data', async () => {
    const { master } = await setup();
    const res = await t.app.inject({ method: 'GET', url: '/master/qr-card', headers: master.auth });
    expect(res.statusCode).toBe(200);
    const card = masterQrCardSchema.parse(res.json());
    expect(card.url).toMatch(new RegExp(`/m/${master.userId}$`));
    expect(card.master.name).toBe('Akmal <Karimov>');
    expect(card.categoryName?.['uz-Latn']).toBe('Santexnik');
  });

  it('not before verification, and not for customers', async () => {
    const { master } = await setup(false);
    const res = await t.app.inject({ method: 'GET', url: '/master/qr-card', headers: master.auth });
    expect(res.statusCode).toBe(403);
    expect(res.json().error.code).toBe('MASTER_NOT_VERIFIED');

    const customer = await login(t, '+998907778899', 'CUSTOMER');
    const asCustomer = await t.app.inject({
      method: 'GET',
      url: '/master/qr-card',
      headers: bearer(customer.accessToken),
    });
    expect(asCustomer.statusCode).toBe(403);
  });

  it('the public page shows the master safely, without the phone number', async () => {
    const { master } = await setup();
    const res = await page(master.userId);
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toContain('text/html');
    expect(res.headers['content-security-policy']).toContain("default-src 'none'");
    // Escaped name, both trades, district, install button.
    expect(res.body).toContain('Akmal &lt;Karimov&gt;');
    expect(res.body).not.toContain('<Karimov>');
    expect(res.body).toContain('Santexnik, Elektrik');
    expect(res.body).toContain('Urganch');
    expect(res.body).toContain(PLAY_STORE_URL);
    expect(res.body).not.toContain('901112233');
  });

  it('Android gets an intent link that falls back to the Play Store', async () => {
    const { master } = await setup();
    const android = await page(master.userId, { 'user-agent': 'Mozilla/5.0 (Linux; Android 14)' });
    expect(android.body).toContain(`intent://masters/${master.userId}#Intent;scheme=usta-app`);
    const other = await page(master.userId, { 'user-agent': 'Mozilla/5.0 (iPhone)' });
    expect(other.body).toContain(`usta-app://masters/${master.userId}`);
  });

  it('speaks the chosen language', async () => {
    const { master } = await setup();
    expect((await page(master.userId, {}, '?lang=ru')).body).toContain('Открыть в приложении');
    expect((await page(master.userId, { 'accept-language': 'ru-RU,ru' })).body).toContain(
      'Открыть в приложении',
    );
    expect((await page(master.userId, {}, '?lang=uz-Cyrl')).body).toContain('Иловада очиш');
    expect((await page(master.userId)).body).toContain('Ilovada ochish');
  });

  it('unverified, blocked or unknown masters get a friendly 404 page', async () => {
    const { master } = await setup(false);
    expect((await page(master.userId)).statusCode).toBe(404);
    expect((await page('nope')).body).toContain('Usta topilmadi');

    await t.ctx.prisma.masterProfile.update({
      where: { userId: master.userId },
      data: { verificationStatus: 'VERIFIED' },
    });
    await t.ctx.prisma.user.update({ where: { id: master.userId }, data: { isBlocked: true } });
    expect((await page(master.userId)).statusCode).toBe(404);
  });
});
