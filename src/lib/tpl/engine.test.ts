import { describe, expect, it } from 'vitest'
import { render, TemplateError } from './engine'

const one = (src: string, data: Record<string, unknown> = {}, more: Record<string, string> = {}) =>
  render('t.tpl', data, f => (f === 't.tpl' ? src : more[f]))

describe('variables', () => {
  it('prints values and property chains', () => {
    const data = { game: { name: 'Doom', genres: ['FPS', 'Retro'], meta: { score: 90 } } }
    expect(one('{$game.name} {$game.genres[1]} {$game.genres.0} {$game.meta.score}', data)).toBe('Doom Retro FPS 90')
  })

  it('escapes HTML unless nofilter is given', () => {
    const data = { x: '<b onclick="x">&</b>' }
    expect(one('{$x}', data)).toBe('&lt;b onclick=&quot;x&quot;&gt;&amp;&lt;/b&gt;')
    expect(one('{$x nofilter}', data)).toBe('<b onclick="x">&</b>')
  })

  it('prints nothing for missing values', () => {
    expect(one('[{$nope}][{$a.b.c}][{$n}]', { n: null })).toBe('[][][]')
  })

  it('never reaches into prototypes', () => {
    expect(one('[{$o.constructor}][{$o.__proto__}][{$s.constructor}][{$a.push}]', { o: {}, s: 'x', a: [] })).toBe('[][][][]')
  })

  it('leaves braces followed by whitespace alone', () => {
    expect(one('a { color: red } b {} {$x}', { x: 1 })).toBe('a { color: red } b {} 1')
  })

  it('drops comments and keeps literal blocks', () => {
    expect(one('a{* gone\n {$x} *}b{literal}{$x}{if}{/literal}c')).toBe('ab{$x}{if}c')
  })
})

describe('modifiers', () => {
  it('chains them with arguments', () => {
    expect(one('{$n|truncate:8|upper}', { n: 'SuperTuxKart' })).toBe('SUPERTU…')
    expect(one('{$n|truncate:6:"..."}', { n: 'SuperTuxKart' })).toBe('Sup...')
    expect(one('{$n|default:"none"} {$m|default:$n}', { n: '', m: 'x' })).toBe('none x')
    expect(one('{$g|join:" / "} ({$g|count})', { g: ['a', 'b'] })).toBe('a / b (2)')
    expect(one('{$n|replace:"a":"o"|capitalize|cat:"!"}', { n: 'banana man' })).toBe('Bonono Mon!')
  })

  it('tests membership with contains', () => {
    const t = '{foreach $all as $t}{if $on|contains:$t}[{$t}]{else}{$t}{/if} {/foreach}'
    expect(one(t, { all: ['a', 'b', 'c'], on: ['b'] })).toBe('a [b] c ')
  })

  it('formats dates given in seconds or milliseconds', () => {
    const ms = new Date(2024, 2, 5, 14, 7).getTime()
    expect(one('{$t|date_format:"%d.%m.%Y %H:%M"}', { t: ms })).toBe('05.03.2024 14:07')
    expect(one('{$t|date_format}', { t: ms / 1000 })).toBe('2024-03-05')
    expect(one('[{$t|date_format}]', { t: null })).toBe('[]')
  })

  it('nl2br escapes first and is not escaped again', () => {
    expect(one('{$d|nl2br}', { d: 'a<b\nc' })).toBe('a&lt;b<br>c')
  })

  it('reports an unknown modifier', () => {
    expect(() => one('\n{$x|explode}')).toThrow(/t\.tpl, line 2: unknown modifier "explode"/)
    expect(() => one('{$x|constructor}')).toThrow(/unknown modifier/)
  })
})

describe('if', () => {
  it('handles elseif and else', () => {
    const t = '{if $s >= 75}good{elseif $s >= 50}mixed{else}bad{/if}'
    expect([90, 60, 10].map(s => one(t, { s }))).toEqual(['good', 'mixed', 'bad'])
  })

  it('supports word operators, not, and/or, parentheses', () => {
    expect(one('{if $a eq 1 and not $b}y{/if}', { a: 1, b: false })).toBe('y')
    expect(one('{if ($a gt 5 or $b) && $c != "x"}y{else}n{/if}', { a: 1, b: 1, c: 'z' })).toBe('y')
    expect(one('{if !$list}empty{/if}', { list: [] })).toBe('empty')
  })

  it('compares loosely like PHP and does arithmetic', () => {
    expect(one('{if $y == "2006"}y{/if} {$a + 2 * 3} {$a % 2}', { y: 2006, a: 4 })).toBe('y 10 0')
  })

  it('nests', () => {
    expect(one('{if $a}{if $b}ab{else}a{/if}{else}-{/if}', { a: 1, b: 0 })).toBe('a')
  })
})

describe('foreach', () => {
  it('loops with loop properties', () => {
    const t = '{foreach $g as $x}{$x@iteration}/{$x@total}:{$x}{if !$x@last},{/if}{/foreach}'
    expect(one(t, { g: ['a', 'b', 'c'] })).toBe('1/3:a,2/3:b,3/3:c')
  })

  it('supports keys, foreachelse and the Smarty 2 form', () => {
    expect(one('{foreach $o as $k => $v}{$k}={$v};{/foreach}', { o: { a: 1, b: 2 } })).toBe('a=1;b=2;')
    expect(one('{foreach $g as $x}x{foreachelse}none{/foreach}', { g: [] })).toBe('none')
    expect(one('{foreach from=$g item=x key=i}{$i}{$x}{/foreach}', { g: ['a', 'b'] })).toBe('0a1b')
  })

  it('keeps the loop variable inside the loop', () => {
    expect(one('{foreach $g as $x}{$x}{/foreach}[{$x}]', { g: [1] })).toBe('1[]')
  })
})

describe('include and assign', () => {
  it('includes with arguments and sees outer variables', () => {
    const card = '<i>{$game.name}{$suffix}{$outer}</i>'
    const out = one('{foreach $games as $g}{include file="card.tpl" game=$g suffix="!"}{/foreach}',
      { games: [{ name: 'A' }, { name: 'B' }], outer: '?' }, { 'card.tpl': card })
    expect(out).toBe('<i>A!?</i><i>B!?</i>')
  })

  it('reports a missing include and endless recursion', () => {
    expect(() => one('{include file="nope.tpl"}')).toThrow(/"nope\.tpl" is not in the theme folder/)
    expect(() => one('{include file="t.tpl"}')).toThrow(/nested too deep/)
  })

  it('assigns', () => {
    expect(one('{assign var="n" value=$a|upper}{$n}{$n}', { a: 'x' })).toBe('XX')
  })
})

describe('errors', () => {
  it('names the file and line', () => {
    const bad = (src: string) => { try { one(src) } catch (e) { return e as TemplateError } throw new Error('did not throw') }
    expect(bad('a\nb\n{if $x}').message).toBe('t.tpl, line 3: {if} is never closed')
    expect(bad('{/if}').message).toMatch(/\{\/if\} without a matching opening tag/)
    expect(bad('\n{php}echo 1;{/php}').message).toBe('t.tpl, line 2: unknown tag {php}')
    expect(bad('{$a +}').line).toBe(1)
    expect(bad('{foreach $a}{/foreach}').message).toMatch(/expected "as"/)
  })

  it('reports errors inside an included file under its own name', () => {
    expect(() => one('{include file="c.tpl"}', {}, { 'c.tpl': '\n\n{$x|nope}' })).toThrow(/^c\.tpl, line 3/)
  })
})
