import type { Game } from '../../../shared/types'
import GameCard from './GameCard'

interface Props {
  games: Game[]
  onSelect: (game: Game) => void
}

export default function GameGrid({ games, onSelect }: Props) {
  if (!games.length) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-center gap-4 px-8">
        <div className="w-16 h-16 rounded-2xl border-2 border-dashed border-border flex items-center justify-center">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#555566" strokeWidth="1.5">
            <path d="M12 5v14M5 12h14" />
          </svg>
        </div>
        <div>
          <p className="text-text font-medium mb-1">No games yet</p>
          <p className="text-text-dim text-sm">Drop .exe, .lnk, or .app files anywhere to add games</p>
        </div>
      </div>
    )
  }

  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))' }}>
        {games.map((game) => (
          <GameCard key={game.id} game={game} onSelect={onSelect} />
        ))}
      </div>
    </div>
  )
}
