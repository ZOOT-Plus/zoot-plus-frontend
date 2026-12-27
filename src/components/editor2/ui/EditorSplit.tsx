import clsx from 'clsx'
import { KeyboardEvent, ReactNode } from 'react'
import { Group, Panel, Separator, useDefaultLayout, usePanelRef } from 'react-resizable-panels'

// v2 added 15px (touch) or 5px (mouse) on each side of the 4px divider.
const resizeTargetMinimumSize = { coarse: 34, fine: 14 }

// v4 cannot distinguish the two anonymous v2 panels because both had the key "{}".
function readLegacyLayout(id: string, first: string, second: string) {
  try {
    const stored = localStorage.getItem(`react-resizable-panels:${id}`)
    const sizes = stored && JSON.parse(stored)?.['{},{}']?.layout
    if (!Array.isArray(sizes) || sizes.length !== 2 || !sizes.every(Number.isFinite)) return
    const [a, b] = sizes
    if (a < 0 || b < 0 || a + b === 0) return
    return { [first]: a, [second]: b }
  } catch {
    return undefined
  }
}

interface EditorSplitProps {
  orientation: 'horizontal' | 'vertical'
  children: [ReactNode, ReactNode]
}

export function EditorSplit({ orientation, children }: EditorSplitProps) {
  const horizontal = orientation === 'horizontal'
  const id = horizontal ? 'editor-h' : 'editor-v-l'
  const first = `${id}-first`
  const second = `${id}-second`
  const panelRef = usePanelRef()
  const { defaultLayout, onLayoutChanged } = useDefaultLayout({ id, panelIds: [first, second] })

  // v2 moved by 10% per arrow key and all the way to the edge with Shift.
  function resize(event: KeyboardEvent) {
    const decrease = event.key === (horizontal ? 'ArrowLeft' : 'ArrowUp')
    const increase = event.key === (horizontal ? 'ArrowRight' : 'ArrowDown')
    const panel = panelRef.current
    if (!panel || (!decrease && !increase)) return

    event.preventDefault()
    const step = event.shiftKey ? 100 : 10
    const size = panel.getSize().asPercentage + (increase ? step : -step)
    panel.resize(`${Math.max(0, Math.min(100, size))}%`)
  }

  return (
    <Group
      id={id}
      orientation={orientation}
      defaultLayout={defaultLayout ?? readLegacyLayout(id, first, second)}
      onLayoutChanged={onLayoutChanged}
      resizeTargetMinimumSize={resizeTargetMinimumSize}
    >
      <Panel
        id={first}
        panelRef={panelRef}
        className={horizontal ? undefined : 'panel-shadow relative'}
        style={{ overflow: 'hidden' }}
      >
        {children[0]}
      </Panel>
      <Separator
        className={clsx(horizontal ? 'w-1' : 'h-1', 'bg-white dark:bg-[#383e47]')}
        disableDoubleClick
        onKeyDownCapture={resize}
      />
      <Panel id={second} className="panel-shadow" style={{ overflow: 'hidden' }}>
        {children[1]}
      </Panel>
    </Group>
  )
}
