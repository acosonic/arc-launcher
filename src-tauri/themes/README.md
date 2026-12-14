# Arc Launcher themes

Every `.css` file in this folder is a theme. Pick one in **Settings → Theme**.

- Add a theme: drop a `.css` file here.
- Edit a theme: change the file and save. Arc reloads themes when its window
  gets focus again, so switching back to it is enough. There is also a
  **Reload** button in Settings.
- Remove a theme: delete the file.

The files that were here on first start (`nord.css`, `dracula.css`,
`paper-light.css`, `synthwave.css`) are examples. Edit or delete them freely;
Arc does not put them back.

## Anatomy of a theme

```css
/*
 * @name My theme
 * @description One line shown under the theme picker (optional)
 */
:root {
  --bg: #101418;
  --accent: #ffb000;
}
```

`@name` is what the picker shows. Without it the file name is used.

A theme is ordinary CSS loaded after the app's own stylesheet, so it can do
anything CSS can: colours, fonts, spacing, shadows, animation, layout.
`synthwave.css` is a worked example.

## Colour variables

Set these on `:root`. Any you leave out keep the built-in value.

| Variable         | Used for                                    | Default   |
|------------------|---------------------------------------------|-----------|
| `--bg`           | Window background, input fields             | `#0d0d0f` |
| `--surface`      | Sidebar, cards, panels                      | `#16161a` |
| `--border`       | Borders, hover background of quiet buttons  | `#222228` |
| `--accent`       | Primary buttons, active item, highlights    | `#6c63ff` |
| `--accent-hover` | Hover state of accent elements              | `#7c74ff` |
| `--text`         | Normal text                                 | `#e8e8f0` |
| `--text-bright`  | Text of a hovered item                      | `#ffffff` |
| `--dim`          | Secondary text                              | `#888899` |
| `--muted`        | Hints, placeholders, counters               | `#555566` |
| `--on-accent`    | Text and icons on top of `--accent`         | `#ffffff` |
| `--scrollbar`    | Scrollbar thumb                             | `#2a2a35` |
| `--font`         | Font stack of the whole app                 | system UI |

Any CSS colour works (`#hex`, `rgb()`, `hsl()`, names).

## Hooks for custom CSS

Parts of the interface carry a `data-ui` attribute so a theme does not have to
depend on internal class names:

| Selector                  | Element                                          |
|---------------------------|--------------------------------------------------|
| `[data-ui="app"]`         | The whole window                                 |
| `[data-ui="sidebar"]`     | Left sidebar                                     |
| `[data-ui="logo"]`        | Logo square in the sidebar                       |
| `[data-ui="nav-item"]`    | Library / Scan / Settings; `[data-active="true"]` on the current one |
| `[data-ui="game-grid"]`   | Library view                                     |
| `[data-ui="game-card"]`   | One game in the library                          |
| `[data-ui="card-play"]`   | Round play button over a hovered card            |
| `[data-ui="game-page"]`   | Game details view                                |
| `[data-ui="play"]`        | Play button on the details view                  |
| `[data-ui="scan"]`        | Scan view                                        |
| `[data-ui="settings"]`    | Settings view                                    |
| `[data-ui="toast"]`       | Status message at the bottom                     |

Everything else is still reachable with normal selectors (`h1`, `input`,
`button`, …). The app is built with Tailwind, so elements also have utility
classes such as `.rounded-xl`; those work as selectors but may change between
versions, while the `data-ui` hooks are kept stable.

If a rule seems to have no effect, the app's own utility class is probably as
specific as yours: add `!important`.

## Images and fonts

Embed them as `data:` URIs, or point at a web address. Paths to local files
are not loaded.

## A word of caution

A theme cannot run code, but it can load images and fonts from the internet,
which tells that server when you open the app. Read a theme you got from
someone else before using it.

A broken theme cannot damage anything. If one makes the app unusable, delete
the file (or set `"theme": null` in `store.json` next to this folder) and
start the app again.
