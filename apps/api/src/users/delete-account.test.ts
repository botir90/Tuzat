import { describe, expect, it } from 'vitest';
import { createJob } from '../../test/fixtures';
import { bearer, login, useTestApp } from '../../test/helpers';

describe('delete my account', () => {
  const t = useTestApp();
  const del = (headers: Record<string, string>) =>
    t.app.inject({ method: 'DELETE', url: '/me', headers });

  it('is refused while a job is going on', async () => {
    const s = await createJob(t, { finish: false });
    const res = await del(s.customerAuth);
    expect(res.statusCode).toBe(409);
    expect(res.json().error.code).toBe('ACTIVE_JOBS');
  });

  it('removes personal data, keeps finished jobs, frees the phone number', async () => {
    const s = await createJob(t);
    await t.ctx.prisma.user.update({ where: { id: s.customer.userId }, data: { name: 'Botir' } });
    await t.app.inject({
      method: 'POST',
      url: '/me/addresses',
      headers: s.customerAuth,
      payload: { label: 'Uy', districtId: s.catalog.urganch.id, address: 'Al-Xorazmiy 12' },
    });

    expect((await del(s.customerAuth)).statusCode).toBe(204);

    const user = await t.ctx.prisma.user.findUniqueOrThrow({ where: { id: s.customer.userId } });
    expect(user).toMatchObject({ name: null, isBlocked: true });
    expect(user.phone).toBe(`deleted:${user.id}`);
    expect(user.deletedAt).not.toBeNull();
    expect(await t.ctx.prisma.savedAddress.count({ where: { userId: user.id } })).toBe(0);
    expect(await t.ctx.prisma.job.count({ where: { id: s.jobId } })).toBe(1);
    // The old session no longer works.
    expect(
      (await t.app.inject({ method: 'GET', url: '/me', headers: s.customerAuth })).statusCode,
    ).toBeGreaterThanOrEqual(401);

    // The same number can sign up again as a new, empty account (after the SMS cooldown).
    t.clock.advance(5 * 60_000);
    const again = await login(t, '+998901112233', 'CUSTOMER');
    expect(again.userId).not.toBe(s.customer.userId);
    expect(
      (await t.app.inject({ method: 'GET', url: '/me', headers: bearer(again.accessToken) }))
        .statusCode,
    ).toBe(200);
  });

  it('serves the privacy policy and the deletion page in three languages', async () => {
    const page = await t.app.inject({ method: 'GET', url: '/privacy?lang=ru' });
    expect(page.headers['content-type']).toContain('text/html');
    expect(page.body).toContain('Политика конфиденциальности');
    const deletion = await t.app.inject({ method: 'GET', url: '/account-deletion' });
    expect(deletion.body).toContain('Hisobni o‘chirish');
  });
});
