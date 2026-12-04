import { describe, expect, it, vi } from 'vitest';
import { EskizSmsSender } from './eskiz';

/** A fake Eskiz: answers by URL, records what was sent. */
function fakeEskiz(sendStatuses: number[]) {
  const calls: { url: string; auth?: string; form: Record<string, string> }[] = [];
  let logins = 0;
  const fetchFn = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    const form: Record<string, string> = {};
    (init?.body as FormData).forEach((value, key) => {
      form[key] = String(value);
    });
    const auth = (init?.headers as Record<string, string> | undefined)?.Authorization;
    calls.push({ url: String(url), auth, form });
    if (String(url).endsWith('/auth/login')) {
      logins += 1;
      return new Response(JSON.stringify({ data: { token: `token-${logins}` } }), { status: 200 });
    }
    return new Response('{}', { status: sendStatuses.shift() ?? 200 });
  });
  return { fetchFn: fetchFn as unknown as typeof fetch, calls, logins: () => logins };
}

const options = { email: 'botir@example.com', password: 'secret', from: '4546' };

describe('EskizSmsSender', () => {
  it('logs in once, then sends with the token and the number without +', async () => {
    const eskiz = fakeEskiz([200, 200]);
    const sender = new EskizSmsSender({ ...options, fetchFn: eskiz.fetchFn });
    await sender.send('+998901234567', 'Tuzat: kod 123456');
    await sender.send('+998901234568', 'Tuzat: kod 654321');
    expect(eskiz.logins()).toBe(1);
    const sends = eskiz.calls.filter((c) => c.url.endsWith('/message/sms/send'));
    expect(sends[0]).toMatchObject({
      auth: 'Bearer token-1',
      form: { mobile_phone: '998901234567', message: 'Tuzat: kod 123456', from: '4546' },
    });
  });

  it('logs in again once when the token expired', async () => {
    const eskiz = fakeEskiz([200, 401, 200]);
    const sender = new EskizSmsSender({ ...options, fetchFn: eskiz.fetchFn });
    await sender.send('+998901234567', 'a');
    await sender.send('+998901234567', 'b');
    expect(eskiz.logins()).toBe(2);
    expect(eskiz.calls.at(-1)?.auth).toBe('Bearer token-2');
  });

  it('fails loudly when Eskiz refuses (the user must not wait for a code that never comes)', async () => {
    const eskiz = fakeEskiz([400]);
    const log = vi.fn();
    const sender = new EskizSmsSender({ ...options, fetchFn: eskiz.fetchFn, log });
    await expect(sender.send('+998901234567', 'a')).rejects.toThrow('HTTP 400');
    expect(log).toHaveBeenCalled();
  });
});
