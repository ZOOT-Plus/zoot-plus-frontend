import type { InlineNode, MarkdownExtension } from '@tanstack/markdown'
import { autolinksExtension } from '@tanstack/markdown/extensions/autolinks'
import { find } from 'linkifyjs'

// The built-in extension handles HTTP(S). Only linkify the other GFM forms in
// plain text, never the contents of a link, an inline code span or an image.
function linkifyText(nodes: InlineNode[]): InlineNode[] {
  return nodes.flatMap((node): InlineNode[] => {
    if (node.type === 'emphasis' || node.type === 'strong' || node.type === 'strike') {
      return [{ ...node, children: linkifyText(node.children) }]
    }
    if (node.type !== 'text' || !/@|www\./i.test(node.value)) return [node]

    const result: InlineNode[] = []
    let offset = 0
    for (const { type, value, href, start, end } of find(node.value)) {
      const email = type === 'email'
      if (!email && !/^www\./i.test(value)) continue
      const angle = email && node.value[start - 1] === '<' && node.value[end] === '>'
      const before = node.value.slice(offset, angle ? start - 1 : start)
      if (before) result.push({ type: 'text', value: before })
      result.push({ type: 'link', href, children: [{ type: 'text', value }] })
      offset = angle ? end + 1 : end
    }
    if (offset < node.value.length) result.push({ type: 'text', value: node.value.slice(offset) })
    return result
  })
}

const indent = /^(?: {4}| {0,3}\t)/

export const markdownExtensions: MarkdownExtension[] = [
  autolinksExtension(),
  {
    name: 'comment-formatting',
    transformInline: linkifyText,
    inlineParser: {
      markers: '\n&',
      parse({ source, index }) {
        if (source[index] === '\n') return { node: { type: 'break' }, length: 1 }
        // Decode a single character reference as text, never raw HTML or Markdown.
        const entity = /^&(?:[a-z][a-z0-9]{1,31}|#(?:x[\da-f]{1,6}|\d{1,7}));/i.exec(
          source.slice(index, index + 35),
        )?.[0]
        if (!entity) return
        const value = new DOMParser().parseFromString(entity, 'text/html').body.textContent
        if (!value || (value.length > 1 && value.endsWith(';'))) return
        return { node: { type: 'text', value }, length: entity.length }
      },
    },
    parseBlock({ lines, index, consume, parseInline }) {
      const first = lines[index]
      if (indent.test(first)) {
        let end = index + 1
        while (end < lines.length && (!lines[end].trim() || indent.test(lines[end]))) end++
        while (!lines[end - 1].trim()) end--
        consume(end - index)
        return {
          type: 'code',
          value: lines
            .slice(index, end)
            .map((line) => line.replace(indent, ''))
            .join('\n'),
        }
      }

      const underline = lines[index + 1]?.trim()
      if (underline && /^(?:=+|-+)$/.test(underline) && !/^\s*(?:[#>`~]|[-+*]\s|\d+[.)]\s|[-*_]{3,})/.test(first)) {
        consume(2)
        return { type: 'heading', depth: underline[0] === '=' ? 1 : 2, children: parseInline(first.trim()) }
      }
      return undefined
    },
  },
]
