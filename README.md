# Arc Launcher

![Arc Launcher library](docs/screenshot-library.png)

A fast, minimal game launcher built with Tauri 2 + Svelte 4 + Rust.  
~10 MB binary. No Electron, no Chromium — native WebView only.

## Features

- **Drag & drop** `.exe` or `.lnk` files anywhere on the window to add a game
- **Scan** a folder or the whole system for executables, ROMs and emulators, then pick what to add
- **Emulated platform** — ROMs / disc images and emulators are tagged with their system (SNES, PS2, GameCube…), with a sidebar filter
- **AI identification** — GPT-4o reads the filename and finds the correct game title
- **RAWG metadata** — cover art, background, screenshots, description, genres, Metacritic score
- **YouTube trailers** — embedded player or search link per game
- **Game page** — full-screen art background, screenshot strip with lightbox, play/refresh/remove
- **Genre filter** + search in sidebar
- **Keys stored locally** — never committed, only sent to their respective APIs

## Setup

```
npm install
```

Add your API keys in Settings (gear icon):
- **RAWG** (required) — free at [rawg.io/apidocs](https://rawg.io/apidocs)
- **OpenAI** (required for AI name detection) — [platform.openai.com](https://platform.openai.com)
- **YouTube Data API v3** (optional, for embedded trailers) — Google Cloud Console

## Run (dev)

```
npm run dev
```

## Build (release)

```
npm run build
```

Outputs installer to `src-tauri/target/release/bundle/`.

## Stack

| Layer | Choice |
|---|---|
| Framework | Tauri 2 |
| UI | Svelte 4 + TypeScript |
| Styling | Tailwind CSS |
| Backend | Rust (tokio, reqwest, serde) |
| Storage | JSON file in AppData |
| AI | OpenAI GPT-4o |
| Metadata | RAWG API, TheGamesDB (fallback) |
| Video | YouTube Data API v3 |
