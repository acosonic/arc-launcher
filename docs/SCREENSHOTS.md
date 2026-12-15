# Retaking the README screenshots

The app icon changed to the rocket (`docs/logo.svg`) in v1.3.1, and the sidebar
gained Favorites, folders and tags in v1.3.0. Some screenshots in `docs/` still
show the old interface.

## Status

| File | Shows | State |
|------|-------|-------|
| `screenshot-library.png` | Library, default theme | Current (retaken for v1.3.1) |
| `screenshot-scan.png` | Scan results for `~/ArcScanTest` | Current (retaken for v1.3.1) |
| `screenshot-game.png` | Game page (SuperTuxKart), default theme | Current (retaken for v1.5.0, 1920x1230) |
| `screenshot-theme-synthwave.png` | Library, Synthwave theme | **Outdated**: old logo, no Favorites entry |
| `screenshot-theme-paper.png` | Library, Paper (light) theme | **Outdated**: old logo, no Favorites entry |
| `screenshot-theme-portal.png` | Library, Portal 2005 theme | **Outdated**: no Favorites, folders, tags or star column |
| `screenshot-theme-portal-game.png` | Game page, Portal 2005 theme | **Outdated**: no favorite button, folder, tags or Organize block |

All are 1280x820, the default window size, captured from the app window only.

`android-library.png`, `android-game.png` and `android-scan.png` come from a
phone (`adb exec-out screencap -p`), with the status and navigation bars
cropped off and scaled to 720 px wide. They are also used by the website,
`docs/index.html`, which GitHub Pages serves from this folder.

**On a display scaled above 100 %, capture the whole window.** The v1.4.0
library and game-page shots were taken on a 4K display at 200 % and hold only
the top-left quarter of the window, so the game page looked pushed to the
right and cut off. `screenshot-library.png` still is that capture.

## How

1. Start the app: `npm run dev` (needs `~/.cargo/bin` on `PATH`). Wait for the
   window titled "Arc Launcher".
2. Capture the window: `import -window <id> docs/<file>.png`, with the id from
   `xdotool search --name 'Arc Launcher'`.
3. Move the pointer off the cards before capturing, or a hovered card shows
   its play button and star.

Views:

- **Library**: sidebar → Library.
- **Game page**: click the *title under* a cover. Clicking the middle of a
  cover hits the Play button and starts the game.
- **Scan**: sidebar → Scan, enter the folder, click "Scan folder".
- **Themes**: Settings → Theme, pick from the dropdown (the native popup list
  can be clicked), then go back to the Library.

The library used for the existing screenshots is the user's real one
(SuperTuxKart, Minetest, Gweled, Epiphany, DOSBox). For the Portal 2005 and
game-page shots, give one game a favorite, a folder and two or three tags so
the new parts are visible, **and remove them again afterwards**: it is the
user's library, not test data.

## Things that went wrong before

- `xdotool key`/`type`/`click` only reach the WebView when sent **without**
  `--window` (activate the window first, then send). With `--window` they are
  ignored.
- The first character `xdotool type` sends can come out wrong when two keyboard
  layouts are installed (`/` arrived as `&`). Start the text with a space; the
  scan path is trimmed.
- The first click right after an `import` capture is sometimes lost. Click the
  target twice when the action is idempotent (sidebar entries are).
- Switching themes by editing `store.json` needs the window to lose and regain
  focus, which is unreliable to script. Use the Theme dropdown or the Reload
  button in Settings instead.
- Do not leave a theme selected, test tags, or a started game behind.

## After retaking

Update the table above, commit the images, and check the README on GitHub:
the Screenshots and Themes sections reference these files by name, so no
README edit is needed unless a file is added or renamed.
