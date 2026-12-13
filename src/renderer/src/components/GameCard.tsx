import { useState } from 'react'
import type { Game } from '../../../shared/types'

interface Props {
  game: Game
  onSelect: (game: Game) => void
}

export default function GameCard({ game, onSelect }: Props) {
  const [hovered, setHovered] = useState(false)
  const [imgError, setImgError] = useState(false)

  const handlePlay = async (e: React.MouseEvent) => {
    e.stopPropagation()
    await window.api.launchGame(game)
  }

  return (
    <div
      className="cursor-pointer group relative rounded-xl overflow-hidden border border-border hover:border-accent/40 transition-all duration-200 hover:scale-[1.02] hover:shadow-xl"
      onClick={() => onSelect(game)}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <div className="aspect-[2/3] bg-surface relative">
        {game.coverUrl && !imgError ? (
          <img
            src={game.coverUrl}
            alt={game.name}
            className="w-full h-full object-cover"
            onError={() => setImgError(true)}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-surface to-bg">
            <span className="text-3xl font-bold text-border select-none">
              {game.name.charAt(0).toUpperCase()}
            </span>
          </div>
        )}

        {hovered && (
          <div className="absolute inset-0 bg-bg/70 flex items-center justify-center">
            <button
              onClick={handlePlay}
              className="w-12 h-12 rounded-full bg-accent hover:bg-accent-hover flex items-center justify-center transition-colors shadow-lg"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="white">
                <polygon points="5 3 19 12 5 21 5 3" />
              </svg>
            </button>
          </div>
        )}

        {game.metacritic && (
          <div className={`absolute top-2 right-2 text-xs font-bold px-1.5 py-0.5 rounded ${
            game.metacritic >= 75 ? 'bg-green-600' : game.metacritic >= 50 ? 'bg-yellow-600' : 'bg-red-700'
          } text-white`}>
            {game.metacritic}
          </div>
        )}
      </div>

      <div className="p-2.5 bg-surface">
        <p className="text-xs font-medium text-text truncate">{game.name}</p>
        {game.releaseYear && (
          <p className="text-xs text-muted mt-0.5">{game.releaseYear}</p>
        )}
      </div>
    </div>
  )
}
