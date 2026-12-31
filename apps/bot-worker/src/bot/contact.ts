import { InlineKeyboard } from 'grammy';

export const CONTACT_TEXT = '📞 تواصل معنا';

const NAMES = {
  phone: '📱 هاتف',
  whatsapp: '💬 واتساب',
  telegram: '✈️ تيليجرام',
  email: '📧 بريد إلكتروني',
  link: '🔗 رابط',
} as const;
type ContactType = keyof typeof NAMES;
type ContactMethod = { type: ContactType; value: string; label?: string };
export type ContactInfo = { message: string; methods: ContactMethod[] };

const isMethod = (value: unknown): value is ContactMethod =>
  typeof value === 'object' &&
  value !== null &&
  'type' in value &&
  String(value.type) in NAMES &&
  'value' in value &&
  typeof value.value === 'string' &&
  value.value.length > 0;

/** Reads the saved settings. Null means there is nothing to show, so no button either. */
export function readContactInfo(value: unknown): ContactInfo | null {
  if (typeof value !== 'object' || value === null || !('methods' in value)) return null;
  const methods = Array.isArray(value.methods) ? value.methods.filter(isMethod) : [];
  if (!methods.length) return null;
  const message = 'message' in value && typeof value.message === 'string' ? value.message : '';
  return { message, methods };
}

const linkFor = ({ type, value }: ContactMethod) =>
  type === 'whatsapp'
    ? `https://wa.me/${value}`
    : type === 'telegram'
      ? `https://t.me/${value}`
      : type === 'link'
        ? value
        : null;

const displayValue = ({ type, value }: ContactMethod) =>
  type === 'whatsapp' ? `+${value}` : type === 'telegram' ? `@${value}` : value;

export function contactReply({ message, methods }: ContactInfo) {
  const lines = methods.map((method) => {
    const name = method.label ? `${NAMES[method.type]} (${method.label})` : NAMES[method.type];
    return `${name}:\n${displayValue(method)}`;
  });
  const keyboard = new InlineKeyboard();
  let hasLinks = false;
  for (const method of methods) {
    const url = linkFor(method);
    if (!url) continue;
    hasLinks = true;
    keyboard.url(method.label || NAMES[method.type], url).row();
  }
  return {
    text: [message || 'يمكنك التواصل معنا عبر:', ...lines].join('\n\n'),
    keyboard: hasLinks ? keyboard : undefined,
  };
}
