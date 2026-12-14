// A small template engine with Smarty syntax, for theme templates (.tpl).
//
// Supported:
//   {$var}  {$game.name}  {$list[0]}  {$item@index}      variables
//   {$name|truncate:20|upper}                            modifiers
//   {if $a > 1 and $b}…{elseif …}…{else}…{/if}           conditions
//   {foreach $games as $game}…{foreachelse}…{/foreach}   loops (also "from= item=")
//   {include file="card.tpl" game=$game}                 other templates
//   {assign var="x" value=$y}                            local variables
//   {* comment *}   {literal}…{/literal}
//
// Variables are HTML-escaped unless printed with `nofilter`. As in Smarty,
// a `{` followed by whitespace is plain text, so CSS blocks need no escaping.
// Templates only read data: there is no way to call code from one.

import { modifiers, SafeString, escapeHtml } from './modifiers'

export class TemplateError extends Error {
  constructor(message: string, public file: string, public line: number) {
    super(`${file}, line ${line}: ${message}`)
  }
}

/** Returns the source of a template, or undefined when it does not exist. */
export type Loader = (file: string) => string | undefined

const MAX_INCLUDE_DEPTH = 20
const MAX_OUTPUT = 5_000_000

// ── Scope ──────────────────────────────────────────────────────────────────

interface LoopInfo { index: number; iteration: number; first: boolean; last: boolean; total: number }

class Scope {
  private vars = new Map<string, unknown>()
  private loops = new Map<string, LoopInfo>()
  constructor(private parent?: Scope) {}

  get(name: string): unknown {
    for (let s: Scope | undefined = this; s; s = s.parent) {
      if (s.vars.has(name)) return s.vars.get(name)
    }
    return undefined
  }
  set(name: string, value: unknown) { this.vars.set(name, value) }
  loop(name: string): LoopInfo | undefined {
    for (let s: Scope | undefined = this; s; s = s.parent) {
      const l = s.loops.get(name)
      if (l) return l
    }
    return undefined
  }
  setLoop(name: string, info: LoopInfo) { this.loops.set(name, info) }
}

/** Reads a property without ever reaching into prototypes. */
function prop(value: unknown, key: unknown): unknown {
  if (value == null) return undefined
  const k = String(key)
  if (Array.isArray(value) || typeof value === 'string') {
    if (k === 'length') return value.length
    return /^\d+$/.test(k) ? value[Number(k)] : undefined
  }
  if (typeof value === 'object' && Object.prototype.hasOwnProperty.call(value, k)) {
    return (value as Record<string, unknown>)[k]
  }
  return undefined
}

function truthy(v: unknown): boolean {
  if (Array.isArray(v)) return v.length > 0
  if (v instanceof SafeString) return v.value.length > 0
  return !!v && v !== '0'
}

// ── Expressions ────────────────────────────────────────────────────────────

type Expr = (scope: Scope) => unknown

type Tok =
  | { k: 'var'; v: string }
  | { k: 'num'; v: number }
  | { k: 'str'; v: string }
  | { k: 'id'; v: string }
  | { k: 'op'; v: string }

const WORD_OPS = new Map(Object.entries({
  and: '&&', or: '||', not: '!', eq: '==', ne: '!=', neq: '!=',
  gt: '>', lt: '<', gte: '>=', ge: '>=', lte: '<=', le: '<=', mod: '%',
}))

function lex(src: string): Tok[] {
  const out: Tok[] = []
  let i = 0
  while (i < src.length) {
    const c = src[i]
    if (/\s/.test(c)) { i++; continue }
    if (c === '$') {
      const m = /^\$([A-Za-z_]\w*)/.exec(src.slice(i))
      if (!m) throw new Error('"$" must be followed by a variable name')
      out.push({ k: 'var', v: m[1] }); i += m[0].length; continue
    }
    if (c === '"' || c === "'") {
      let j = i + 1, s = ''
      while (j < src.length && src[j] !== c) {
        if (src[j] === '\\' && j + 1 < src.length) { j++; s += src[j] === 'n' ? '\n' : src[j] }
        else s += src[j]
        j++
      }
      if (j >= src.length) throw new Error('unterminated string')
      out.push({ k: 'str', v: s }); i = j + 1; continue
    }
    const num = /^\d+(\.\d+)?/.exec(src.slice(i))
    if (num) { out.push({ k: 'num', v: Number(num[0]) }); i += num[0].length; continue }
    const id = /^[A-Za-z_][\w-]*/.exec(src.slice(i))
    if (id) {
      const w = id[0]
      const op = WORD_OPS.get(w)
      if (op && src[i + w.length] !== '=') out.push({ k: 'op', v: op })
      else out.push({ k: 'id', v: w })
      i += w.length; continue
    }
    const op = /^(===|!==|==|!=|>=|<=|&&|\|\||=>|[-+*\/%<>!|:.()\[\]=@,])/.exec(src.slice(i))
    if (!op) throw new Error(`unexpected character "${c}"`)
    out.push({ k: 'op', v: op[0] === '===' ? '==' : op[0] === '!==' ? '!=' : op[0] })
    i += op[0].length
  }
  return out
}

