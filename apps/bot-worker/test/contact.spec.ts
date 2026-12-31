import { describe, expect, it, vi } from 'vitest';
import { CONTACT_TEXT, contactReply, readContactInfo } from '../src/bot/contact.js';
import { createMedicalBot } from '../src/bot/create-bot.js';

const saved = {
  message: 'فريق مَعين بخدمتكم',
  methods: [
    { type: 'phone', value: '0599123456', label: 'الدعم' },
    { type: 'whatsapp', value: '970599123456' },
    { type: 'telegram', value: 'maeen_help' },
    { type: 'email', value: 'a@b.co' },
    { type: 'link', value: 'https://instagram.com/maeen', label: 'انستغرام' },
  ],
};

function setup(contactInfo: unknown, level = 'STAGE', welcomePhotoFileId: string | null = null) {
  const membership = { id: 'm', navigationLevel: level };
  const prisma = {
    student: { upsert: vi.fn().mockResolvedValue({ id: 'u' }) },
    bot: {
      findUniqueOrThrow: vi.fn().mockResolvedValue({ id: 'b' }),
      findUnique: vi.fn().mockResolvedValue({ contactInfo, welcomePhotoFileId }),
    },
    studentBotMembership: {
      upsert: vi.fn().mockResolvedValue(membership),
      update: vi.fn().mockResolvedValue({ ...membership, navigationLevel: 'STAGE' }),
    },
    $transaction: vi.fn().mockResolvedValue(undefined),
  };
  const bot = createMedicalBot({ token: '1:a', prisma: prisma as never, uploadDirectory: '.' });
  bot.botInfo = { id: 1, is_bot: true, first_name: 'b', username: 'b' } as never;
  const sent: string[] = [];
  bot.api.config.use((_prev, _method, payload) => {
    sent.push(JSON.stringify(payload));
    return Promise.resolve({ ok: true, result: { message_id: 1 } } as never);
  });
  const press = (text: string) =>
    bot.handleUpdate({
      update_id: 1,
      message: {
        message_id: 1,
        date: 1,
        text,
        ...(text.startsWith('/')
          ? { entities: [{ type: 'bot_command', offset: 0, length: text.length }] }
          : {}),
        chat: { id: 5, type: 'private', first_name: 'x' },
        from: { id: 5, is_bot: false, first_name: 'x' },
      },
    } as never);
  return { press, sent };
}

describe('contact button', () => {
  it.each([[null], ['photo-id']])('is on the start menu (welcome photo: %s)', async (photo) => {
    const { press, sent } = setup(saved, 'STAGE', photo);
    await press('/start');
    expect(sent).toHaveLength(1);
    expect(sent[0]).toContain(CONTACT_TEXT);
    expect(sent[0]).toContain('السنوات الأولى–الثالثة');
  });

  it.each([[null], [{ message: 'x', methods: [] }]])(
    'is hidden when nothing is set',
    async (info) => {
      const { press, sent } = setup(info);
      await press('/start');
      expect(sent[0]).not.toContain(CONTACT_TEXT);
    },
  );

  it.each([[CONTACT_TEXT], ['/contact']])('answers %s from any menu', async (text) => {
    const { press, sent } = setup(saved, 'COURSE');
    await press(text);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toContain('فريق مَعين بخدمتكم');
    expect(sent[0]).toContain('0599123456');
    expect(sent[0]).toContain('https://wa.me/970599123456');
    expect(sent[0]).toContain('https://t.me/maeen_help');
    expect(sent[0]).toContain('https://instagram.com/maeen');
  });

  it('falls back to the menu when the details were removed', async () => {
    const { press, sent } = setup(null);
    await press(CONTACT_TEXT);
    expect(sent[0]).toContain('غير متاحة');
  });

  it('ignores damaged settings and sends no empty keyboard', () => {
    expect(readContactInfo('x')).toBeNull();
    expect(readContactInfo({ methods: [{ type: 'fax', value: '1' }, null] })).toBeNull();
    const reply = contactReply({ message: '', methods: [{ type: 'phone', value: '1234567' }] });
    expect(reply.keyboard).toBeUndefined();
    expect(reply.text).toContain('يمكنك التواصل معنا');
  });
});
