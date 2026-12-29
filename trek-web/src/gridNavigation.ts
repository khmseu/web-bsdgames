type GridKey = Pick<KeyboardEvent, 'key' | 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey'>

export function nextGridPosition(event: GridKey, x: number, y: number, size: number): [number, number] | null {
  if (event.altKey || event.metaKey || event.shiftKey) return null
  if (event.key === 'Home') return [event.ctrlKey ? 0 : x, 0]
  if (event.key === 'End') return [event.ctrlKey ? size - 1 : x, size - 1]
  if (event.ctrlKey) return null

  switch (event.key) {
    case 'ArrowUp': return [Math.max(0, x - 1), y]
    case 'ArrowDown': return [Math.min(size - 1, x + 1), y]
    case 'ArrowLeft': return [x, Math.max(0, y - 1)]
    case 'ArrowRight': return [x, Math.min(size - 1, y + 1)]
    default: return null
  }
}
