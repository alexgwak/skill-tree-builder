import { afterEach, describe, expect, it, vi } from 'vitest';
import { createId } from './id';

describe('createId', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns unique ids', () => {
    const ids = new Set(Array.from({ length: 100 }, createId));
    expect(ids.size).toBe(100);
  });

  it('falls back to random bytes when randomUUID is unavailable', () => {
    // In an insecure context, browsers provide getRandomValues but not randomUUID.
    const realCrypto = crypto;
    vi.stubGlobal('crypto', {
      getRandomValues: (array: Uint8Array<ArrayBuffer>) => realCrypto.getRandomValues(array),
    });

    expect(createId()).toMatch(/^[0-9a-f]{32}$/);
  });
});
