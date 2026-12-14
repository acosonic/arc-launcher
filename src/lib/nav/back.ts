// "Back" (Escape, or B on a controller) goes to whoever registered last and
// says it handled it: an open dialog before the page under it.

type Handler = () => boolean

const handlers: Handler[] = []

/** Registers a handler that returns true when it did something. Returns its remover. */
export function onBack(handler: Handler): () => void {
  handlers.push(handler)
  return () => {
    const i = handlers.lastIndexOf(handler)
    if (i >= 0) handlers.splice(i, 1)
  }
}

export function goBack(): boolean {
  for (let i = handlers.length - 1; i >= 0; i--) if (handlers[i]()) return true
  return false
}
