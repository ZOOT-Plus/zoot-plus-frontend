import s from './Markdown.module.css'
import { parseMarkdown } from '@tanstack/markdown/parser'
import { renderBlockReact, type MarkdownComponents } from '@tanstack/markdown/react'
import clsx from 'clsx'
import { cloneElement, type ComponentPropsWithoutRef, type ReactNode } from 'react'

import { markdownExtensions, normalizeListIndent } from './markdownExtensions'

interface MarkdownProps {
  className?: string
  children: string
  baseUrl?: string
  headingSuffix?: (index: number) => ReactNode
}

function MarkdownLink({ children, ...props }: ComponentPropsWithoutRef<'a'>) {
  return /^https?:/i.test(props.href ?? '') ? (
    <a {...props} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  ) : (
    <a {...props}>{children}</a>
  )
}

const components = { a: MarkdownLink } satisfies MarkdownComponents

export function Markdown({ className, children, baseUrl, headingSuffix }: MarkdownProps) {
  const doc = parseMarkdown(normalizeListIndent(children), {
    frontmatter: false,
    headingIds: false,
    extensions: markdownExtensions,
    // The third argument is TanStack's sanitized URL. Do not resolve the raw input against the announcement base.
    urlTransform: (_, kind, safeUrl) => {
      if (!safeUrl || /^tel:/i.test(safeUrl) || (kind === 'image' && /^mailto:/i.test(safeUrl))) return null
      // Reject character references in a potential scheme before resolving relative URLs.
      if (/^[^:/?#]*&(?:#(?:x[\da-f]+|\d+)|colon|tab|newline);/i.test(safeUrl)) return null
      if (!baseUrl) return safeUrl
      try {
        return new URL(safeUrl, baseUrl).href
      } catch {
        return null
      }
    },
  })

  const blocks: ReactNode[] = []
  let heading = 0
  for (const [index, block] of doc.children.entries()) {
    const element = renderBlockReact(block, { components }, String(index))
    // Only top-level headings correspond to announcements, not quotes or the generated footnotes heading.
    const suffix = block.type === 'heading' && headingSuffix?.(heading++)
    blocks.push(suffix ? cloneElement(element, {}, element.props.children, suffix) : element)
  }
  return <div className={clsx(className, s.content)}>{blocks}</div>
}
