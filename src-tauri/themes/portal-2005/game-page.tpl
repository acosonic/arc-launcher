{*
  game-page.tpl: the page of one game.

  Data:    $game, $refetching (true while metadata is being downloaded)
  Actions: data-action="play", "favorite", "refresh", "remove" (asks before removing), "back",
           data-action="zoom" data-src="…image url…" (shows the image full size)
  Slots:   data-slot="cover"     cover image, with placeholder art
           data-slot="trailer"   embedded video or a YouTube link
           data-slot="organize"  folder and tags editor
           data-slot="advanced"  launch arguments
*}
<div class="p-main">
  <div class="p-crumbs"><a data-action="back" tabindex="0">Home</a> &raquo; <a data-action="back" tabindex="0">Library</a> &raquo; {$game.name}</div>
  <h1>{$game.name}</h1>

  <div class="p-columns">
    <div class="p-coverbox" data-slot="cover"></div>

    <div class="p-grow">
      <table class="p-table">
        <tr><th colspan="2">Game information</th></tr>
        <tr class="odd"><td class="p-label">System</td><td>{$game.emu_platform|default:"PC"}{if $game.is_emulator} (emulator){/if}</td></tr>
        <tr class="even"><td class="p-label">Genre</td><td>{$game.genres|join:", "|default:"-"}</td></tr>
        <tr class="odd"><td class="p-label">Released</td><td>{$game.release_year|default:"-"}</td></tr>
        <tr class="even"><td class="p-label">Metacritic</td><td>{$game.metacritic|default:"-"}</td></tr>
        <tr class="odd"><td class="p-label">Folder</td><td>{$game.folder|default:"-"}</td></tr>
        <tr class="even"><td class="p-label">Tags</td><td>{$game.tags|join:", "|default:"-"}</td></tr>
        <tr class="odd"><td class="p-label">Added</td><td>{$game.added_at|date_format:"%e %B %Y"}</td></tr>
        <tr class="even"><td class="p-label">Last played</td><td>{$game.last_played|date_format:"%e %B %Y, %H:%M"|default:"never"}</td></tr>
        <tr class="odd"><td class="p-label">Times played</td><td>{$game.play_count}</td></tr>
        <tr class="even"><td class="p-label">File</td><td><code>{$game.executable_path}</code></td></tr>
      </table>

      <p class="p-buttons">
        <button class="p-btn p-btn-main" data-action="play" data-nav-default>&#9654; Play</button>
        <button class="p-btn" data-action="favorite">{if $game.favorite}&#9733; Favorite{else}&#9734; Add to favorites{/if}</button>
        <button class="p-btn" data-action="refresh" {if $refetching}disabled{/if}>{if $refetching}Fetching&hellip;{else}Refresh metadata{/if}</button>
        <button class="p-btn" data-action="remove">Remove from library</button>
      </p>
    </div>
  </div>

  {if $game.description}
    <div class="p-block">
      <div class="p-block-title">About</div>
      <div class="p-block-body">{$game.description|truncate:900|nl2br}</div>
    </div>
  {/if}

  {if $game.screenshots}
    <div class="p-block">
      <div class="p-block-title">Screenshots ({$game.screenshots|count})</div>
      <div class="p-block-body p-shots">
        {foreach $game.screenshots as $shot}
          <img src="{$shot}" alt="Screenshot {$shot@iteration}" data-action="zoom" data-src="{$shot}" tabindex="0">
        {/foreach}
      </div>
    </div>
  {/if}

  {if !$game.is_emulator}
    <div class="p-block">
      <div class="p-block-title">Video</div>
      <div class="p-block-body" data-slot="trailer"></div>
    </div>
  {/if}

  <div class="p-block">
    <div class="p-block-title">Organize</div>
    <div class="p-block-body" data-slot="organize"></div>
  </div>

  <div class="p-block">
    <div class="p-block-body" data-slot="advanced"></div>
  </div>
</div>
