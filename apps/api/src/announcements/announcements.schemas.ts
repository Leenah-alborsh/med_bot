import { z } from 'zod';

export const welcomeSchema = z.object({
  message: z.string().trim().min(1).max(1024),
  removePhoto: z
    .preprocess((value) => value === true || value === 'true', z.boolean())
    .default(false),
});
export const announcementSchema = z.object({
  message: z.string().trim().min(1).max(1024),
  // An announcement with a photo arrives as form data, where one chosen year is a
  // plain string and a checkbox is 'on' or 'true'.
  yearIds: z
    .preprocess(
      (value) => (typeof value === 'string' ? [value] : value),
      z.array(z.string().uuid()).max(6).optional(),
    )
    .transform((value) => value ?? []),
  useWelcomePhoto: z
    .preprocess((value) => value === true || value === 'true' || value === 'on', z.boolean())
    .default(false),
});
export const contactSchema = z.object({
  message: z.string().trim().max(500).default(''),
  methods: z
    .array(
      z.object({
        type: z.enum(['phone', 'whatsapp', 'telegram', 'email', 'link']),
        value: z.string().trim().max(300),
        label: z.string().trim().max(40).optional(),
      }),
    )
    .max(8),
});
export type ContactInput = z.infer<typeof contactSchema>;
export type WelcomeInput = z.infer<typeof welcomeSchema>;
export type AnnouncementInput = z.infer<typeof announcementSchema>;