class Parser {
  pos = 0
  constructor(private toks: Tok[]) {}

  get done() { return this.pos >= this.toks.length }
  peek(): Tok | undefined { return this.toks[this.pos] }
  isOp(v: string) { const t = this.peek(); return !!t && t.k === 'op' && t.v === v }
  eat(v: string): boolean { if (this.isOp(v)) { this.pos++; return true } return false }
  expect(v: string) { if (!this.eat(v)) throw new Error(`expected "${v}"`) }

  expr(): Expr { return this.or() }

  private or(): Expr {
    let left = this.and()
    while (this.eat('||')) { const l = left, r = this.and(); left = s => truthy(l(s)) || truthy(r(s)) }
    return left
  }
  private and(): Expr {
    let left = this.not()
    while (this.eat('&&')) { const l = left, r = this.not(); left = s => truthy(l(s)) && truthy(r(s)) }
    return left
  }
  private not(): Expr {
    if (this.eat('!')) { const e = this.not(); return s => !truthy(e(s)) }
    return this.compare()
  }
  private compare(): Expr {
    const left = this.sum()
    const t = this.peek()
    if (t && t.k === 'op' && ['==', '!=', '>', '<', '>=', '<='].includes(t.v)) {
      this.pos++
      const right = this.sum()
      const op = t.v
      return s => {
        const a = plain(left(s)), b = plain(right(s))
        switch (op) {
          // Loose, as in PHP: {if $year == "2006"} matches the number 2006.
          case '==': return a == b // eslint-disable-line eqeqeq
          case '!=': return a != b // eslint-disable-line eqeqeq
          case '>': return (a as number) > (b as number)
          case '<': return (a as number) < (b as number)
          case '>=': return (a as number) >= (b as number)
          default: return (a as number) <= (b as number)
        }
      }
    }
    return left
  }
  private sum(): Expr {
    let left = this.product()
    for (;;) {
      if (this.eat('+')) { const l = left, r = this.product(); left = s => Number(l(s)) + Number(r(s)) }
      else if (this.eat('-')) { const l = left, r = this.product(); left = s => Number(l(s)) - Number(r(s)) }
      else return left
    }
  }
  private product(): Expr {
    let left = this.unary()
    for (;;) {
      if (this.eat('*')) { const l = left, r = this.unary(); left = s => Number(l(s)) * Number(r(s)) }
      else if (this.eat('/')) { const l = left, r = this.unary(); left = s => Number(l(s)) / Number(r(s)) }
      else if (this.eat('%')) { const l = left, r = this.unary(); left = s => Number(l(s)) % Number(r(s)) }
      else return left
    }
  }
  private unary(): Expr {
    if (this.eat('-')) { const e = this.unary(); return s => -Number(e(s)) }
    return this.withModifiers(this.primary())
  }

  private withModifiers(base: Expr): Expr {
    let e = base
    while (this.eat('|')) {
      const t = this.peek()
      if (!t || t.k !== 'id') throw new Error('expected a modifier name after "|"')
      this.pos++
      const fn = Object.prototype.hasOwnProperty.call(modifiers, t.v) ? modifiers[t.v] : undefined
      if (!fn) throw new Error(`unknown modifier "${t.v}"`)
      const args: Expr[] = []
      while (this.eat(':')) args.push(this.primary())
      const inner = e
      e = s => fn(inner(s), ...args.map(a => a(s)))
    }
    return e
  }

