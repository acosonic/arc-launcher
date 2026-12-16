# Arc Launcher themes

Pick a theme in **Settings → Theme**. There are two kinds:

- **A `.css` file** changes how the app looks: colours, fonts, anything CSS can do.
- **A folder** with `theme.css` and `.tpl` templates also changes the markup:
  what a view shows and how it is built. See [Templates](#templates) below.

Working with themes:

- Add a theme: drop a `.css` file or a theme folder here.
- Edit a theme: change a file and save. Arc reloads themes when its window
  gets focus again, so switching back to it is enough. There is also a
  **Reload** button in Settings.
- Remove a theme: delete the file or folder.

What was here on first start (`nord.css`, `dracula.css`, `paper-light.css`,
`synthwave.css`, `portal-2005/`) are examples. Edit or delete them freely; Arc
does not put them back or overwrite your changes.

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
| `[data-ui="logo"]`        | Logo image in the sidebar                        |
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

## Templates

A folder theme can replace the markup of four views with templates written in
Smarty syntax. `portal-2005/` is a complete example: it shows the library as a
table instead of a grid of covers.

```
themes/my-theme/
  theme.css        styles (optional); @name and @description go here
  sidebar.tpl      the left column
  library.tpl      the library
  game-card.tpl    one game in the built-in library grid
  game-page.tpl    the page of one game
  anything.tpl     your own pieces, used with {include}
```

Every template is optional. A view without one keeps its built-in markup, and
so do Scan and Settings, which cannot be replaced. `game-card.tpl` is used by
the built-in grid; a `library.tpl` draws its own games and may include it or
any other file.

### Syntax

```smarty
{* a comment *}
{$game.name}                          print a value (HTML-escaped)
{$game.genres[0]}  {$game.genres.0}   list items
{$game.name|truncate:30|upper}        modifiers, chained
{$game.description nofilter}          print without escaping

{if $game.metacritic >= 75}…{elseif $game.metacritic}…{else}…{/if}
{if $a and not $b}   {if $x eq 1 or $y ne "z"}

{foreach $games as $game}
  {$game@iteration} of {$game@total}: {$game.name}{if !$game@last}, {/if}
{foreachelse}
  no games
{/foreach}
{foreach $map as $key => $value}…{/foreach}
{foreach from=$games item=game}…{/foreach}      the Smarty 2 form works too

{include file="row.tpl" game=$game odd=$game@iteration % 2}
{assign var="title" value=$game.name|upper}
{literal}{ this is not a tag }{/literal}
```

Operators: `== != > < >= <=` (or `eq ne gt lt gte lte`), `and or not`
(or `&& || !`), `+ - * / %`, parentheses. Loop properties: `@index`,
`@iteration`, `@first`, `@last`, `@total`. As in Smarty, a `{` followed by a
space is plain text, so CSS in a template needs no escaping.

Modifiers: `upper`, `lower`, `capitalize`, `trim`, `truncate:length:"…"`,
`default:"text"`, `count`, `contains:$value`, `join:", "`, `first`, `last`, `slice:start:count`,
`cat:"text"`, `replace:"from":"to"`, `round:digits`, `strip_tags`, `nl2br`,
`escape` (`escape:"url"` for links) and `date_format:"%d.%m.%Y %H:%M"`
(`%Y %y %m %d %e %H %M %S %B %b %A %a`).

There is no `{php}` and no way to run code from a template.

### Data

| Template        | Variables |
|-----------------|-----------|
| `sidebar.tpl`   | `$view` (`library`, `plays`, `scan`, `settings`), `$game_count`, `$has_back`, `$genres`, `$platforms`, `$folders`, `$tags` (lists of names), `$genre`, `$platform`, `$folder` (the active filter, or empty), `$active_tags` (list of selected tags), `$favorites_only`, `$favorite_count` |
| `library.tpl`   | `$games` (after search and filters), `$count` (how many of those), `$total` (games in the library) |
| `game-card.tpl` | `$game` |
| `game-page.tpl` | `$game`, `$refetching` (true while metadata is downloading) |

A `$game` has: `id`, `name`, `executable_path`, `cover_url`, `background_url`,
`screenshots` (list of URLs), `description`, `genres` (list), `release_year`,
`metacritic`, `platform`, `kind` (`native`, `rom`, `emulator`), `is_rom`,
`is_emulator`, `emu_platform`, `launch_args`, `favorite`, `folder`, `tags`
(list), `added_at`, `last_played`
(timestamps for `date_format`), `play_count`, `youtube_video_id`, `youtube_url`, `initials`
and `gradient` (the letters and CSS background of the placeholder art).
Values that are not known are empty.

### Actions

Templates do not contain script. To make an element do something, give it a
`data-action`; add `tabindex="0"` if it is not a button, so the keyboard
reaches it.

| Attribute | Does | Where |
|-----------|------|-------|
| `data-action="open" data-id="{$game.id}"`  | Shows the game's page | library, game card |
| `data-action="play" data-id="{$game.id}"`  | Starts the game | library, game card, game page (no id needed there) |
| `data-action="favorite" data-id="{$game.id}"` | Marks or unmarks the game as a favourite | library, game card, game page (no id needed there) |
| `data-action="view" data-view="scan"`      | Switches to `library`, `scan` or `settings` | sidebar |
| `data-action="favorites"`                  | Shows only favourites, or all games again | sidebar |
| `data-action="genre" data-value="{$g}"`    | Filters by genre; an empty value clears it | sidebar |
| `data-action="platform" data-value="{$p}"` | Filters by emulated system | sidebar |
| `data-action="folder" data-value="{$f}"`   | Filters by folder; an empty value clears it | sidebar |
| `data-action="tag" data-value="{$t}"`      | Switches one tag on or off; an empty value clears all | sidebar |
| `data-action="back"`                       | Back to the library | sidebar, game page |
| `data-action="refresh"`                    | Downloads the metadata again | game page |
| `data-action="remove"`                     | Removes the game, after asking | game page |
| `data-action="zoom" data-src="{$url}"`     | Shows an image full size | game page |

A link to a web address (`<a href="https://…">`) opens in the browser.

### Keyboard and controller

The app is navigated with the arrow keys or a game controller as well as the
mouse, and templates take part in that without extra work, as long as:

- anything clickable that is not a `<button>`, link or form field has
  `tabindex="0"`, or focus cannot land on it;
- an element about one game carries `data-id="{$game.id}"` (as the `open`
  and `play` actions need anyway), so that X (favourite) and Start (play) on
  a controller know which game is meant;
- the element that should get focus when the view opens has
  `data-nav-default`, for example the Play button on the game page.

Focus moves by position on screen: up and down stay inside the sidebar or
the main area, left and right cross between them. Style the focused element
with `html[data-input="keys"] :focus { … }`; the attribute is there only
while keys or a controller are in use.

### Slots

Some parts are built-in widgets. Place one with an empty element carrying
`data-slot`; it fills that element, so size the element in your CSS.

| Attribute | Widget | Where |
|-----------|--------|-------|
| `data-slot="search"`   | The search box | sidebar |
| `data-slot="cover"`    | Cover image, or placeholder art when there is none or it fails to load. Needs `data-id="{$game.id}"` in the library | library, game card, game page |
| `data-slot="trailer"`  | Embedded video, or a YouTube link | game page |
| `data-slot="organize"` | Folder and tags editor | game page |
| `data-slot="advanced"` | Launch arguments | game page |

You can also use `<img src="{$game.cover_url}">` directly; an image that fails
to load is hidden.

### When a template has a mistake

Arc shows the built-in view instead and a message with the file and line, for
example `library.tpl, line 12: unknown modifier "explode"`. Fix the file and
switch back to the window.

### What is filtered out

The HTML a template produces is cleaned before it is shown: `<script>`,
`<iframe>`, `<object>`, `<form>` and similar are removed, and so are inline
event handlers (`onclick=…`) and `javascript:` links. This is what makes it
safe to try a theme someone else made.

## Images and fonts

Embed them as `data:` URIs, or point at a web address. Paths to local files
are not loaded.

## A word of caution

A theme cannot run code, neither from CSS nor from a template. It can load
images and fonts from the internet, which tells that server when you open the
app, and a template decides what its buttons do (within the actions listed
above). Read a theme you got from someone else before using it.

A broken theme cannot damage anything. If one makes the app unusable, delete
the file or folder (or set `"theme": null` in `store.json` next to this folder) and
start the app again.
