import { describe, expect, it } from 'vitest';
import { myMasterDtoSchema, requestDtoSchema } from '@usta/shared';
import { createJob, createMaster } from '../../test/fixtures';
import { useTestApp } from '../../test/helpers';

describe('call this master again', () => {
  const t = useTestApp();
  const call = (
    method: 'GET' | 'POST',
    url: string,
    headers: Record<string, string>,
    payload?: object,
  ) => t.app.inject({ method, url, headers, payload });
  const feedIds = async (headers: Record<string, string>) =>
    (await call('GET', '/master/feed', headers)).json().map((r: { id: string }) => r.id);

  /** A finished job + a second master who works in the same trade and district. */
  async function setup() {
    const s = await createJob(t);
    const other = await createMaster(t, '+998905550000', {
      categoryIds: [s.catalog.plumber.id],
      districtIds: [s.catalog.urganch.id],
      name: 'Boshqa Usta',
    });
    await call('POST', '/push-tokens', s.master.auth, {
      token: 'ExponentPushToken[master]',
      platform: 'android',
    });
    return { ...s, other };
  }

  const newRequest = (s: Awaited<ReturnType<typeof setup>>, extra: object = {}) =>
    call('POST', '/requests', s.customerAuth, {
      categoryId: s.catalog.plumber.id,
      districtId: s.catalog.urganch.id,
      description: 'Yana kran oqyapti',
      address: 'Al-Xorazmiy 12',
      desiredTime: 'TODAY',
      masterId: s.master.userId,
      ...extra,
    });

  it('only the chosen master sees the request and gets a push; he can send an offer', async () => {
    const s = await setup();
    const res = await newRequest(s);
    expect(res.statusCode).toBe(201);
    const created = requestDtoSchema.parse(res.json());
    expect(created.preferredMaster).toEqual({ id: s.master.userId, name: 'Akmal Karimov' });

    expect(await feedIds(s.master.auth)).toContain(created.id);
    expect(await feedIds(s.other.auth)).not.toContain(created.id);

    await t.ctx.background.drain();
    expect(t.push.sent.find((p) => p.title === 'Mijoz sizni yana chaqirdi')).toMatchObject({
      to: 'ExponentPushToken[master]',
      data: { requestId: created.id },
    });

    const offer = await call('POST', `/master/requests/${created.id}/offers`, s.master.auth, {
      price: 100_000,
      arrivalAt: '2026-01-02T10:00:00.000Z',
    });
    expect(offer.statusCode).toBe(201);
  });

  it('reaches the master even outside his districts', async () => {
    const s = await setup();
    const res = await newRequest(s, { districtId: s.catalog.xiva.id });
    expect(await feedIds(s.master.auth)).toContain(res.json().id);
  });

  it('the customer can open it to all masters', async () => {
    const s = await setup();
    const id = (await newRequest(s)).json().id;
    const opened = await call('POST', `/requests/${id}/open-to-all`, s.customerAuth);
    expect(opened.json().preferredMaster).toBeNull();
    expect(await feedIds(s.other.auth)).toContain(id);
  });

  it('refuses a master who is not working with us', async () => {
    const s = await setup();
    await t.ctx.prisma.masterProfile.update({
      where: { userId: s.master.userId },
      data: { verificationStatus: 'PENDING' },
    });
    const res = await newRequest(s);
    expect(res.statusCode).toBe(409);
    expect(res.json().error.code).toBe('MASTER_NOT_AVAILABLE');
  });

  it('"Your masters" lists masters from finished jobs, latest first', async () => {
    const s = await setup();
    const res = await call('GET', '/me/my-masters', s.customerAuth);
    const list = res.json().map((m: unknown) => myMasterDtoSchema.parse(m));
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({
      id: s.master.userId,
      jobsTogether: 1,
      canCall: true,
      lastCategory: { id: s.catalog.plumber.id },
    });
  });
});
