#!/usr/bin/env node
// Arc Launcher MCP Server
// Exposes the Arc Launcher game library and configuration to AI agents via MCP.
// Reads and writes %APPDATA%\com.acosonic.arc-launcher\store.json directly —
// the launcher does not need to be running.

import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js'
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs'
import { dirname, join } from 'path'
import { homedir, platform } from 'os'
import { randomUUID } from 'crypto'

function storePath() {
  switch (platform()) {
    case 'win32':  return join(process.env.APPDATA ?? homedir(), 'com.acosonic.arc-launcher', 'store.json')
    case 'darwin': return join(homedir(), 'Library', 'Application Support', 'com.acosonic.arc-launcher', 'store.json')
    default:       return join(process.env.XDG_DATA_HOME ?? join(homedir(), '.local', 'share'), 'com.acosonic.arc-launcher', 'store.json')
  }
}

const EMPTY_STORE = { games: [], api_keys: { openai: '', rawg: '', thegamesdb: '', youtube: '' }, theme: null }

function readStore() {
  const p = storePath()
  if (!existsSync(p)) return structuredClone(EMPTY_STORE)
  try { return JSON.parse(readFileSync(p, 'utf8')) }
  catch { return structuredClone(EMPTY_STORE) }
}

function writeStore(data) {
  const p = storePath()
  mkdirSync(dirname(p), { recursive: true })
  writeFileSync(p, JSON.stringify(data, null, 2), 'utf8')
}

function ok(text)  { return { content: [{ type: 'text', text }] } }
function json(obj) { return ok(JSON.stringify(obj, null, 2)) }

// ── Tool definitions ────────────────────────────────────────────────────────

const TOOLS = [
  {
    name: 'list_games',
    description: 'List all games in the Arc Launcher library. All filter params are optional.',
    inputSchema: {
      type: 'object',
      properties: {
        search:   { type: 'string',  description: 'Partial name match (case-insensitive)' },
        platform: { type: 'string',  description: 'Emulated platform, e.g. "PlayStation 2"' },
        genre:    { type: 'string',  description: 'Genre partial match' },
        folder:   { type: 'string',  description: 'Exact folder/category name' },
        tag:      { type: 'string',  description: 'Exact tag' },
        favorite: { type: 'boolean', description: 'If true, return only favorites' },
      }
    }
  },
  {
    name: 'get_game',
    description: 'Get full details of one game by id or name. Returns the first match when searching by name.',
    inputSchema: {
      type: 'object',
      properties: {
        id:   { type: 'string', description: 'Game UUID' },
        name: { type: 'string', description: 'Partial game name (case-insensitive)' },
      }
    }
  },
  {
    name: 'update_game',
    description: 'Update one or more fields of an existing game. Only the fields you provide will change.',
    inputSchema: {
      type: 'object',
      required: ['id'],
      properties: {
        id:               { type: 'string' },
        name:             { type: 'string' },
        executable_path:  { type: 'string', description: 'Path to the exe/ROM, or a steam://rungameid/APPID URI' },
        folder:           { type: ['string', 'null'], description: 'Category folder name, or null to clear' },
        tags:             { type: 'array',  items: { type: 'string' }, description: 'Full tag list (replaces existing)' },
        favorite:         { type: 'boolean' },
        launch_args:      { type: ['string', 'null'] },
        cover_url:        { type: ['string', 'null'] },
        background_url:   { type: ['string', 'null'] },
        description:      { type: ['string', 'null'] },
        release_year:     { type: ['number', 'null'] },
        metacritic:       { type: ['number', 'null'] },
        genres:           { type: 'array',  items: { type: 'string' } },
        emu_platform:     { type: ['string', 'null'], description: 'Emulated system, e.g. "Nintendo 64"' },
        youtube_video_id: { type: ['string', 'null'] },
      }
    }
  },
  {
    name: 'add_game',
    description: 'Add a new game entry to the library directly (bypasses AI identification; use when you already know the metadata).',
    inputSchema: {
      type: 'object',
      required: ['name', 'executable_path'],
      properties: {
        name:            { type: 'string' },
        executable_path: { type: 'string', description: 'Path to the exe/ROM, or a steam://rungameid/APPID URI' },
        folder:          { type: 'string' },
        tags:            { type: 'array',  items: { type: 'string' } },
        favorite:        { type: 'boolean' },
        cover_url:       { type: 'string' },
        description:     { type: 'string' },
        genres:          { type: 'array',  items: { type: 'string' } },
        release_year:    { type: 'number' },
        metacritic:      { type: 'number' },
        emu_platform:    { type: 'string' },
        launch_args:     { type: 'string' },
        kind:            { type: 'string', description: '"native" (default), "rom", or "emulator"' },
      }
    }
  },
  {
    name: 'delete_game',
    description: 'Remove a game from the library by its id.',
    inputSchema: {
      type: 'object',
      required: ['id'],
      properties: {
        id: { type: 'string', description: 'Game UUID' }
      }
    }
  },
  {
    name: 'get_config',
    description: 'Read the Arc Launcher configuration: whether each API key is set (never the key value itself), and the active theme id.',
    inputSchema: { type: 'object', properties: {} }
  },
  {
    name: 'set_config',
    description: 'Update Arc Launcher configuration. Omit fields you do not want to change.',
    inputSchema: {
      type: 'object',
      properties: {
        openai_key:      { type: 'string', description: 'OpenAI API key (sk-…)' },
        rawg_key:        { type: 'string', description: 'RAWG API key' },
        thegamesdb_key:  { type: 'string', description: 'TheGamesDB API key' },
        youtube_key:     { type: 'string', description: 'YouTube Data API v3 key (AIza…)' },
        theme:           { type: 'string', description: 'Theme id (css filename without extension), or "" for the default look' },
      }
    }
  },
  {
    name: 'library_stats',
    description: 'Return counts and summaries: total games, favorites, top platforms, genres, folders, and tags.',
    inputSchema: { type: 'object', properties: {} }
  },
]

