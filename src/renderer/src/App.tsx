import { useState, useEffect, useCallback, DragEvent } from 'react'
import type { Game } from '../../shared/types'
import GameGrid from './components/GameGrid'
import GamePage from './components/GamePage'
import Sidebar from './components/Sidebar'
import Settings from './components/Settings'
import DropOverlay from './components/DropOverlay'

type View = 'library' | 'settings'

export default function App() {
  const [games, setGames] = useState<Game[]>([])
  const [view, setView] = useState<View>('library')
  const [selectedGame, setSelectedGame] = useState<Game | null>(null)
  const [search, setSearch] = useState('')
  const [genreFilter, setGenreFilter] = useState('')
  const [isDragging, setIsDragging] = useState(false)
  const [adding, setAdding] = useState(false)
  const [addStatus, setAddStatus] = useState<string | null>(null)

  const loadGames = useCallback(async () => {
    const g = await window.api.getGames()
    setGames(g)
  }, [])

  useEffect(() => { loadGames() }, [loadGames])

  const handleDrop = useCallback(async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsDragging(false)
    const files = Array.from(e.dataTransfer.files)
    if (!files.length) return
    for (const file of files) {
      setAdding(true)
      setAddStatus(`Identifying "${file.name}"…`)
      const result = await window.api.addGame((file as unknown as { path: string }).path)
      if (result.success) {
        setAddStatus(`Added: ${result.game?.name}`)
        await loadGames()
      } else {
        setAddStatus(`Error: ${result.error}`)
      }
    }
    setAdding(false)
    setTimeout(() => setAddStatus(null), 3000)
  }, [loadGames])

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsDragging(true)
  }
  const handleDragLeave = () => setIsDragging(false)

  const allGenres = Array.from(new Set(games.flatMap((g) => g.genres))).sort()

  const filtered = games.filter((g) => {
    const matchSearch = !search || g.name.toLowerCase().includes(search.toLowerCase())
    const matchGenre = !genreFilter || g.genres.includes(genreFilter)
    return matchSearch && matchGenre
  })

  const handleGameUpdate = (updated: Game) => {
    setGames((prev) => prev.map((g) => (g.id === updated.id ? updated : g)))
    setSelectedGame(updated)
  }

  const handleGameDelete = async (id: string) => {
    await window.api.deleteGame(id)
    setSelectedGame(null)
    await loadGames()
  }

  return (
    <div
      className="flex h-screen w-screen overflow-hidden bg-bg"
      onDrop={handleDrop}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
    >
      <Sidebar
        view={view}
        setView={setView}
        search={search}
        setSearch={setSearch}
        genres={allGenres}
        genreFilter={genreFilter}
        setGenreFilter={setGenreFilter}
        gameCount={games.length}
        onBack={selectedGame ? () => setSelectedGame(null) : undefined}
      />

      <main className="flex-1 overflow-hidden relative">
        {selectedGame ? (
          <GamePage
            game={selectedGame}
            onBack={() => setSelectedGame(null)}
            onUpdate={handleGameUpdate}
            onDelete={handleGameDelete}
          />
        ) : view === 'settings' ? (
          <Settings />
        ) : (
          <GameGrid games={filtered} onSelect={setSelectedGame} />
        )}

        {isDragging && <DropOverlay />}

        {addStatus && (
          <div className="absolute bottom-6 left-1/2 -translate-x-1/2 bg-surface border border-border rounded-lg px-5 py-3 text-sm text-text shadow-xl flex items-center gap-3">
            {adding && (
              <span className="w-4 h-4 border-2 border-accent border-t-transparent rounded-full animate-spin inline-block" />
            )}
            {addStatus}
          </div>
        )}
      </main>
    </div>
  )
}
