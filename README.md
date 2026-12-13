# Arc Launcher

A minimalist, cross-platform game launcher. Drag & drop any executable or shortcut to add a game — Arc uses AI to identify it and automatically fetches cover art, screenshots, description, and a YouTube trailer.

---

## Features

- **Drag & Drop** — drop `.exe`, `.lnk`, or `.app` files to instantly add games
- **AI identification** — GPT-4o reads the filename and finds the correct game title
- **Auto metadata** — pulls cover art, screenshots, genres, Metacritic score and description from RAWG
- **YouTube trailer** — embeds the official trailer directly on the game page (or links to YouTube search)
- **Minimalist dark UI** — clean, keyboard-friendly interface
- **Cross-platform** — Windows, macOS, Linux

---

## Setup

### 1. Clone & install

```bash
git clone https://github.com/acosonic/arc-launcher.git
cd arc-launcher
npm install
```

### 2. Get API keys

| Service | URL | Cost |
|---|---|---|
| OpenAI | [platform.openai.com](https://platform.openai.com) | Pay-per-use (~$0.001/game) |
| RAWG | [rawg.io/apidocs](https://rawg.io/apidocs) | Free |
| YouTube Data v3 | [Google Cloud Console](https://console.cloud.google.com) | Free tier (optional) |

### 3. Run

```bash
npm run dev       # development
npm run build     # production build → out/
```

Enter your API keys in the **Settings** page when the app first opens.

---

## Usage

1. Open Arc Launcher
2. Drag any `.exe` or `.lnk` file onto the window
3. Arc identifies the game, fetches metadata, and adds it to your library
4. Click a game to open its page (screenshots, trailer, description)
5. Click **Play** to launch it

---

## Tech Stack

- **Electron 28** + **electron-vite**
- **React 18** + **TypeScript**
- **Tailwind CSS**
- **electron-store** (local JSON persistence)
- **OpenAI GPT-4o** · **RAWG API** · **YouTube Data API v3**

---

## License

MIT
