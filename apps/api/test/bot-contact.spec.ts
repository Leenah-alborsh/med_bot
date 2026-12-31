import { describe, expect, it, vi } from 'vitest';
import { AnnouncementsService } from '../src/announcements/announcements.service.js';
import { contactSchema } from '../src/announcements/announcements.schemas.js';

function setup(roleKeys: string[]) {
  const update = vi.fn().mockResolvedValue({});
  const service = new AnnouncementsService(
    { bot: { findUnique: vi.fn().mockResolvedValue({ id: 'bot' }), update } } as never,
    {} as never,
    { record: vi.fn().mockResolvedValue({}) } as never,
  );
  const save = (type: string, value: string, label?: string) =>
    service.updateContact(
      contactSchema.parse({ message: ' أهلًا ', methods: [{ type, value, label }] }),
      { id: 'admin', roleKeys } as never,
      {},
    );
  return { save, update, service };
}

describe('bot contact settings', () => {
  it('lets only a super admin change them', async () => {
    const { save, update } = setup(['content-admin']);
    await expect(save('phone', '0599123456')).rejects.toThrow('للسوبر أدمن فقط');
    expect(update).not.toHaveBeenCalled();
  });

  it.each([
    ['phone', '0599 123-456', '0599123456'],
    ['phone', '+970 599 123 456', '+970599123456'],
    ['whatsapp', '+970 599-123-456', '970599123456'],
    ['whatsapp', '00970599123456', '970599123456'],
    ['telegram', '@Maeen_bot', 'Maeen_bot'],
    ['telegram', 'https://t.me/Maeen_bot', 'Maeen_bot'],
    ['email', 'info@ardugaza.education', 'info@ardugaza.education'],
    ['link', 'instagram.com/maeen', 'https://instagram.com/maeen'],
  ])('stores a %s written as %s', async (type, value, stored) => {
    const { save, update } = setup(['super-admin']);
    await save(type, value, '');
    expect(update).toHaveBeenCalledWith({
      where: { id: 'bot' },
      data: { contactInfo: { message: 'أهلًا', methods: [{ type, value: stored }] } },
    });
  });

  it.each([
    ['phone', 'abc'],
    ['whatsapp', '0599123456'],
    ['telegram', 'a b'],
    ['email', 'info@'],
    ['link', 'javascript:alert(1)'],
    ['link', 'مرحبا'],
    ['phone', ''],
  ])('refuses a %s written as "%s"', async (type, value) => {
    const { save, update } = setup(['super-admin']);
    await expect(save(type, value)).rejects.toThrow('غير صحيح');
    expect(update).not.toHaveBeenCalled();
  });

  it('accepts an empty list, which removes the button', async () => {
    const { service, update } = setup([]);
    await service.updateContact(
      { message: '', methods: [] },
      { id: 'a', roleKeys: ['super-admin'] } as never,
      {},
    );
    expect(update).toHaveBeenCalled();
  });
});
