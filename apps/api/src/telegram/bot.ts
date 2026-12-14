/** A button under a Telegram message that opens a link. */
export interface TelegramButton {
  text: string;
  url: string;
}

/** What happened to a message: "blocked" = the user stopped the bot or deleted the chat. */
export type TelegramSendResult = 'ok' | 'blocked' | 'failed';

export interface TelegramBot {
  /** `html` uses Telegram's small HTML subset (<b>, <i>); escape user text with escapeHtml. */
  send(chatId: string, html: string, button?: TelegramButton): Promise<TelegramSendResult>;
}

/** Telegram's HTML mode needs only these three characters escaped. */
export const escapeHtml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** One incoming update (only the parts we use). */
export interface TelegramUpdate {
  update_id: number;
  message?: {
    text?: string;
    chat: { id: number; type: string };
  };
}

const api = (token: string, method: string) => `https://api.telegram.org/bot${token}/${method}`;

/** Talks to the real Telegram Bot API. */
export class HttpTelegramBot implements TelegramBot {
  constructor(
    private readonly token: string,
    private readonly log: (message: string, error?: unknown) => void,
  ) {}

  async send(chatId: string, html: string, button?: TelegramButton): Promise<TelegramSendResult> {
    try {
      const response = await fetch(api(this.token, 'sendMessage'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text: html,
          parse_mode: 'HTML',
          link_preview_options: { is_disabled: true },
          reply_markup: button ? { inline_keyboard: [[button]] } : undefined,
        }),
      });
      if (response.ok) return 'ok';
      // 403: the user blocked the bot; 400 "chat not found": the chat is gone.
      if (response.status === 403 || response.status === 400) return 'blocked';
      this.log(`Telegram sendMessage failed with HTTP ${response.status}`);
      return 'failed';
    } catch (error) {
      // Like push: never fail the user's action because of Telegram.
      this.log('Telegram sendMessage failed', error);
      return 'failed';
    }
  }

  /** Real server: Telegram sends updates to our URL with the secret in a header. */
  async setWebhook(url: string, secret: string): Promise<void> {
    const response = await fetch(api(this.token, 'setWebhook'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url, secret_token: secret, allowed_updates: ['message'] }),
    });
    if (!response.ok) this.log(`Telegram setWebhook failed with HTTP ${response.status}`);
  }

  /**
   * Development (no public address): ask Telegram for new messages in a loop.
   * Returns a function that stops the loop.
   */
  startPolling(onUpdate: (update: TelegramUpdate) => Promise<void>): () => void {
    const controller = new AbortController();
    let offset = 0;
    const loop = async () => {
      // Polling does not work while a webhook is set.
      await fetch(api(this.token, 'deleteWebhook'), { signal: controller.signal }).catch(
        () => undefined,
      );
      while (!controller.signal.aborted) {
        try {
          const url = `${api(this.token, 'getUpdates')}?timeout=25&offset=${offset}&allowed_updates=%5B%22message%22%5D`;
          const response = await fetch(url, { signal: controller.signal });
          const body = (await response.json()) as { ok: boolean; result?: TelegramUpdate[] };
          for (const update of body.result ?? []) {
            offset = update.update_id + 1;
            await onUpdate(update).catch((error: unknown) =>
              this.log('Telegram update failed', error),
            );
          }
          if (!body.ok) await sleep(5000, controller.signal);
        } catch (error) {
          if (controller.signal.aborted) return;
          this.log('Telegram polling failed, retrying', error);
          await sleep(5000, controller.signal);
        }
      }
    };
    void loop();
    return () => controller.abort();
  }
}

const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener('abort', () => {
      clearTimeout(timer);
      resolve();
    });
  });

/** No bot token (development): print messages in the API terminal. */
export class LogTelegramBot implements TelegramBot {
  async send(chatId: string, html: string, button?: TelegramButton): Promise<TelegramSendResult> {
    console.log(`✈️ Telegram to ${chatId}: ${html.replace(/\n/g, ' | ')}`, button?.url ?? '');
    return 'ok';
  }
}
