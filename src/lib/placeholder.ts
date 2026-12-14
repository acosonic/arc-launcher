// Deterministic placeholder art for games that have no cover image.
// The same name always yields the same colours, so a game looks stable.

function hash(s: string): number {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0
  return Math.abs(h)
}

/** A diagonal two-tone gradient derived from the game's name. */
export function coverGradient(name: string): string {
  const h = hash(name || '?')
  const hue = h % 360
  const hue2 = (hue + 35 + (h % 50)) % 360
  return `linear-gradient(150deg, hsl(${hue} 52% 34%), hsl(${hue2} 58% 17%))`
}

/** One or two letters to show on the placeholder. */
export function initials(name: string): string {
  const parts = (name || '?').trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}
