import type { SmsSender } from './sms';

const BASE_URL = 'https://notify.eskiz.uz/api';

type Fetch = typeof fetch;

export interface EskizOptions {
  email: string;
  password: string;
  /** Sender name approved in the Eskiz cabinet; "4546" is Eskiz's default short number. */
  from: string;
  /** For tests; the real fetch otherwise. */
  fetchFn?: Fetch;
  log?: (message: string) => void;
}

/**
 * Eskiz.uz SMS (Uzbekistan). Logs in with the cabinet email/password, keeps the token
 * (valid ~30 days) and logs in again once if Eskiz says the token expired.
 *
 * Important: Eskiz sends only texts approved in the cabinet ("SMS shablonlar").
 * Submit the exact OTP text from auth/otp.ts for approval before launch.
 */
export class EskizSmsSender implements SmsSender {
  private token: string | null = null;
  private readonly fetchFn: Fetch;

  constructor(private readonly opts: EskizOptions) {
    this.fetchFn = opts.fetchFn ?? fetch;
  }

  private async login(): Promise<string> {
    const form = new FormData();
    form.append('email', this.opts.email);
    form.append('password', this.opts.password);
    const res = await this.fetchFn(`${BASE_URL}/auth/login`, { method: 'POST', body: form });
    if (!res.ok) throw new Error(`Eskiz login failed: HTTP ${res.status}`);
    const body = (await res.json()) as { data?: { token?: string } };
    const token = body.data?.token;
    if (!token) throw new Error('Eskiz login: no token in the answer');
    this.token = token;
    return token;
  }

  private async post(token: string, phone: string, text: string): Promise<Response> {
    const form = new FormData();
    // Eskiz wants the number without "+": 998901234567.
    form.append('mobile_phone', phone.replace(/^\+/, ''));
    form.append('message', text);
    form.append('from', this.opts.from);
    return this.fetchFn(`${BASE_URL}/message/sms/send`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    });
  }

  async send(phone: string, text: string): Promise<void> {
    let res = await this.post(this.token ?? (await this.login()), phone, text);
    if (res.status === 401) {
      // The saved token expired: log in again once.
      res = await this.post(await this.login(), phone, text);
    }
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      this.opts.log?.(`Eskiz send failed: HTTP ${res.status} ${detail.slice(0, 200)}`);
      // The user must see "couldn't send the code", not a fake success.
      throw new Error(`Eskiz send failed: HTTP ${res.status}`);
    }
  }
}
