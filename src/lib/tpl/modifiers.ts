// Modifiers for theme templates: {$value|name:arg1:arg2}

/** HTML that is already safe to print as is. */
export class SafeString {
  constructor(public value: string) {}
  toString() { return this.value }
}

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function str(v: unknown): string {
  if (v == null || v === false) return ''
  if (v instanceof SafeString) return v.value
  if (Array.isArray(v)) return v.map(str).join(', ')
  if (typeof v === 'object') return ''
  return String(v)
}

const pad = (n: number) => String(n).padStart(2, '0')
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

/** strftime-style formatting of a timestamp (seconds or milliseconds) or date string. */
function dateFormat(v: unknown, format: unknown = '%Y-%m-%d'): string {
  if (v == null || v === '' || v === 0) return ''
  const n = typeof v === 'number' ? v : Number(v)
  const d = Number.isFinite(n) ? new Date(n < 1e11 ? n * 1000 : n) : new Date(str(v))
  if (isNaN(d.getTime())) return ''
  const map: Record<string, string> = {
    Y: String(d.getFullYear()), y: pad(d.getFullYear() % 100),
    m: pad(d.getMonth() + 1), d: pad(d.getDate()), e: String(d.getDate()),
    H: pad(d.getHours()), M: pad(d.getMinutes()), S: pad(d.getSeconds()),
    B: MONTHS[d.getMonth()], b: MONTHS[d.getMonth()].slice(0, 3),
    A: DAYS[d.getDay()], a: DAYS[d.getDay()].slice(0, 3), '%': '%',
  }
  return str(format).replace(/%([A-Za-z%])/g, (all, c) => map[c] ?? all)
}

type Modifier = (value: unknown, ...args: unknown[]) => unknown

export const modifiers: Record<string, Modifier> = {
  upper: v => str(v).toUpperCase(),
  lower: v => str(v).toLowerCase(),
  capitalize: v => str(v).replace(/(^|\s)(\S)/g, (_, a, b) => a + b.toUpperCase()),
  trim: v => str(v).trim(),
  truncate: (v, len = 80, etc = '…') => {
    const s = str(v), n = Number(len)
    return s.length > n ? s.slice(0, Math.max(0, n - str(etc).length)).trimEnd() + str(etc) : s
  },
  default: (v, fallback = '') => (v == null || v === '' || v === false ? fallback : v),
  count: v => (Array.isArray(v) ? v.length : v && typeof v === 'object' ? Object.keys(v).length : str(v).length),
  cat: (v, more = '') => str(v) + str(more),
  replace: (v, from = '', to = '') => str(v).split(str(from)).join(str(to)),
  join: (v, sep = ', ') => (Array.isArray(v) ? v.map(str).join(str(sep)) : str(v)),
  first: v => (Array.isArray(v) ? v[0] : str(v)[0]),
  last: v => (Array.isArray(v) ? v[v.length - 1] : str(v).slice(-1)),
  slice: (v, start = 0, count) => {
    const a = Number(start), b = count == null ? undefined : a + Number(count)
    return Array.isArray(v) ? v.slice(a, b) : str(v).slice(a, b)
  },
  contains: (v, needle) => (Array.isArray(v) ? v.some(x => str(x) === str(needle)) : str(v).includes(str(needle))),
  round: (v, digits = 0) => Number(Number(v).toFixed(Number(digits))),
  date_format: dateFormat,
  strip_tags: v => str(v).replace(/<[^>]*>/g, ''),
  escape: (v, mode = 'html') => (mode === 'url' ? encodeURIComponent(str(v)) : new SafeString(escapeHtml(str(v)))),
  nl2br: v => new SafeString(escapeHtml(str(v)).replace(/\r?\n/g, '<br>')),
}