  /** A literal, a variable with its property chain, or a parenthesised expression. */
  primary(): Expr {
    const t = this.peek()
    if (!t) throw new Error('unexpected end of expression')
    this.pos++
    if (t.k === 'num' || t.k === 'str') { const v = t.v; return () => v }
    if (t.k === 'id') {
      if (t.v === 'true') return () => true
      if (t.v === 'false') return () => false
      if (t.v === 'null') return () => null
      throw new Error(`unexpected "${t.v}"`)
    }
    if (t.k === 'op' && t.v === '(') { const e = this.expr(); this.expect(')'); return e }
    if (t.k !== 'var') throw new Error(`unexpected "${t.v}"`)

    const name = t.v
    if (this.eat('@')) {
      const p = this.peek()
      if (!p || p.k !== 'id') throw new Error('expected a loop property after "@"')
      this.pos++
      const key = p.v as keyof LoopInfo
      return s => s.loop(name)?.[key]
    }
    let e: Expr = s => s.get(name)
    for (;;) {
      if (this.eat('.')) {
        const p = this.peek()
        if (!p || (p.k !== 'id' && p.k !== 'num')) throw new Error('expected a property name after "."')
        this.pos++
        const key = p.v, inner = e
        e = s => prop(inner(s), key)
      } else if (this.eat('[')) {
        const idx = this.expr(); this.expect(']')
        const inner = e
        e = s => prop(inner(s), idx(s))
      } else return e
    }
  }

  /** `name=expr name2=expr` pairs, as used by include, assign and foreach. */
  attributes(): [string, Expr][] {
    const out: [string, Expr][] = []
    while (!this.done) {
      const t = this.peek()!
      if (t.k !== 'id') throw new Error(`expected an attribute name, got "${t.v}"`)
      this.pos++
      this.expect('=')
      // A bare word is a string, the old Smarty 2 way: item=game.
      const v = this.peek()
      if (v && v.k === 'id' && !['true', 'false', 'null'].includes(v.v)) {
        this.pos++
        const word = v.v
        out.push([t.v, () => word])
      } else out.push([t.v, this.expr()])
    }
    return out
  }
}

function plain(v: unknown): unknown {
  return v instanceof SafeString ? v.value : v
}

// ── Template tree ──────────────────────────────────────────────────────────

type Node =
  | { t: 'text'; v: string }
  | { t: 'print'; e: Expr; raw: boolean; line: number }
  | { t: 'if'; branches: { cond: Expr; body: Node[] }[]; otherwise?: Node[] }
  | { t: 'foreach'; list: Expr; item: string; key?: string; body: Node[]; empty?: Node[]; line: number }
  | { t: 'include'; file: Expr; args: [string, Expr][]; line: number }
  | { t: 'assign'; name: string; e: Expr }

interface RawTag { body: string; line: number }

/** Splits a template into text and `{tags}`. */
function scan(src: string): (string | RawTag)[] {
  const out: (string | RawTag)[] = []
  let text = '', i = 0, line = 1
  const flush = () => { if (text) { out.push(text); text = '' } }
  while (i < src.length) {
    const c = src[i]
    if (c !== '{') { if (c === '\n') line++; text += c; i++; continue }
    const next = src[i + 1]
    if (next === undefined || /\s/.test(next) || next === '}') { text += c; i++; continue }
    if (next === '*') {
      const end = src.indexOf('*}', i + 2)
      const stop = end < 0 ? src.length : end + 2
      line += src.slice(i, stop).split('\n').length - 1
      i = stop; continue
    }
    // Find the closing brace, skipping braces inside quotes.
    let j = i + 1, quote = ''
    while (j < src.length) {
      const d = src[j]
      if (quote) { if (d === '\\') j++; else if (d === quote) quote = '' }
      else if (d === '"' || d === "'") quote = d
      else if (d === '}') break
      j++
    }
    if (j >= src.length) { text += c; i++; continue }
    const body = src.slice(i + 1, j)
    if (body === 'literal') {
      const end = src.indexOf('{/literal}', j)
      const lit = src.slice(j + 1, end < 0 ? src.length : end)
      text += lit
      line += lit.split('\n').length - 1
      i = end < 0 ? src.length : end + '{/literal}'.length
      continue
    }
    flush()
    out.push({ body, line })
    line += body.split('\n').length - 1
    i = j + 1
  }
  flush()
  return out
}

