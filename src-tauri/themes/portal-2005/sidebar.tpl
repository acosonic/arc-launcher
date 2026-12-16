{*
  sidebar.tpl: the left column.

  Data:    $view ("library", "scan" or "settings"), $game_count, $has_back,
           $genres, $platforms, $folders, $tags (lists of names),
           $genre, $platform, $folder (active filter or ""), $active_tags (list),
           $favorites_only, $favorite_count
  Actions: data-action="view" data-view="library|plays|scan|settings"
           data-action="favorites"                     show only favourites, or all again
           data-action="genre" / "platform" / "folder" with data-value="…" ("" clears the filter)
           data-action="tag" data-value="…"            switches one tag on or off ("" clears all)
           data-action="back"
  Slots:   data-slot="search" (the search box)
*}
<aside class="p-side">
  <div class="p-logo">Arc<span>Launcher</span></div>

  {if $has_back}
    <div class="p-block">
      <div class="p-block-body"><a data-action="back" tabindex="0">&laquo; Back to library</a></div>
    </div>
  {/if}

  <div class="p-block">
    <div class="p-block-title">Search</div>
    <div class="p-block-body" data-slot="search"></div>
  </div>

  <div class="p-block">
    <div class="p-block-title">Main menu</div>
    <ul class="p-menu">
      <li><a data-action="view" data-view="library" tabindex="0" class="{if $view == 'library' and !$favorites_only}on{/if}">Library</a> <small>({$game_count})</small></li>
      <li><a data-action="favorites" tabindex="0" class="{if $view == 'library' and $favorites_only}on{/if}">Favorites</a> <small>({$favorite_count})</small></li>
      <li><a data-action="view" data-view="plays" tabindex="0" class="{if $view == 'plays'}on{/if}">Most played</a></li>
      <li><a data-action="view" data-view="scan" tabindex="0" class="{if $view == 'scan'}on{/if}">Scan for games</a></li>
      <li><a data-action="view" data-view="settings" tabindex="0" class="{if $view == 'settings'}on{/if}">Settings</a></li>
    </ul>
  </div>

  {if $folders}
    <div class="p-block">
      <div class="p-block-title">Folders</div>
      <ul class="p-menu">
        <li><a data-action="folder" data-value="" tabindex="0" class="{if !$folder}on{/if}">All folders</a></li>
        {foreach $folders as $f}
          <li><a data-action="folder" data-value="{$f}" tabindex="0" class="{if $folder == $f}on{/if}">{$f}</a></li>
        {/foreach}
      </ul>
    </div>
  {/if}

  {if $tags}
    <div class="p-block">
      <div class="p-block-title">Tags</div>
      <div class="p-block-body p-tags">
        {foreach $tags as $t}
          <a data-action="tag" data-value="{$t}" tabindex="0" class="{if $active_tags|contains:$t}on{/if}">{$t}</a>
        {/foreach}
        {if $active_tags}<a data-action="tag" data-value="" tabindex="0" class="p-clear">[clear]</a>{/if}
      </div>
    </div>
  {/if}

  {if $platforms}
    <div class="p-block">
      <div class="p-block-title">Emulated systems</div>
      <ul class="p-menu">
        <li><a data-action="platform" data-value="" tabindex="0" class="{if !$platform}on{/if}">All systems</a></li>
        {foreach $platforms as $p}
          <li><a data-action="platform" data-value="{$p}" tabindex="0" class="{if $platform == $p}on{/if}">{$p}</a></li>
        {/foreach}
      </ul>
    </div>
  {/if}

  {if $genres}
    <div class="p-block">
      <div class="p-block-title">Genres</div>
      <ul class="p-menu">
        <li><a data-action="genre" data-value="" tabindex="0" class="{if !$genre}on{/if}">All genres</a></li>
        {foreach $genres as $g}
          <li><a data-action="genre" data-value="{$g}" tabindex="0" class="{if $genre == $g}on{/if}">{$g}</a></li>
        {/foreach}
      </ul>
    </div>
  {/if}

  <div class="p-side-foot">Drop a game or ROM on the window to add it.</div>
</aside>
