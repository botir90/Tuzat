import { describe, expect, it } from 'vitest';
import { feedItemDtoSchema, jobDtoSchema, requestDtoSchema } from '@usta/shared';
import { createCatalog, createMaster } from '../../test/fixtures';
import { bearer, login, useTestApp } from '../../test/helpers';

describe('order for another person', () => {
  const t = useTestApp();
  const call = (
    method: 'GET' | 'POST' | 'DELETE',
    url: string,
    headers: Record<string, string>,
    payload?: object,
  ) => t.app.inject({ method, url, headers, payload });

  async function setup() {
    const c = await createCatalog(t.ctx.prisma);
    const customer = await login(t, '+998901112233', 'CUSTOMER');
    const cAuth = bearer(customer.accessToken);
    // The parents live in Xiva; the customer's own home does not matter.
    const master = await createMaster(t, '+998905556601', {
      categoryIds: [c.plumber.id],
      districtIds: [c.xiva.id],
      name: 'Akmal',
    });
    return { c, cAuth, master };
  }

  const create = (s: Awaited<ReturnType<typeof setup>>, recipient: object | undefined) =>
    call('POST', '/requests', s.cAuth, {
      categoryId: s.c.plumber.id,
      districtId: s.c.xiva.id,
      description: 'Onamning uyida kran oqyapti',
      address: 'Pahlavon Mahmud 5',
      desiredTime: 'TODAY',
      recipient,
    });

  it('saves the recipient; the master sees the contact only after he is chosen', async () => {
    const s = await setup();
    const res = await create(s, { name: 'Onam', phone: '90 123 45 67' });
    expect(res.statusCode).toBe(201);
    const created = requestDtoSchema.parse(res.json());
    expect(created.forAnotherPerson).toBe(true);
    expect(created.recipient).toEqual({ name: 'Onam', phone: '+998901234567' });

    // Before: the master knows it is for another person, but not who.
    const before = feedItemDtoSchema.parse(
      (await call('GET', `/master/requests/${created.id}`, s.master.auth)).json(),
    );
    expect(before.forAnotherPerson).toBe(true);
    expect(before.recipient).toBeNull();
    expect(before.address).toBeNull();

    const offer = await call('POST', `/master/requests/${created.id}/offers`, s.master.auth, {
      price: 100_000,
      arrivalAt: '2026-01-02T10:00:00.000Z',
    });
    const accepted = await call(
      'POST',
      `/requests/${created.id}/offers/${offer.json().id}/accept`,
      s.cAuth,
    );
    expect(accepted.statusCode).toBe(201);

    // After: both sides see the recipient on the job.
    const jobId = accepted.json().id as string;
    const masterJob = jobDtoSchema.parse(
      (await call('GET', `/jobs/${jobId}`, s.master.auth)).json(),
    );
    expect(masterJob.request.recipient).toEqual({ name: 'Onam', phone: '+998901234567' });
    const customerJob = jobDtoSchema.parse((await call('GET', `/jobs/${jobId}`, s.cAuth)).json());
    expect(customerJob.request.recipient?.name).toBe('Onam');
  });

  it('a normal order has no recipient', async () => {
    const s = await setup();
    const created = requestDtoSchema.parse((await create(s, undefined)).json());
    expect(created.forAnotherPerson).toBe(false);
    expect(created.recipient).toBeNull();
  });

  it('rejects a wrong phone or an empty name', async () => {
    const s = await setup();
    const badPhone = await create(s, { name: 'Onam', phone: '12345' });
    expect(badPhone.statusCode).toBe(400);
    expect(badPhone.json().error.code).toBe('VALIDATION_ERROR');
    const noName = await create(s, { name: ' ', phone: '901234567' });
    expect(noName.statusCode).toBe(400);
  });

  it('deleting the account removes the recipient contact', async () => {
    const s = await setup();
    const id = (await create(s, { name: 'Onam', phone: '901234567' })).json().id as string;
    const res = await call('DELETE', '/me', s.cAuth);
    expect(res.statusCode).toBeLessThan(300);
    const row = await t.ctx.prisma.request.findUniqueOrThrow({ where: { id } });
    expect(row.recipientName).toBeNull();
    expect(row.recipientPhone).toBeNull();
  });
});
