{*
  library.tpl: the library, here as a table instead of a grid of covers.

  Data:    $games (after search and filters), $count (how many of them),
           $total (games in the whole library)
  Actions: data-action="open" data-id="{$game.id}"       show the game's page
           data-action="play" data-id="{$game.id}"       start the game
           data-action="favorite" data-id="{$game.id}"   mark or unmark as favourite
  Slots:   data-slot="cover" data-id="{$game.id}"    cover image, with placeholder art
*}
<div class="p-main">
  <div class="p-crumbs">Home &raquo; Library</div>
  <h1>Game library</h1>

  {if $total == 0}
    <div class="p-note">Your library is empty. Drop a game or ROM on this window, or use <a data-action="view" data-view="scan">Scan for games</a> in the menu.</div>
  {else}
    <table class="p-table">
      <tr>
        <th class="p-thumb"></th>
        <th class="p-star"></th>
        <th>Title</th>
        <th>System</th>
        <th>Genre</th>
        <th>Year</th>
        <th>Score</th>
        <th>Last played</th>
        <th></th>
      </tr>
      {foreach $games as $game}
        {include file="game-row.tpl" game=$game odd=$game@iteration % 2}
      {foreachelse}
        <tr class="odd"><td colspan="9">No games match the search and filters.</td></tr>
      {/foreach}
    </table>
    <p class="p-foot">Showing {$count} of {$total} {if $total == 1}game{else}games{/if}.</p>
  {/if}
</div>