// ── Server setup ────────────────────────────────────────────────────────────

const server = new Server(
  { name: 'arc-launcher', version: '1.0.0' },
  { capabilities: { tools: {} } }
)

server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: TOOLS }))

server.setRequestHandler(CallToolRequestSchema, async (req) => {
  const { name, arguments: args = {} } = req.params
  const store = readStore()

  // ── list_games ─────────────────────────────────────────────────────────
  if (name === 'list_games') {
    let games = store.games ?? []
    const s = args.search?.toLowerCase()
    if (s)               games = games.filter(g => g.name?.toLowerCase().includes(s))
    if (args.platform)   games = games.filter(g => g.emu_platform?.toLowerCase() === args.platform.toLowerCase())
    if (args.genre)      games = games.filter(g => g.genres?.some(x => x.toLowerCase().includes(args.genre.toLowerCase())))
    if (args.folder)     games = games.filter(g => g.folder?.toLowerCase() === args.folder.toLowerCase())
    if (args.tag)        games = games.filter(g => g.tags?.some(t => t.toLowerCase() === args.tag.toLowerCase()))
    if (args.favorite === true) games = games.filter(g => g.favorite)
    return json(games)
  }

  // ── get_game ───────────────────────────────────────────────────────────
  if (name === 'get_game') {
    const game = (store.games ?? []).find(g =>
      (args.id   && g.id === args.id) ||
      (args.name && g.name?.toLowerCase().includes(args.name.toLowerCase()))
    )
    if (!game) return ok('Game not found.')
    return json(game)
  }

  // ── update_game ────────────────────────────────────────────────────────
  if (name === 'update_game') {
    const idx = (store.games ?? []).findIndex(g => g.id === args.id)
    if (idx === -1) return ok(`Game ${args.id} not found.`)
    const EDITABLE = ['name','executable_path','folder','tags','favorite','launch_args',
      'cover_url','background_url','description','release_year','metacritic',
      'genres','emu_platform','youtube_video_id']
    const patch = {}
    for (const k of EDITABLE) if (k in args) patch[k] = args[k]
    store.games[idx] = { ...store.games[idx], ...patch }
    writeStore(store)
    return json({ updated: store.games[idx] })
  }

  // ── add_game ───────────────────────────────────────────────────────────
  if (name === 'add_game') {
    const lower = args.executable_path?.toLowerCase()
    if ((store.games ?? []).some(g => g.executable_path?.toLowerCase() === lower))
      return ok('Already in library (duplicate path).')
    const game = {
      id:                  randomUUID(),
      name:                args.name,
      executable_path:     args.executable_path,
      kind:                args.kind ?? 'native',
      cover_url:           args.cover_url        ?? null,
      background_url:      null,
      screenshots:         [],
      description:         args.description      ?? null,
      genres:              args.genres           ?? [],
      release_year:        args.release_year     ?? null,
      metacritic:          args.metacritic       ?? null,
      youtube_video_id:    null,
      youtube_search_query: null,
      platform:            null,
      emu_platform:        args.emu_platform     ?? null,
      icon:                null,
      launch_args:         args.launch_args      ?? null,
      favorite:            args.favorite         ?? false,
      folder:              args.folder           ?? null,
      tags:                args.tags             ?? [],
      added_at:            Date.now(),
      last_played:         null,
    }
    store.games = [...(store.games ?? []), game]
    writeStore(store)
    return json({ added: game })
  }

  // ── delete_game ────────────────────────────────────────────────────────
  if (name === 'delete_game') {
    const before = (store.games ?? []).length
    store.games = (store.games ?? []).filter(g => g.id !== args.id)
    if (store.games.length === before) return ok(`Game ${args.id} not found.`)
    writeStore(store)
    return ok(`Deleted game ${args.id}.`)
  }

  // ── get_config ─────────────────────────────────────────────────────────
  if (name === 'get_config') {
    const k = store.api_keys ?? {}
    return json({
      openai_key_set:     !!k.openai,
      rawg_key_set:       !!k.rawg,
      thegamesdb_key_set: !!k.thegamesdb,
      youtube_key_set:    !!k.youtube,
      theme:              store.theme ?? null,
    })
  }

  // ── set_config ─────────────────────────────────────────────────────────
  if (name === 'set_config') {
    if (!store.api_keys) store.api_keys = { openai: '', rawg: '', thegamesdb: '', youtube: '' }
    if ('openai_key'     in args) store.api_keys.openai     = args.openai_key
    if ('rawg_key'       in args) store.api_keys.rawg       = args.rawg_key
    if ('thegamesdb_key' in args) store.api_keys.thegamesdb = args.thegamesdb_key
    if ('youtube_key'    in args) store.api_keys.youtube    = args.youtube_key
    if ('theme'          in args) store.theme               = args.theme || null
    writeStore(store)
    return ok('Config updated.')
  }

  // ── library_stats ──────────────────────────────────────────────────────
  if (name === 'library_stats') {
    const games = store.games ?? []
    const count = obj => Object.entries(obj).sort((a, b) => b[1] - a[1]).map(([name, count]) => ({ name, count }))
    const platforms = {}, genres = {}, folders = {}, tags = {}
    for (const g of games) {
      if (g.emu_platform) platforms[g.emu_platform] = (platforms[g.emu_platform] ?? 0) + 1
      for (const x of g.genres ?? [])  genres[x]  = (genres[x]  ?? 0) + 1
      if (g.folder)       folders[g.folder] = (folders[g.folder] ?? 0) + 1
      for (const t of g.tags ?? [])    tags[t]    = (tags[t]    ?? 0) + 1
    }
    return json({
      total:     games.length,
      favorites: games.filter(g => g.favorite).length,
      platforms: count(platforms),
      genres:    count(genres),
      folders:   count(folders),
      tags:      count(tags),
    })
  }

  return ok(`Unknown tool: ${name}`)
})

const transport = new StdioServerTransport()
await server.connect(transport)
