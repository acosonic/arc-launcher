import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { bugUrl, ideaUrl, systemText } from './report'

describe('reporting a bug', () => {
  it('describes the system without the device model', () => {
    const phone = 'Mozilla/5.0 (Linux; Android 15; SM-S921B Build/AP3A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/142.0.1.2 Mobile Safari/537.36'
    expect(systemText('android', phone)).toBe('Android 15, WebView 142')
    expect(systemText('linux', 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15')).toBe('Linux, WebKit 17.0')
    expect(systemText('windows', '')).toBe('Windows')
  })

  it('fills in fields that the form on GitHub has', () => {
    const url = new URL(bugUrl('1.7.1', 'Linux & friends'))
    expect(url.searchParams.get('system')).toBe('Linux & friends')
    for (const link of [url, new URL(ideaUrl)]) {
      const form = readFileSync(`.github/ISSUE_TEMPLATE/${link.searchParams.get('template')}`, 'utf8')
      for (const name of link.searchParams.keys()) if (name !== 'template') expect(form).toContain(`id: ${name}\n`)
    }
  })
})
