/** Parse #RGB / #RRGGBB to three.js numeric color. */
export function hexToNum(hex: string): number {
  const raw = hex.replace('#', '').trim()
  if (raw.length === 3) {
    return parseInt(
      raw
        .split('')
        .map((c) => c + c)
        .join(''),
      16,
    )
  }
  return parseInt(raw.slice(0, 6), 16)
}
