import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMedicalBot } from '../src/bot/create-bot.js';
import { HOME_TEXT } from '../src/bot/navigation.js';

type Failure = { error_code: number; description: string; parameters?: { retry_after: number } };

function setup(fileCount: number, fail: (messageId: number) => Failure | null) {
  const attachments = Array.from({ length: fileCount }, (_, i) => ({
    id: `f${i + 1}`,
    storageProvider: 'TELEGRAM',
    storedPath: null,
    storageChatId: -100n,
    storageMessageId: i + 1,
    telegramFileId: null,
    originalFilename: `${i + 1}.pdf`,
  }));
  const membership = {
    id: 'm',
    navigationLevel: 'CONTENT',
    navigationSectionId: 's',
    navigationContentCategoryId: 'c',
  };
  const prisma = {
    student: { upsert: vi.fn(() => Promise.resolve({ id: 'u' })) },
    bot: { findUniqueOrThrow: vi.fn(() => Promise.resolve({ id: 'b' })) },
    studentBotMembership: {
      upsert: vi.fn(() => Promise.resolve({ ...membership })),
      update: vi.fn(({ data }: { data: object }) =>
        Promise.resolve({ ...Object.assign(membership, data) }),
      ),
    },
    contentItem: {
      findMany: vi.fn(() => Promise.resolve([{ id: 'i', titleAr: 'محاضرة' }])),
      findFirst: vi.fn(() =>
        Promise.resolve({ id: 'i', titleAr: 'محاضرة', contentType: 'FILE', attachments }),
      ),
    },
    contentAccessEvent: { create: vi.fn(() => Promise.resolve({})) },
    $transaction: vi.fn(() => Promise.resolve()),
  };
  const bot = createMedicalBot({ token: '1:a', prisma: prisma as never, uploadDirectory: '.' });
  bot.botInfo = { id: 1, is_bot: true, first_name: 'b', username: 'b' } as never;
  const delivered: string[] = [];
  bot.api.config.use((_prev, method, payload) => {
    const body = payload as { text?: string; message_id?: number };
    const failure = method === 'copyMessage' ? fail(body.message_id!) : null;
    if (failure) return Promise.resolve({ ok: false, ...failure } as never);
    delivered.push(method === 'copyMessage' ? `file ${body.message_id}` : (body.text ?? method));
    return Promise.resolve({ ok: true, result: { message_id: 1 } } as never);
  });
  const press = (text: string) =>
    bot.handleUpdate({
      update_id: 1,
      message: {
        message_id: 1,
        date: 1,
        text,
        chat: { id: 5, type: 'private', first_name: 'x' },
        from: { id: 5, is_bot: false, first_name: 'x' },
      },
    } as never);
  return { press, delivered, prisma };
}

const missing = { error_code: 400, description: 'Bad Request: message to copy not found' };

describe('sending a content item with several files', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('skips a file missing from the channel, sends the rest and never throws', async () => {
    const { press, delivered, prisma } = setup(4, (id) => (id === 3 ? missing : null));
    await press('محاضرة');
    expect(delivered).toEqual([
      'محاضرة',
      'file 1',
      'file 2',
      'file 4',
      'تعذر إرسال 1 من 4 ملفات. يمكنك المحاولة لاحقاً.',
    ]);
    expect(prisma.contentAccessEvent.create).toHaveBeenCalledOnce();
  });

  it('waits out a rate limit and sends each file once', async () => {
    let limited = true;
    const { press, delivered } = setup(2, (id) => {
      if (id !== 2 || !limited) return null;
      limited = false;
      return { error_code: 429, description: 'Too Many Requests', parameters: { retry_after: 3 } };
    });
    const run = press('محاضرة');
    await vi.advanceTimersByTimeAsync(5000);
    await run;
    expect(delivered).toEqual(['محاضرة', 'file 1', 'file 2']);
  });

  it('stops at once when the student has blocked the bot', async () => {
    const { press, delivered } = setup(3, () => ({ error_code: 403, description: 'Forbidden' }));
    await press('محاضرة');
    expect(delivered).toEqual(['محاضرة']);
  });

  it('answers a replayed choice with the current menu after going home', async () => {
    const { press, delivered } = setup(4, (id) => (id === 3 ? missing : null));
    await press(HOME_TEXT);
    delivered.length = 0;
    await press('محاضرة');
    expect(delivered).toHaveLength(1);
    expect(delivered[0]).toContain('هذا الخيار غير متاح');
  });
});
