import { describe, expect, it } from 'vitest';
import { fitWithin, preparePhoto } from '../src/lib/announcement-photo';

describe('announcement photo', () => {
  it('shrinks only photos larger than Telegram shows and keeps their shape', () => {
    expect(fitWithin(1280, 720)).toEqual({ width: 1280, height: 720 });
    expect(fitWithin(5120, 2560)).toEqual({ width: 2560, height: 1280 });
    expect(fitWithin(3000, 6000)).toEqual({ width: 1280, height: 2560 });
  });
  it('sends a small photo untouched and refuses other files', async () => {
    const photo = new File(['x'], 'a.png', { type: 'image/png' });
    await expect(preparePhoto(photo)).resolves.toBe(photo);
    await expect(
      preparePhoto(new File(['x'], 'a.pdf', { type: 'application/pdf' })),
    ).rejects.toThrow();
  });
});
