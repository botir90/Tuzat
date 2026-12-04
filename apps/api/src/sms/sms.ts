import { APP_NAME } from '@usta/shared';

/**
 * The ONLY SMS text the app sends. Eskiz delivers only texts approved in its cabinet
 * ("SMS shablonlar"), so submit exactly this text (with any 6 digits) before launch.
 */
export const otpSmsText = (code: string) =>
  `${APP_NAME}: tasdiqlash kodi ${code}. Uni hech kimga aytmang.`;

/** Anything that can send an SMS: the console in development, Eskiz.uz in production. */
export interface SmsSender {
  send(phone: string, text: string): Promise<void>;
}

/** Development: prints the SMS to the terminal instead of sending it. */
export class ConsoleSmsSender implements SmsSender {
  async send(phone: string, text: string): Promise<void> {
    console.log(`\n📱 SMS to ${phone}: ${text}\n`);
  }
}
