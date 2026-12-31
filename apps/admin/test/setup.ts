import { vi } from 'vitest';

// Pages read the interface language from a cookie; tests render the Arabic default.
vi.mock('next/headers', () => ({
  cookies: () => Promise.resolve({ get: () => undefined, has: () => false, toString: () => '' }),
}));
