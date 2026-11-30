/** "+998901234567" → "+998 •• ••• •• 67": the phone is never shown in full on screen. */
export function maskPhone(phone: string): string {
  return `+998 •• ••• •• ${phone.slice(-2)}`;
}
