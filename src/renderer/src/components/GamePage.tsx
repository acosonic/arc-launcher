import { useState } from 'react'
import type { Game } from '../../../shared/types'

interface Props {
  game: Game
  onBack: () => void
  onUpdate: (game: Game) => void
  onDelete: (id: string) => void
}

export default function GamePage({ game, onBack, onUpdate, onDelete }: Props) {
  const [lightbox, setLightbox] = useState<string | null>(null)
  const [refetching, setRefetching] = useState(false)

  const handlePlay = () => window.api.launchGame(game)

  const handleRefetch = async () => {
    setRefetching(true)
    const result = await window.api.refetchMetadata(game)
    if (result.success && result.game) onUpdate(result.game)
    setRefetching(false)
  }

  const ytSrc = game.youtubeVideoId
    ? `https://www.youtube.com/embed/${game.youtubeVideoId}?rel=0&modestbranding=1`
    : null
  const ytSearchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(game.youtubeSearchQuery || game.name + ' trailer')}`

  return (
    <div className="h-full overflow-y-auto relative">
      {game.backgroundUrl && (
        <div
          className="absolute inset-0 bg-cover bg-center opacity-10 pointer-events-none"
          style={{ backgroundImage: `url(${game.backgroundUrl})` }}
        />
      )}
      <div className="relative z-10 p-8 max-w-5xl mx-auto">
        <div className="flex gap-8 mb-8">
          <div className="shrink-0">
            {game.coverUrl ? (
              <img
                src={game.coverUrl}
                alt={game.name}
                className="w-44 rounded-xl shadow-2xl border border-border"
              />
            ) : (
              <div className="w-44 h-64 rounded-xl bg-surface border border-border flex items-center justify-center">
                <span className="text-5xl font-bold text-border">{game.name.charAt(0)}</span>
              </div>
            )}
          </div>

          <div className="flex-1 flex flex-col justify-end gap-3">
            <h1 className="text-3xl font-bold text-text">{game.name}</h1>
            <div className="flex flex-wrap gap-2">
              {game.genres.map((g) => (
                <span key={g} className="text-xs px-2.5 py-1 rounded-full bg-border text-text-dim">
                  {g}
                </span>
              ))}
              {game.releaseYear && (
                <span className="text-xs px-2.5 py-1 rounded-full bg-border text-text-dim">
                  {game.releaseYear}
                </span>
              )}
              {game.metacritic && (
                <span className={`text-xs px-2.5 py-1 rounded-full font-bold ${
                  game.metacritic >= 75 ? 'bg-green-900/50 text-green-400' :
                  game.metacritic >= 50 ? 'bg-yellow-900/50 text-yellow-400' :
                  'bg-red-900/50 text-red-400'
                }`}>
                  Metacritic {game.metacritic}
                </span>
              )}
            </div>

            <div className="flex gap-2 mt-1">
              <button
                onClick={handlePlay}
                className="flex items-center gap-2 bg-accent hover:bg-accent-hover px-5 py-2.5 rounded-lg text-sm font-medium text-white transition-colors"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="white">
                  <polygon points="5 3 19 12 5 21 5 3" />
                </svg>
                Play
              </button>
              <button
                onClick={handleRefetch}
                disabled={refetching}
                className="flex items-center gap-2 bg-surface hover:bg-border border border-border px-4 py-2.5 rounded-lg text-sm text-text-dim hover:text-text transition-colors disabled:opacity-50"
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={refetching ? 'animate-spin' : ''}>
                  <path d="M23 4v6h-6M1 20v-6h6" /><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
                </svg>
                {refetching ? 'Fetching…' : 'Refresh'}
              </button>
              <button
                onClick={() => onDelete(game.id)}
                className="flex items-center gap-2 bg-surface hover:bg-red-900/30 border border-border hover:border-red-800 px-4 py-2.5 rounded-lg text-sm text-text-dim hover:text-red-400 transition-colors ml-auto"
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14H6L5 6M10 11v6M14 11v6M9 6V4h6v2" />
                </svg>
                Remove
              </button>
            </div>
          </div>
        </div>

        {game.description && (
          <div className="mb-8">
            <h2 className="text-sm font-semibold text-text-dim uppercase tracking-widest mb-3">About</h2>
            <p className="text-sm text-text-dim leading-relaxed line-clamp-4">{game.description}</p>
          </div>
        )}

        {game.screenshots.length > 0 && (
          <div className="mb-8">
            <h2 className="text-sm font-semibold text-text-dim uppercase tracking-widest mb-3">Screenshots</h2>
            <div className="flex gap-3 overflow-x-auto pb-2">
              {game.screenshots.map((url, i) => (
                <img
                  key={i}
                  src={url}
                  alt={`Screenshot ${i + 1}`}
                  className="h-36 rounded-lg object-cover cursor-zoom-in shrink-0 border border-border hover:border-accent/40 transition-colors"
                  onClick={() => setLightbox(url)}
                />
              ))}
            </div>
          </div>
        )}

        <div>
          <h2 className="text-sm font-semibold text-text-dim uppercase tracking-widest mb-3">Video</h2>
          {ytSrc ? (
            <div className="rounded-xl overflow-hidden border border-border aspect-video max-w-2xl">
              <iframe
                src={ytSrc}
                className="w-full h-full"
                allow="autoplay; encrypted-media"
                allowFullScreen
              />
            </div>
          ) : (
            <a
              href={ytSearchUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 text-sm text-accent hover:text-accent-hover transition-colors"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-2.73 7.86 7.86 0 0 0-7.37 0 4.83 4.83 0 0 1-3.77 2.73A11.55 11.55 0 0 0 2 12c0 4.14 2.26 7.73 5.59 9.72a4.83 4.83 0 0 1 3.77-2.73 7.86 7.86 0 0 0 7.37 0 4.83 4.83 0 0 1 3.77 2.73A11.55 11.55 0 0 0 22 12a11.55 11.55 0 0 0-2.41-5.31z" />
              </svg>
              Watch on YouTube
            </a>
          )}
        </div>
      </div>

      {lightbox && (
        <div
          className="fixed inset-0 z-50 bg-bg/90 flex items-center justify-center cursor-zoom-out"
          onClick={() => setLightbox(null)}
        >
          <img src={lightbox} alt="Screenshot" className="max-w-[90vw] max-h-[90vh] rounded-xl border border-border" />
        </div>
      )}
    </div>
  )
}
