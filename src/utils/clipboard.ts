// The old execCommand API can return true even when a mobile browser fails
// to update the system clipboard. Report that separately from a resolved
// Clipboard API write so callers can provide a manual copy option.
export async function writeTextToClipboard(text: string, isCurrent = () => true): Promise<'clipboard' | 'legacy'> {
  if (typeof navigator.clipboard?.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text)
      return 'clipboard'
    } catch (error) {
      // An older rejected asynchronous write must not start a new legacy
      // write after the user has requested a different copy.
      if (!isCurrent()) throw error
      try {
        copyWithExecCommand(text)
        return 'legacy'
      } catch {
        throw error
      }
    }
  }

  copyWithExecCommand(text)
  return 'legacy'
}

function copyWithExecCommand(text: string) {
  const previous = document.activeElement
  const textarea = document.createElement('textarea')
  // Keep the control in the viewport (several mobile browsers cannot select
  // an off-screen input), and within any modal focus trap.
  textarea.value = text
  textarea.readOnly = true
  textarea.tabIndex = -1
  textarea.setAttribute('aria-label', 'Clipboard')
  Object.assign(textarea.style, {
    position: 'fixed',
    opacity: '0',
    pointerEvents: 'none',
    left: '0',
    top: '0',
    width: '1px',
    height: '1px',
    fontSize: '16px',
  })
  const host = previous?.closest('[role="dialog"], [role="alertdialog"]') ?? document.body
  try {
    host.appendChild(textarea)
    textarea.focus({ preventScroll: true })
    textarea.select()
    textarea.setSelectionRange(0, textarea.value.length)

    if (!document.execCommand?.('copy')) throw new Error('execCommand copy failed')
  } finally {
    textarea.remove()
    if (previous instanceof HTMLElement) previous.focus({ preventScroll: true })
  }
}