function compile(src: string, file: string): Node[] {
  const parts = scan(src)
  let pos = 0

  const fail = (msg: string, line: number): never => { throw new TemplateError(msg, file, line) }
  const parser = (code: string, line: number): Parser => {
    try { return new Parser(lex(code)) } catch (e) { return fail((e as Error).message, line) }
  }
  const guard = <T>(line: number, fn: () => T): T => {
    try { return fn() } catch (e) {
      if (e instanceof TemplateError) throw e
      return fail((e as Error).message, line)
    }
  }
  const whole = (code: string, line: number): Expr => guard(line, () => {
    const p = parser(code, line)
    const e = p.expr()
    if (!p.done) throw new Error(`unexpected "${p.peek()!.v}"`)
    return e
  })

  /** Parses nodes until one of the `stop` tags; returns the tag that ended the block. */
  function block(stop: string[], opener?: RawTag): { nodes: Node[]; end?: RawTag & { name: string; rest: string } } {
    const nodes: Node[] = []
    while (pos < parts.length) {
      const part = parts[pos++]
      if (typeof part === 'string') { nodes.push({ t: 'text', v: part }); continue }
      const { body, line } = part
      const first = body[0]

      if (first === '$' || first === '"' || first === "'" || first === '(' || first === '!' || first === '-' || /\d/.test(first)) {
        nodes.push(guard(line, () => {
          const p = parser(body, line)
          const e = p.expr()
          let raw = false
          const t = p.peek()
          if (t && t.k === 'id' && t.v === 'nofilter') { raw = true; p.pos++ }
          if (!p.done) throw new Error(`unexpected "${p.peek()!.v}"`)
          return { t: 'print', e, raw, line } as Node
        }))
        continue
      }

      const m = /^(\/?[A-Za-z_]\w*)\s*([\s\S]*)$/.exec(body)
      if (!m) fail(`cannot understand "{${body}}"`, line)
      const name = m![1], rest = m![2]

      if (stop.includes(name)) return { nodes, end: { body, line, name, rest } }

      if (name === 'if') {
        const branches: { cond: Expr; body: Node[] }[] = []
        let otherwise: Node[] | undefined
        let cond = whole(rest, line)
        for (;;) {
          const b = block(['elseif', 'else', '/if'], part)
          if (otherwise) otherwise = b.nodes
          else branches.push({ cond, body: b.nodes })
          if (b.end!.name === '/if') break
          if (otherwise) fail('{else} must be the last branch of an {if}', b.end!.line)
          if (b.end!.name === 'elseif') cond = whole(b.end!.rest, b.end!.line)
          else {
            otherwise = []
            const last = block(['/if'], part)
            otherwise = last.nodes
            break
          }
        }
        nodes.push({ t: 'if', branches, otherwise })
      } else if (name === 'foreach') {
        const head = guard(line, () => {
          const p = parser(rest, line)
          const t = p.peek()
          if (t && t.k === 'id') {
            // Smarty 2: {foreach from=$games item=game key=i}
            const a = new Map(p.attributes())
            const from = a.get('from'), item = a.get('item')
            if (!from || !item) throw new Error('{foreach} needs from= and item=')
            const none = new Scope()
            return { list: from, item: String(item(none)), key: a.has('key') ? String(a.get('key')!(none)) : undefined }
          }
          const list = p.primary()
          const as = p.peek()
          if (!as || as.k !== 'id' || as.v !== 'as') throw new Error('expected "as" in {foreach}')
          p.pos++
          const names: string[] = []
          for (;;) {
            const v = p.peek()
            if (!v || v.k !== 'var') throw new Error('expected a variable after "as"')
            p.pos++
            names.push(v.v)
            if (!p.eat('=>')) break
          }
          if (!p.done || names.length > 2) throw new Error('cannot understand this {foreach}')
          return names.length === 2 ? { list, key: names[0], item: names[1] } : { list, item: names[0], key: undefined }
        })
        const b = block(['foreachelse', '/foreach'], part)
        let empty: Node[] | undefined
        if (b.end!.name === 'foreachelse') empty = block(['/foreach'], part).nodes
        nodes.push({ t: 'foreach', ...head, body: b.nodes, empty, line })
      } else if (name === 'include') {
        const args = guard(line, () => parser(rest, line).attributes())
        const fileArg = args.find(a => a[0] === 'file')
        if (!fileArg) fail('{include} needs file="…"', line)
        nodes.push({ t: 'include', file: fileArg![1], args: args.filter(a => a[0] !== 'file'), line })
      } else if (name === 'assign') {
        const a = new Map(guard(line, () => parser(rest, line).attributes()))
        const v = a.get('var'), value = a.get('value')
        if (!v || !value) fail('{assign} needs var= and value=', line)
        nodes.push({ t: 'assign', name: String(v!(new Scope())).replace(/^\$/, ''), e: value! })
      } else if (name.startsWith('/') || ['else', 'elseif', 'foreachelse'].includes(name)) {
        fail(`{${name}} without a matching opening tag`, line)
      } else {
        fail(`unknown tag {${name}}`, line)
      }
    }
    if (stop.length) fail(`{${opener!.body.split(/\s/)[0]}} is never closed`, opener!.line)
    return { nodes }
  }

  return block([]).nodes
}

