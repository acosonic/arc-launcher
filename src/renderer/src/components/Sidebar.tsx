import { Dispatch, SetStateAction } from 'react'

type View = 'library' | 'settings'

interface Props {
  view: View
  setView: Dispatch<SetStateAction<View>>
  search: string
  setSearch: Dispatch<SetStateAction<string>>
  genres: string[]
  genreFilter: string
  setGenreFilter: Dispatch<SetStateAction<string>>
  gameCount: number
  onBack?: () => void
}

export default function Sidebar({
  view, setView, search, setSearch, genres, genreFilter, setGenreFilter, gameCount, onBack
}: Props) {
  return (
    <aside className="w-56 flex flex-col bg-surface border-r border-border h-screen py-4 gap-1 shrink-0">
      <div className="px-4 pb-3 flex items-center gap-2 app-drag-region" style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}>
        <div className="w-7 h-7 rounded-lg bg-accent flex items-center justify-center">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5">
            <polygon points="5 3 19 12 5 21 5 3" />
          </svg>
        </div>
        <span className="font-semibold text-text text-sm tracking-wide">Arc</span>
      </div>

      {onBack && (
        <button
          onClick={onBack}
          className="mx-3 mb-1 flex items-center gap-2 text-text-dim hover:text-text text-sm px-2 py-1.5 rounded-md hover:bg-border transition-colors"
          style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M19 12H5M12 5l-7 7 7 7" />
          </svg>
          Back
        </button>
      )}

      <div className="px-3" style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search games…"
          className="w-full bg-bg border border-border rounded-md px-3 py-1.5 text-sm text-text placeholder-muted outline-none focus:border-accent transition-colors"
        />
      </div>

      <nav className="mt-2 px-2 flex flex-col gap-0.5" style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
        <button
          onClick={() => setView('library')}
          className={`flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition-colors w-full text-left ${view === 'library' ? 'bg-accent/20 text-accent' : 'text-text-dim hover:text-text hover:bg-border'}`}
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /><rect x="14" y="14" width="7" height="7" />
          </svg>
          Library
          <span className="ml-auto text-xs text-muted">{gameCount}</span>
        </button>
        <button
          onClick={() => setView('settings')}
          className={`flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition-colors w-full text-left ${view === 'settings' ? 'bg-accent/20 text-accent' : 'text-text-dim hover:text-text hover:bg-border'}`}
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
          Settings
        </button>
      </nav>

      {genres.length > 0 && (
        <div className="mt-4 px-3 flex-1 overflow-y-auto" style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
          <p className="text-xs text-muted uppercase tracking-widest mb-2 px-1">Genres</p>
          <button
            onClick={() => setGenreFilter('')}
            className={`w-full text-left px-2 py-1 rounded text-xs mb-0.5 transition-colors ${!genreFilter ? 'text-accent' : 'text-text-dim hover:text-text'}`}
          >
            All
          </button>
          {genres.map((g) => (
            <button
              key={g}
              onClick={() => setGenreFilter(g === genreFilter ? '' : g)}
              className={`w-full text-left px-2 py-1 rounded text-xs mb-0.5 transition-colors ${genreFilter === g ? 'text-accent' : 'text-text-dim hover:text-text'}`}
            >
              {g}
            </button>
          ))}
        </div>
      )}

      <div className="px-4 mt-auto pt-3 border-t border-border" style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
        <p className="text-xs text-muted">Drop .exe or .lnk to add</p>
      </div>
    </aside>
  )
}
