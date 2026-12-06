/**
 * Creates a random unique id.
 *
 * `crypto.randomUUID()` only exists in secure contexts (HTTPS or localhost). When the dev
 * server is opened from a phone over the local network (plain HTTP), it is missing, so ids
 * fall back to 16 random bytes from `crypto.getRandomValues()`, which works everywhere.
 */
export function createId(): string {
  if (typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}
