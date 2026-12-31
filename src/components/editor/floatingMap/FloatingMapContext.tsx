import { ReactNode, createContext, useContext, useMemo, useState } from 'react'

interface MapTile {
  x: number
  y: number
}

interface MapSelection {
  activeTiles: MapTile[]
  setActiveTiles: (tiles: MapTile[]) => void
}

const SelectionContext = createContext<MapSelection | null>(null)

export function useFloatingMap() {
  const selection = useContext(SelectionContext)
  if (!selection) throw new Error('Missing FloatingMapContext')
  return selection
}

export function FloatingMapContext({ children }: { children: ReactNode }) {
  const [activeTiles, setActiveTiles] = useState<MapTile[]>([])
  const value = useMemo(() => ({ activeTiles, setActiveTiles }), [activeTiles])
  return <SelectionContext.Provider value={value}>{children}</SelectionContext.Provider>
}
