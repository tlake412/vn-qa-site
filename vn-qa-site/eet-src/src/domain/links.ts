const digits = (value: string): string => value.replace(/[\s+()-]/g, '');

/** A placeholder or typo in the config must never turn into a link to a stranger. */
export function phoneDigits(value: string): string | null {
  const d = digits(value);
  return /^\d{9,15}$/.test(d) ? d : null;
}

export function zaloLink(url: string): string | null {
  return /^https:\/\/zalo\.me\/(g\/)?(?!PASTE)[A-Za-z0-9]+$/.test(url) ? url : null;
}

/** Without a configured number WhatsApp opens its contact picker, so the text is still usable. */
export function whatsappLink(phone: string, text: string): string {
  return `https://wa.me/${phoneDigits(phone) ?? ''}?text=${encodeURIComponent(text)}`;
}