// ── Rendering ──────────────────────────────────────────────────────────────

const cache = new Map<string, Node[]>()

function compiled(file: string, src: string): Node[] {
  const key = file + '\0' + src
  let nodes = cache.get(key)
  if (!nodes) {
    if (cache.size > 200) cache.clear()
    nodes = compile(src, file)
    cache.set(key, nodes)
  }
  return nodes
}

function toText(v: unknown): string {
  if (v == null || v === false) return ''
  if (v === true) return '1'
  if (Array.isArray(v)) return v.map(toText).join(', ')
  if (typeof v === 'object') return ''
  return String(v)
}

function entries(v: unknown): [unknown, unknown][] {
  if (Array.isArray(v)) return v.map((x, i) => [i, x])
  if (v && typeof v === 'object') return Object.entries(v as object)
  return []
}

/** Renders the template `file` with `data` and returns HTML. */
export function render(file: string, data: Record<string, unknown>, load: Loader): string {
  let out = ''

  function run(nodes: Node[], scope: Scope, current: string, depth: number) {
    for (const n of nodes) {
      if (out.length > MAX_OUTPUT) throw new TemplateError('output is too large', current, 1)
      switch (n.t) {
        case 'text': out += n.v; break
        case 'print': {
          const v = evaluate(n.e, scope, current, n.line)
          out += v instanceof SafeString ? v.value : n.raw ? toText(v) : escapeHtml(toText(v))
          break
        }
        case 'if': {
          const hit = n.branches.find(b => truthy(b.cond(scope)))
          if (hit) run(hit.body, scope, current, depth)
          else if (n.otherwise) run(n.otherwise, scope, current, depth)
          break
        }
        case 'foreach': {
          const items = entries(evaluate(n.list, scope, current, n.line))
          if (!items.length) { if (n.empty) run(n.empty, scope, current, depth); break }
          items.forEach(([key, value], i) => {
            const inner = new Scope(scope)
            inner.set(n.item, value)
            if (n.key) inner.set(n.key, key)
            inner.setLoop(n.item, { index: i, iteration: i + 1, first: i === 0, last: i === items.length - 1, total: items.length })
            run(n.body, inner, current, depth)
          })
          break
        }
        case 'assign': scope.set(n.name, n.e(scope)); break
        case 'include': {
          const target = toText(plain(n.file(scope)))
          if (depth >= MAX_INCLUDE_DEPTH) throw new TemplateError(`{include} nested too deep (does "${target}" include itself?)`, current, n.line)
          const src = load(target)
          if (src === undefined) throw new TemplateError(`included template "${target}" is not in the theme folder`, current, n.line)
          const inner = new Scope(scope)
          for (const [k, e] of n.args) inner.set(k, e(scope))
          run(compiled(target, src), inner, target, depth + 1)
          break
        }
      }
    }
  }

  function evaluate(e: Expr, scope: Scope, current: string, line: number): unknown {
    try { return e(scope) } catch (err) { throw new TemplateError((err as Error).message, current, line) }
  }

  const src = load(file)
  if (src === undefined) throw new TemplateError('template not found', file, 1)
  const root = new Scope()
  for (const [k, v] of Object.entries(data)) root.set(k, v)
  run(compiled(file, src), root, file, 0)
  return out
}
