const listFormat = new Intl.ListFormat('en', { style: 'long', type: 'conjunction' });

/** Joins names into a readable list: "a", "a and b", "a, b, and c". */
export function formatList(items: readonly string[]): string {
  return listFormat.format(items);
}
