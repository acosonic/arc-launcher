<div align="center">

<img src="docs/logo.svg" alt="Arc Launcher icon" width="140">

# Arc Launcher

### A fast, minimal game launcher for your PC games, ROMs and emulators.

[![Release](https://img.shields.io/github/v/release/acosonic/arc-launcher?color=6c63ff&label=release)](https://github.com/acosonic/arc-launcher/releases)
[![Downloads](https://img.shields.io/github/downloads/acosonic/arc-launcher/total?color=6c63ff)](https://github.com/acosonic/arc-launcher/releases)
![Platform](https://img.shields.io/badge/platform-Linux%20%7C%20Windows%20%7C%20macOS-555)
![Tauri](https://img.shields.io/badge/Tauri-2-FFC131?logo=tauri&logoColor=white)
![Svelte](https://img.shields.io/badge/Svelte-4-FF3E00?logo=svelte&logoColor=white)
![Rust](https://img.shields.io/badge/Rust-%23000?logo=rust&logoColor=white)
![Built with AI](https://img.shields.io/badge/built%20with-AI%20%F0%9F%A4%96-8A2BE2)

~10 MB binary. No Electron, no Chromium, no web server — a native app using the system WebView.

**[Website](https://acosonic.github.io/arc-launcher/)** · **[Download](https://github.com/acosonic/arc-launcher/releases/latest)**

![Arc Launcher library](docs/screenshot-library.png)

</div>

---

## ✨ Features

- **🔎 Scan for games** — point it at a folder or scan the whole system; it finds executables, ROMs / disc images and emulators and lets you pick what to add. Nothing is imported until you confirm.
- **🕹️ Emulator & platform detection** — ROMs and disc images are tagged with their system (SNES, Nintendo 64, PlayStation, PS2, GameCube, Dreamcast, …) by extension, folder name or disc header, with a sidebar filter. Emulators (PCSX2, Dolphin, RetroArch, …) are recognised too.
- **🖼️ Rich metadata** — cover art, background, screenshots, description, genres and Metacritic from **RAWG**, with **TheGamesDB** as a fallback (great for retro titles).
- **🎨 Generic cover art** — games without an image get a clean, deterministic placeholder (colour from the title + gamepad watermark) instead of a blank box.
- **🖼️ Picture gallery** — open a game's screenshots large and step through them with the arrows on screen, the arrow keys, a swipe or a controller.
- **🧲 Drag & drop** — drop an `.exe`, `.lnk`, `.AppImage` or a ROM anywhere on the window to add it.
- **🐧 Linux apps** — installed games are picked up from `.desktop` entries (apt, Flatpak, Snap).
- **⚙️ Advanced launch options** — add custom launch arguments per game (e.g. `--fullscreen`), with a live command preview.
- **⭐ Favorites, folders and tags** — star the games you play, put a game in a folder, and give it your own tags (co-op, finished, kids…). Filter by any of them in the sidebar; tags combine.
- **📊 Most played** — counts how many times you started each game, with a ranked list. The counts stay on your device.
- **🔍 Search** — finds games by name, genre, tag, folder, system or year, several words at once (`rpg snes`). `Ctrl+F` or `/` jumps to the box.
- **🎮 Controller and keyboard navigation** — browse with the arrow keys or a gamepad: D-pad or stick to move, A to open, B to go back, X to favorite, Start to play, LB / RB to switch sections. The launcher ignores the controller while a game has the focus.
- **📱 Android** — the same library on a phone or tablet: finds the games installed on the device, starts them, and takes pictures and descriptions from their Google Play pages. See [docs/ANDROID.md](docs/ANDROID.md).
- **🕹️ ROMs start in your emulator** — Play on a ROM starts the emulator for that system from your library (add the emulator once; Scan finds it), with the ROM as its argument.
- **🎵 Chiptune and an old-school About screen** — a tune in the style of 1980s home computers, played by the app itself from three voices and noise (no samples, nothing downloaded; off until you turn it on), and an About screen with stars, colour bars and a scrolling text.
- **🖌️ Themes** — drop a `.css` file into the themes folder to recolour or restyle the app, or a folder with Smarty-style `.tpl` templates to rebuild whole views; five examples included.
- **▶️ YouTube trailers** — embedded player or a search link per game.
- **🔐 Local-first** — your library and API keys are stored locally and auto-saved; keys are only sent to their own services.

## 📸 Screenshots

| Game page | Scan |
|---|---|
| ![Game page](docs/screenshot-game.png) | ![Scan](docs/screenshot-scan.png) |

### Android

| Library | Game page | Installed games |
|:---:|:---:|:---:|
| <img src="docs/android-library.png" width="240" alt="Library on a phone"> | <img src="docs/android-game.png" width="240" alt="Game page on a phone"> | <img src="docs/android-scan.png" width="240" alt="Installed games on a phone"> |

## 🎨 Themes

A theme is a `.css` file, or a folder with CSS and templates, in the themes folder. Pick one in **Settings → Theme**; **Open folder** takes you to the files.

| Synthwave (example) | Paper (light) |
|:---:|:---:|
| ![Synthwave theme](docs/screenshot-theme-synthwave.png) | ![Paper theme](docs/screenshot-theme-paper.png) |

- Most themes just set a dozen colour variables (`--bg`, `--accent`, `--text`, …).
- A theme is ordinary CSS loaded after the app's own, so it can change anything else too: fonts, shadows, animation, layout. Stable `data-ui` hooks (`[data-ui="game-card"]`, `[data-ui="sidebar"]`, …) are there so you do not depend on internal class names.
- Edit a file and switch back to Arc: the change is applied, no restart.
- Examples are written to the folder on first start: Nord, Dracula, Paper (light), Synthwave (a commented tour of what CSS alone can do) and Portal 2005 (templates).

### Templates

A folder theme can also replace the markup of the sidebar, the library, the game card and the game page, with templates in Smarty syntax:

```smarty
{foreach $games as $game}
  <tr data-action="open" data-id="{$game.id}">
    <td>{$game.name|truncate:48}</td>
    <td>{$game.emu_platform|default:"PC"}</td>
    <td>{if $game.metacritic >= 75}<b>{$game.metacritic}</b>{else}{$game.metacritic}{/if}</td>
    <td><button data-action="play" data-id="{$game.id}">Play</button></td>
  </tr>
{/foreach}
```

| Portal 2005: library as a table | Portal 2005: game page |
|:---:|:---:|
| ![Portal 2005 library](docs/screenshot-theme-portal.png) | ![Portal 2005 game page](docs/screenshot-theme-portal-game.png) |

- `{$var}`, modifiers, `{if}`, `{foreach}`, `{include}`, `{assign}`; values are HTML-escaped by default.
- Templates carry no script. Elements act through `data-action` (`play`, `open`, `back`, …) and built-in widgets are placed with `data-slot` (`cover`, `search`, `trailer`, `advanced`).
- Template output is sanitised (no `<script>`, no `onclick=`, no `javascript:` links, no frames), so a theme cannot run code.
- A view without a template, or with a broken one, falls back to the built-in view; a broken template shows the file and line of the mistake.

The variables and hooks are listed in [`src-tauri/themes/README.md`](src-tauri/themes/README.md), which is also copied into the themes folder.

Themes folder: `~/.local/share/com.acosonic.arc-launcher/themes` on Linux, `%APPDATA%\com.acosonic.arc-launcher\themes` on Windows.

A theme cannot run code, but it can load images or fonts from the internet, and a template decides what its buttons do. Read a theme you got from someone else before using it.

## 📥 Install

Grab a package from the [**latest release**](https://github.com/acosonic/arc-launcher/releases/latest):

| System | File | Install |
|---|---|---|
| Windows 10 / 11 | `-setup.exe` or `.msi` | Run it. Not code-signed, so SmartScreen warns: **More info → Run anyway** |
| macOS (Apple Silicon and Intel) | `.dmg` | Open it and drag the app to Applications. Not notarised, so the first launch needs **right-click → Open** |
| Android 7+ (64-bit ARM) | `.apk` | Open it on the device and allow the install. **Finds and starts installed games; ROMs are listed but not started yet.** See [docs/ANDROID.md](docs/ANDROID.md) |
| Debian / Ubuntu | `.deb` | `sudo dpkg -i "Arc Launcher_*_amd64.deb"` |
| Fedora / RHEL | `.rpm` | `sudo rpm -i "Arc Launcher-*.x86_64.rpm"` |
| Arch | `.tar.gz` | via the included `PKGBUILD` |
| Any distro | `.AppImage` | `chmod +x *.AppImage && ./*.AppImage` |

Then launch **Arc Launcher** from your app menu or run `arc-launcher`.

> The Windows and macOS packages are built by GitHub Actions and have not been tested on those systems by a person; reports are welcome.
>
> The `.deb` / `.rpm` / pacman packages are ~6 MB because they use the system **WebKitGTK**. The AppImage is larger because it bundles its own WebView for portability.

## 🔑 Setup (metadata)

Open **Settings** (gear icon) and add at least one metadata key — they save automatically:

- **RAWG** — free at [rawg.io/apidocs](https://rawg.io/apidocs)
- **TheGamesDB** — free at [thegamesdb.net](https://thegamesdb.net) (used as a fallback; strong for retro / emulated platforms)
- **OpenAI** *(optional)* — identifies the game title from an executable's filename
- **YouTube Data API v3** *(optional)* — enables embedded trailers

## 🛠️ Build from source

Requires [Rust](https://rustup.rs), Node.js, and the Tauri Linux dependencies (`libwebkit2gtk-4.1-dev`, `librsvg2-dev`, `libayatana-appindicator3-dev`, `libxdo-dev`, `build-essential`).

```bash
npm install
npm run dev     # run in development
npm run build   # produce installers in src-tauri/target/release/bundle/
```

Run the Rust tests with `cd src-tauri && cargo test`.

## 🧱 Tech stack

| Layer | Choice |
|---|---|
| Framework | Tauri 2 |
| UI | Svelte 4 + TypeScript + Tailwind CSS |
| Backend | Rust (tokio, reqwest, serde) |
| Storage | JSON file in the app data dir |
| Metadata | RAWG API, TheGamesDB (fallback) |
| AI (optional) | OpenAI for name detection |

## 🤝 Contributing

Contributions are welcome!

1. **Fork** the repo and create a branch: `git checkout -b feature/my-change`
2. Make your change. Keep the backend covered by tests (`cargo test`) and run `npx svelte-check` for the frontend.
3. Commit with a clear message and open a **pull request** against `master`.

Good first contributions: more emulator signatures and ROM extensions in `src-tauri/src/platform.rs`, additional metadata sources, Windows/macOS packaging, or UI polish. Found a bug or have an idea? [Open an issue](https://github.com/acosonic/arc-launcher/issues).

## 🤖 Built with AI

**Arc Launcher was designed and written almost entirely by AI** — specifically Anthropic's Claude, driving [Claude Code](https://claude.com/claude-code). A human set the direction ("a fast, minimal, server-less game launcher that scans for games and emulators"), reviewed the results and steered; the AI wrote the Rust backend, the Svelte UI, the scanner and platform-detection logic, the tests, and this README, and produced the releases.

**Why build it this way?**

- **It's an honest experiment.** The project is a real, working demonstration of how far AI-assisted development goes on a non-trivial desktop app — not a toy snippet, but a full launcher with a Rust backend, native packaging and tests.
- **Transparency.** Plenty of software is now written with heavy AI help without saying so. This project says so plainly, so you know exactly what you're looking at.
- **Speed over ceremony.** The whole thing — scanning, emulator detection, two metadata providers, placeholder art, launch options and packages — came together in a single focused session.

**The icon** (a rocket lifting off through the letter A) was designed by **Codex Astra 6.3**; the source is [`docs/logo.svg`](docs/logo.svg).

If that makes you want to read every line before you run it: good, please do. The source is here for exactly that.

## 📄 License

No license has been chosen yet. If you'd like to use or redistribute Arc Launcher, please [open an issue](https://github.com/acosonic/arc-launcher/issues) and one will be added.
