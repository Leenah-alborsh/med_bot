import { cookies } from 'next/headers';
import { cache } from 'react';
import { createTranslator, LANGUAGE_COOKIE, parseLang } from './i18n';

export const getT = cache(async () =>
  createTranslator(parseLang((await cookies()).get(LANGUAGE_COOKIE)?.value)),
);
