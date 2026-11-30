import { describe, expect, it } from 'vitest';
import { applianceDtoSchema, masterPublicDtoSchema } from '@usta/shared';
import { createJob } from '../../test/fixtures';
import { bearer, login, useTestApp } from '../../test/helpers';
import { remindAppliances } from './routes';

describe('M6.9 part B: emergency, badges, before/after, my home', () => {
  const t = useTestApp();
  const call = (
    method: 'GET' | 'POST' | 'PUT' | 'DELETE',
    url: string,
    headers: Record<string, string>,
    payload?: object,
  ) => t.app.inject({ method, url, headers, payload });

  describe('24/7 emergency', () => {
    it('is always "now", shows first in the feed and rings loudly', async () => {
      const s = await createJob(t, { finish: false });
      await call('POST', '/push-tokens', s.master.auth, {
        token: 'ExponentPushToken[master]',
        platform: 'android',
      });
      const other = bearer((await login(t, '+998907770022', 'CUSTOMER')).accessToken);
      const base = {
        categoryId: s.catalog.plumber.id,
        districtId: s.catalog.urganch.id,
        description: 'Suv toshdi',
        address: 'Al-Xorazmiy 5',
      };
      const normal = await call('POST', '/requests', other, { ...base, desiredTime: 'TODAY' });
      t.clock.advance(60_000);
      const wrong = await call('POST', '/requests', other, {
        ...base,
        desiredTime: 'TODAY',
        isEmergency: true,
      });
      expect(wrong.statusCode).toBe(400);
      const urgent = await call('POST', '/requests', other, {
        ...base,
        desiredTime: 'NOW',
        isEmergency: true,
      });
      expect(urgent.json().isEmergency).toBe(true);
      t.clock.advance(60_000);
      const later = await call('POST', '/requests', other, { ...base, desiredTime: 'TODAY' });

      const feed = (await call('GET', '/master/feed', s.master.auth)).json();
      expect(feed.map((r: { id: string }) => r.id)).toEqual([
        urgent.json().id,
        later.json().id,
        normal.json().id,
      ]);
      await t.ctx.background.drain();
      const ring = t.push.sent.find((p) => p.title.startsWith('SHOSHILINCH'));
      expect(ring).toMatchObject({ priority: 'high', channelId: 'calls' });
    });
  });

  describe('badges', () => {
    it('TOP, verified and "on time" come from real reviews', async () => {
      const s = await createJob(t);
      await call('POST', `/jobs/${s.jobId}/review`, s.customerAuth, {
        stars: 5,
        tags: ['ON_TIME'],
      });
      const profile = await t.ctx.prisma.masterProfile.findUniqueOrThrow({
        where: { userId: s.master.userId },
      });
      expect(profile.onTimeCount).toBe(1);

      // One review is too few for TOP / on time.
      let res = await t.app.inject({ method: 'GET', url: `/masters/${s.master.userId}` });
      expect(masterPublicDtoSchema.parse(res.json()).master.badges).toEqual(['VERIFIED']);

      await t.ctx.prisma.masterProfile.update({
        where: { userId: s.master.userId },
        data: { ratingAvg: 4.9, ratingCount: 12, onTimeCount: 10 },
      });
      res = await t.app.inject({ method: 'GET', url: `/masters/${s.master.userId}` });
      expect(res.json().master.badges).toEqual(['TOP', 'VERIFIED', 'ON_TIME']);
    });
  });

  describe('before and after', () => {
    it('shows finished jobs with both photos and 4+ stars', async () => {
      const s = await createJob(t);
      const job = await t.ctx.prisma.job.findUniqueOrThrow({ where: { id: s.jobId } });
      await t.ctx.prisma.request.update({
        where: { id: job.requestId },
        data: { photoKeys: ['request-photo/x/before.jpg'] },
      });
      await t.ctx.prisma.review.create({
        data: {
          jobId: s.jobId,
          customerId: job.customerId,
          masterId: job.masterId,
          stars: 5,
          photoKeys: ['review-photo/x/after.jpg'],
        },
      });
      const res = await t.app.inject({ method: 'GET', url: '/catalog/before-after' });
      expect(res.json()).toEqual([
        expect.objectContaining({ jobId: s.jobId, masterName: 'Akmal K.' }),
      ]);
    });
  });

  describe('my home', () => {
    it('appliances: due after the interval, one reminder per cycle', async () => {
      const s = await createJob(t, { finish: false });
      await call('POST', '/push-tokens', s.customerAuth, {
        token: 'ExponentPushToken[customer]',
        platform: 'android',
      });
      const created = await call('POST', '/me/appliances', s.customerAuth, {
        categoryId: s.catalog.plumber.id,
        name: 'Gaz qozon',
        lastServiceAt: '2025-01-10T00:00:00.000Z',
        serviceEveryMonths: 12,
      });
      expect(applianceDtoSchema.parse(created.json())).toMatchObject({ due: false });

      // The test clock starts on 2026-01-01; the next service is due on 2026-01-10.
      await remindAppliances(t.ctx);
      t.clock.advance(10 * 24 * 3600 * 1000);
      await remindAppliances(t.ctx);
      await remindAppliances(t.ctx);
      await t.ctx.background.drain();
      expect(t.push.sent.filter((p) => p.data?.type === 'myhome')).toHaveLength(1);

      const fresh = bearer((await login(t, '+998901112233', 'CUSTOMER')).accessToken);
      const list = (await call('GET', '/me/appliances', fresh)).json();
      expect(list[0]).toMatchObject({ name: 'Gaz qozon', due: true });
    });

    it('saved addresses and favorite masters', async () => {
      const s = await createJob(t);
      const addr = await call('POST', '/me/addresses', s.customerAuth, {
        label: 'Uy',
        districtId: s.catalog.urganch.id,
        address: 'Al-Xorazmiy 12',
        landmark: '5-maktab yonida',
      });
      expect(addr.statusCode).toBe(201);
      expect((await call('GET', '/me/addresses', s.customerAuth)).json()).toHaveLength(1);

      await call('PUT', `/me/favorites/${s.master.userId}`, s.customerAuth);
      expect(
        (await call('GET', `/me/favorites/${s.master.userId}`, s.customerAuth)).json(),
      ).toEqual({
        favorite: true,
      });
      expect((await call('GET', '/me/favorites', s.customerAuth)).json()[0]).toMatchObject({
        id: s.master.userId,
        name: 'Akmal Karimov',
      });
      await call('DELETE', `/me/favorites/${s.master.userId}`, s.customerAuth);
      expect((await call('GET', '/me/favorites', s.customerAuth)).json()).toEqual([]);
    });

    it('lists active guarantees', async () => {
      const s = await createJob(t);
      const res = await call('GET', '/me/guarantees', s.customerAuth);
      expect(res.json()).toEqual([expect.objectContaining({ jobId: s.jobId, canClaim: true })]);
    });
  });
});
