import { describe, expect, it } from 'vitest';
import { telegramSettingsSchema } from '@usta/shared';
import { createCatalog, createMaster } from '../../test/fixtures';
import { bearer, login, useTestApp } from '../../test/helpers';

const SECRET = 'test-webhook-secret-123456';
const CHAT = 777001;

describe('Telegram notifications for masters', () => {
  const t = useTestApp();
  let updateId = 1;

  const call = (
    method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
    url: string,
    headers: Record<string, string>,
    payload?: object,
  ) => t.app.inject({ method, url, headers, payload });

  /** A message from a Telegram user to the bot, delivered through the webhook. */
  const botReceives = (text: string, chatId = CHAT, secret = SECRET) =>
    t.app.inject({
      method: 'POST',
      url: '/telegram/webhook',
      headers: { 'x-telegram-bot-api-secret-token': secret },
      payload: { update_id: updateId++, message: { text, chat: { id: chatId, type: 'private' } } },
    });

  async function setup() {
    const c = await createCatalog(t.ctx.prisma);
    const master = await createMaster(t, '+998905556601', {
      categoryIds: [c.plumber.id],
      districtIds: [c.urganch.id],
      name: 'Akmal',
    });
    const customer = await login(t, '+998901112233', 'CUSTOMER');
    return { c, master, cAuth: bearer(customer.accessToken) };
  }

  async function linkTelegram(auth: Record<string, string>, chatId = CHAT) {
    const { url } = (await call('POST', '/master/telegram/link', auth)).json() as { url: string };
    const code = new URL(url).searchParams.get('start')!;
    await botReceives(`/start ${code}`, chatId);
    return { url, code };
  }

  const newRequest = (s: Awaited<ReturnType<typeof setup>>, extra: object = {}) =>
    call('POST', '/requests', s.cAuth, {
      categoryId: s.c.plumber.id,
      districtId: s.c.urganch.id,
      description: 'Kran oqyapti',
      address: 'Al-Xorazmiy 12',
      desiredTime: 'TODAY',
      ...extra,
    });

  it('a master links Telegram with a one-time deep link', async () => {
    const s = await setup();
    const before = telegramSettingsSchema.parse(
      (await call('GET', '/master/telegram', s.master.auth)).json(),
    );
    expect(before).toEqual({ available: true, linked: false, enabled: false });

    const { url, code } = await linkTelegram(s.master.auth);
    expect(url).toMatch(/^https:\/\/t\.me\/tuzat_test_bot\?start=[A-Za-z0-9_-]{32}$/);
    expect(t.telegram.sent.at(-1)).toMatchObject({ chatId: String(CHAT) });
    expect(t.telegram.sent.at(-1)!.html).toContain('Telegram ulandi');

    const after = (await call('GET', '/master/telegram', s.master.auth)).json();
    expect(after).toEqual({ available: true, linked: true, enabled: true });

    // The code works only once; only its hash is stored.
    await botReceives(`/start ${code}`, 999);
    expect(t.telegram.sent.at(-1)!.html).toContain('eskirgan');
    expect(await t.ctx.prisma.telegramLinkCode.count({ where: { codeHash: code } })).toBe(0);
  });

  it('an expired code does not link', async () => {
    const s = await setup();
    const { url } = (await call('POST', '/master/telegram/link', s.master.auth)).json();
    t.clock.advance(16 * 60_000);
    await botReceives(`/start ${new URL(url).searchParams.get('start')}`);
    // (The test access token has expired too, so check the database.)
    expect(await t.ctx.prisma.telegramLink.count()).toBe(0);
    expect(t.telegram.sent.at(-1)!.html).toContain('eskirgan');
  });

  it('only masters; the webhook needs the secret', async () => {
    const s = await setup();
    const asCustomer = await call('POST', '/master/telegram/link', s.cAuth);
    expect(asCustomer.statusCode).toBe(403);
    expect((await botReceives('/start', CHAT, 'wrong-secret-123456789')).statusCode).toBe(404);
    expect(t.telegram.sent).toHaveLength(0);
  });

  it('a new matching request goes to Telegram without the address', async () => {
    const s = await setup();
    await linkTelegram(s.master.auth);
    t.ctx.env.PUBLIC_WEB_URL = 'https://tuzat.uz';
    const other = await createMaster(t, '+998905556602', {
      categoryIds: [s.c.electrician.id],
      districtIds: [s.c.urganch.id],
    });
    await linkTelegram(other.auth, 777002);
    t.telegram.sent = [];

    const id = (await newRequest(s, { recipient: { name: 'Onam', phone: '901234567' } })).json()
      .id as string;
    await t.ctx.background.drain();

    expect(t.telegram.sent).toHaveLength(1); // the electrician gets nothing
    const message = t.telegram.sent[0]!;
    expect(message.chatId).toBe(String(CHAT));
    expect(message.html).toContain('Yangi buyurtma');
    expect(message.html).toContain('Urganch');
    expect(message.html).toContain('Bugun');
    expect(message.html).toContain('Boshqa odam uchun');
    expect(message.html).not.toContain('Al-Xorazmiy');
    expect(message.html).not.toContain('Onam');
    expect(message.button).toEqual({ text: 'Ilovada ochish', url: `https://tuzat.uz/r/${id}` });
  });

  it('the master can switch it off in the app or with /stop', async () => {
    const s = await setup();
    await linkTelegram(s.master.auth);

    const off = await call('PATCH', '/master/telegram', s.master.auth, { enabled: false });
    expect(off.json().enabled).toBe(false);
    t.telegram.sent = [];
    await newRequest(s);
    await t.ctx.background.drain();
    expect(t.telegram.sent).toHaveLength(0);

    await botReceives('/on');
    expect((await call('GET', '/master/telegram', s.master.auth)).json().enabled).toBe(true);
    await botReceives('/stop');
    expect((await call('GET', '/master/telegram', s.master.auth)).json().enabled).toBe(false);

    const unlinked = await call('DELETE', '/master/telegram', s.master.auth);
    expect(unlinked.json()).toEqual({ available: true, linked: false, enabled: false });
  });

  it('a blocked bot switches the link off', async () => {
    const s = await setup();
    await linkTelegram(s.master.auth);
    t.telegram.result = 'blocked';
    await newRequest(s, { isEmergency: true, desiredTime: 'NOW' });
    await t.ctx.background.drain();
    expect(t.telegram.sent.at(-1)!.html).toContain('SHOSHILINCH');
    expect((await call('GET', '/master/telegram', s.master.auth)).json().enabled).toBe(false);
  });

  it('/r/:id opens the request in the master app', async () => {
    const res = await t.app.inject({
      method: 'GET',
      url: '/r/abc123',
      headers: { 'user-agent': 'Mozilla/5.0 (Linux; Android 13)' },
    });
    expect(res.statusCode).toBe(200);
    expect(res.body).toContain('intent://master/request/abc123#Intent;scheme=usta-app');
  });
});
