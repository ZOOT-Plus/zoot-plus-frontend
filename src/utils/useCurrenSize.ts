import { useSyncExternalStore } from 'react'

function subscribe(onChange: () => void) {
  window.addEventListener('resize', onChange)
  return () => window.removeEventListener('resize', onChange)
}

// Only rerender when crossing a Tailwind breakpoint, not for every pixel.
const breakpoints = [640, 768, 1024, 1280, 1536]
const nextBreakpoint = () => breakpoints.find((width) => window.innerWidth < width) ?? Infinity

export function useCurrentSize() {
  const next = useSyncExternalStore(subscribe, nextBreakpoint)
  return {
    isSM: next <= 640,
    isMD: next <= 768,
    isLG: next <= 1024,
    isXL: next <= 1280,
    is2XL: next <= 1536,
  }
}
