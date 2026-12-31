import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AnnouncementsController } from '../src/announcements/announcements.controller.js';
import { AnnouncementsService } from '../src/announcements/announcements.service.js';
import { CsrfGuard } from '../src/auth/csrf.guard.js';
import { PermissionGuard } from '../src/auth/permission.guard.js';
import { SessionAuthGuard } from '../src/auth/session-auth.guard.js';
import type { PrismaService } from '../src/prisma/prisma.service.js';
import type { TelegramWebhookService } from '../src/telegram/telegram-webhook.service.js';
import type { AuditService } from '../src/audit/audit.service.js';

const YEAR = '11111111-1111-4111-8111-111111111111';
const OTHER_YEAR = '22222222-2222-4222-8222-222222222222';
const jpeg = new Blob([Buffer.from([0xff, 0xd8, 0xff, 0x00])], { type: 'image/jpeg' });

const createRow = vi.fn();
const storePhoto = vi.fn();
const service = new AnnouncementsService(
  {
    bot: { findUnique: vi.fn().mockResolvedValue({ id: 'bot', welcomePhotoFileId: 'welcome' }) },
    academicYear: {
      count: vi.fn(({ where }: { where: { id: { in: string[] } } }) =>
        Promise.resolve(where.id.in.length),
      ),
    },
    announcement: { create: createRow, findFirst: vi.fn().mockResolvedValue(null) },
  } as unknown as PrismaService,
  { storePhoto } as unknown as TelegramWebhookService,
  { record: vi.fn().mockResolvedValue({}) } as unknown as AuditService,
);

describe('announcement photo over HTTP', () => {
  let app: INestApplication;
  let url: string;
  const allow = { canActivate: () => true };

  beforeAll(async () => {
    // The test compiler does not emit constructor types, so name the dependency here.
    Reflect.defineMetadata('design:paramtypes', [AnnouncementsService], AnnouncementsController);
    const module = await Test.createTestingModule({
      controllers: [AnnouncementsController],
      providers: [{ provide: AnnouncementsService, useValue: service }],
    })
      .overrideGuard(SessionAuthGuard)
      .useValue({
        canActivate: (context: {
          switchToHttp(): { getRequest(): { admin?: unknown; user?: unknown } };
        }) => {
          const request = context.switchToHttp().getRequest();
          request.admin = { id: 'admin' };
          request.user = { id: 'admin' };
          return true;
        },
      })
      .overrideGuard(PermissionGuard)
      .useValue(allow)
      .overrideGuard(CsrfGuard)
      .useValue(allow)
      .compile();
    app = module.createNestApplication();
    await app.listen(0, '127.0.0.1');
    const address = (app.getHttpServer() as { address(): AddressInfo }).address();
    url = `http://127.0.0.1:${address.port}/announcements`;
  });
  afterAll(() => app.close());
  beforeEach(() => {
    createRow
      .mockReset()
      .mockImplementation(({ data }: { data: object }) =>
        Promise.resolve({ id: 'announcement', status: 'QUEUED', ...data }),
      );
    storePhoto.mockReset().mockResolvedValue('new-photo');
  });
  const saved = () =>
    (createRow.mock.calls[0]?.[0] as { data: { photoFileId: unknown; targetYearIds: string[] } })
      .data;
  function form(photo: Blob | null, years: string[], extra: Record<string, string> = {}) {
    const data = new FormData();
    data.set('message', 'إعلان مع صورة');
    years.forEach((year) => data.append('yearIds', year));
    Object.entries(extra).forEach(([key, value]) => data.set(key, value));
    if (photo) data.set('photo', photo, 'photo.jpg');
    return data;
  }

  it.each([[[]], [[YEAR]], [[YEAR, OTHER_YEAR]]])(
    'sends its own photo to years %j',
    async (years) => {
      const response = await fetch(url, { method: 'POST', body: form(jpeg, years) });
      expect(response.status).toBe(201);
      expect(storePhoto).toHaveBeenCalledTimes(1);
      expect(saved()).toMatchObject({ photoFileId: 'new-photo', targetYearIds: years });
    },
  );

  it('prefers the uploaded photo over the welcome photo', async () => {
    await fetch(url, { method: 'POST', body: form(jpeg, [], { useWelcomePhoto: 'on' }) });
    expect(saved().photoFileId).toBe('new-photo');
  });

  it.each([
    [false, null],
    [true, 'welcome'],
  ])('still accepts a text announcement (welcome photo: %s)', async (useWelcomePhoto, expected) => {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ message: 'إعلان', yearIds: [YEAR], useWelcomePhoto }),
    });
    expect(response.status).toBe(201);
    expect(storePhoto).not.toHaveBeenCalled();
    expect(saved().photoFileId).toBe(expected);
  });

  it('refuses a file that is not a photo and queues nothing', async () => {
    const pdf = new Blob(['%PDF'], { type: 'application/pdf' });
    const response = await fetch(url, { method: 'POST', body: form(pdf, []) });
    expect(response.status).toBe(400);
    expect(createRow).not.toHaveBeenCalled();
  });

  it('queues nothing when Telegram refuses the photo', async () => {
    storePhoto.mockRejectedValue(new Error('PHOTO_INVALID_DIMENSIONS'));
    const response = await fetch(url, { method: 'POST', body: form(jpeg, []) });
    expect(response.status).toBe(400);
    expect(createRow).not.toHaveBeenCalled();
  });
});
