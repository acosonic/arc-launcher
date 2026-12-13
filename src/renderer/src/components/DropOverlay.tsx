export default function DropOverlay() {
  return (
    <div className="absolute inset-0 z-40 pointer-events-none flex items-center justify-center">
      <div className="absolute inset-3 rounded-2xl border-2 border-dashed border-accent bg-accent/5" />
      <div className="relative z-10 flex flex-col items-center gap-3 text-center">
        <div className="w-14 h-14 rounded-2xl bg-accent/20 border border-accent/40 flex items-center justify-center">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#6c63ff" strokeWidth="2">
            <path d="M12 5v14M5 12h14" />
          </svg>
        </div>
        <p className="text-accent font-semibold">Drop to add game</p>
        <p className="text-text-dim text-sm">.exe, .lnk, .app</p>
      </div>
    </div>
  )
}
