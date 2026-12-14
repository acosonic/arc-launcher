// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { sanitize } from './sanitize'
import { render } from './engine'

describe('sanitize', () => {
  it('removes everything that could run code', () => {
    const dirty = [
      '<script>alert(1)</script>',
      '<img src="x" onerror="alert(1)">',
      '<button onclick="alert(1)" data-action="play">Play</button>',
      '<a href="javascript:alert(1)">x</a>',
      '<a href="JaVaScRiPt:alert(1)">y</a>',
      '<iframe src="https://example.com"></iframe>',
      '<iframe srcdoc="<script>alert(1)</script>"></iframe>',
      '<object data="x"></object><embed src="x">',
      '<form action="https://example.com"><input name="q"></form>',
      '<svg><script>alert(1)</script><a xlink:href="javascript:alert(1)"><text>t</text></a></svg>',
      '<math><mtext><script>alert(1)</script></mtext></math>',
      '<div style="x" onmouseover="alert(1)">d</div>',
      '<meta http-equiv="refresh" content="0;url=https://example.com">',
      '<base href="https://example.com/">',
    ].join('')
    const clean = sanitize(dirty)
    expect(clean).not.toMatch(/<script|onerror|onclick|onmouseover|javascript:|<iframe|<object|<embed|<form|<meta|<base|alert\(/i)
  })

  it('keeps ordinary markup, action hooks, slots, styles and icons', () => {
    const html = '<div class="card" data-action="open" data-id="42" style="color: red">' +
      '<img src="https://example.com/a.png" alt="a">' +
      '<div data-slot="cover" data-id="42"></div>' +
      '<svg viewBox="0 0 24 24" fill="none"><path d="M1 1h2"></path></svg>' +
      '<a href="https://example.com" target="_blank">site</a></div>'
    const clean = sanitize(html)
    expect(clean).toContain('data-action="open"')
    expect(clean).toContain('data-id="42"')
    expect(clean).toContain('data-slot="cover"')
    expect(clean).toContain('style="color: red"')
    expect(clean).toContain('<path d="M1 1h2">')
    expect(clean).toContain('src="https://example.com/a.png"')
    expect(clean).toMatch(/rel="noopener noreferrer"/)
  })

  it('a hostile game name cannot break out of a template', () => {
    const tpl = '<b title="{$n}">{$n}</b><i>{$n nofilter}</i>'
    const out = sanitize(render('t.tpl', { n: '"><img src=x onerror=alert(1)><script>alert(2)</script>' }, f => (f === 't.tpl' ? tpl : undefined)))
    const doc = new DOMParser().parseFromString(out, 'text/html')
    expect(doc.querySelectorAll('script').length).toBe(0)
    const handlers = [...doc.querySelectorAll('*')].flatMap(el => el.getAttributeNames().filter(a => a.startsWith('on')))
    expect(handlers).toEqual([])
    // Escaped output is text: the name shows up literally, markup and all.
    expect(doc.querySelector('b')!.textContent).toContain('<script>alert(2)</script>')
  })
})
