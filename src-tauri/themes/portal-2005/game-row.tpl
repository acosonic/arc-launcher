{*
  game-row.tpl: one table row, included by library.tpl.
  The file name is this theme's own choice; {include} finds any .tpl in the folder.

  Data: $game (see README.md for its fields), $odd (passed in by library.tpl)
*}
<tr class="{if $odd}odd{else}even{/if}" data-action="open" data-id="{$game.id}" tabindex="0">
  <td class="p-thumb"><div data-slot="cover" data-id="{$game.id}"></div></td>
  <td class="p-star"><a data-action="favorite" data-id="{$game.id}" tabindex="0" class="{if $game.favorite}on{/if}" title="Favorite">&#9733;</a></td>
  <td>
    <b>{$game.name|truncate:48}</b>
    {if $game.is_emulator}<span class="p-tag">emulator</span>{elseif $game.is_rom}<span class="p-tag">rom</span>{/if}
    {if $game.folder}<span class="p-tag">{$game.folder}</span>{/if}
    {foreach $game.tags as $t}<span class="p-tag p-usertag">{$t}</span>{/foreach}
  </td>
  <td>{$game.emu_platform|default:"PC"}</td>
  <td>{$game.genres|slice:0:2|join:", "|default:"-"}</td>
  <td>{$game.release_year|default:"-"}</td>
  <td>
    {if $game.metacritic}
      <span class="p-score {if $game.metacritic >= 75}good{elseif $game.metacritic >= 50}mixed{else}bad{/if}">{$game.metacritic}</span>
    {else}-{/if}
  </td>
  <td>{$game.last_played|date_format:"%d.%m.%Y"|default:"never"}</td>
  <td class="p-right"><button class="p-btn" data-action="play" data-id="{$game.id}">Play</button></td>
</tr>
