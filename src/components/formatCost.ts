/** A skill's cost in words, such as "1 point" or "10 points". */
export function formatCost(cost: number): string {
  return `${cost} ${cost === 1 ? 'point' : 'points'}`;
}
