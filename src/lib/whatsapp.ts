/**
 * Builds a WhatsApp chat link with a prefilled message (X-3). The number comes from the WHATSAPP_NUMBER
 * setting: digits with country code, for example 919876543210. Without a valid number this returns null
 * and no button is shown, so a visitor is never sent to a wrong number.
 */
export function whatsappLink(message: string, number: string | undefined = process.env.WHATSAPP_NUMBER): string | null {
  const digits = (number ?? "").replace(/\D/g, "");
  if (digits.length < 10 || digits.length > 15) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message.slice(0, 500))}`;
}
