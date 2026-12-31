export const ANNOUNCEMENT_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
// The dashboard host refuses request bodies above 4.5 MB, so larger photos are
// shrunk in the browser first. Telegram shows photos at 2560px at most anyway.
const MAX_DIRECT_BYTES = 4_000_000;
const MAX_SIDE = 2560;

export function fitWithin(width: number, height: number, max = MAX_SIDE) {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

export async function preparePhoto(file: File): Promise<File> {
  if (!ANNOUNCEMENT_PHOTO_TYPES.includes(file.type))
    throw new Error('يجب أن تكون صورة الإعلان بصيغة JPG أو PNG أو WEBP.');
  if (file.size <= MAX_DIRECT_BYTES) return file;
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error('تعذر فتح الصورة. جرّب صورة أخرى.');
  });
  const size = fitWithin(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext('2d');
  if (context) {
    context.fillStyle = '#fff';
    context.fillRect(0, 0, size.width, size.height);
    context.drawImage(bitmap, 0, 0, size.width, size.height);
  }
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', 0.85),
  );
  if (!blob || blob.size > MAX_DIRECT_BYTES)
    throw new Error('حجم الصورة كبير جدًا. اختر صورة أصغر.');
  return new File([blob], 'announcement.jpg', { type: 'image/jpeg' });
}
