import { BadRequestException } from '@nestjs/common';
import type { ContactInput } from './announcements.schemas.js';

type Method = ContactInput['methods'][number];
type ContactInfo = { message: string; methods: Method[] };

const clean: Record<Method['type'], (value: string) => string | null> = {
  phone: (value) => (/^\+?[\d\s()-]{6,24}$/.test(value) ? value.replace(/[\s()-]/g, '') : null),
  whatsapp: (value) => {
    const digits = value.replace(/[\s()+-]/g, '').replace(/^00/, '');
    return /^[1-9]\d{7,14}$/.test(digits) ? digits : null;
  },
  telegram: (value) => {
    const name = value.replace(/^(https?:\/\/)?t\.me\//i, '').replace(/^@/, '');
    return /^[a-z]\w{4,31}$/i.test(name) ? name : null;
  },
  email: (value) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? value : null),
  link: (value) => {
    try {
      const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
      return url.hostname.includes('.') ? url.href : null;
    } catch {
      return null;
    }
  },
};
const problem: Record<Method['type'], string> = {
  phone: 'رقم الهاتف غير صحيح.',
  whatsapp: 'رقم واتساب غير صحيح. اكتبه مع مقدمة الدولة، مثل 970599123456.',
  telegram: 'اسم مستخدم تيليجرام غير صحيح. اكتبه مثل @username.',
  email: 'البريد الإلكتروني غير صحيح.',
  link: 'الرابط غير صحيح.',
};

/** Stores every value in one plain form, so the bot can build working links from it. */
export function normalizeContact(input: ContactInput): ContactInfo {
  return {
    message: input.message,
    methods: input.methods.map(({ type, value, label }) => {
      const normalized = clean[type](value);
      if (!normalized) throw new BadRequestException(problem[type]);
      return { type, value: normalized, ...(label ? { label } : {}) };
    }),
  };
}

export function savedContact(value: unknown): ContactInfo {
  const saved = value as Partial<ContactInfo> | null;
  return { message: saved?.message ?? '', methods: saved?.methods ?? [] };
}
