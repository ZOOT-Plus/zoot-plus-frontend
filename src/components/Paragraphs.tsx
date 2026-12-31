import s from './Paragraphs.module.css'
import Linkify from 'linkify-react'
import { memo } from 'react'

// Only detail views need link detection. List previews are plain text.
export const Paragraphs = memo(({ content }: { content?: string }) => (
  <Linkify
    options={{
      attributes: { target: '_blank', rel: 'noopener noreferrer' },
      format: { url: (value) => (value.length > 50 ? value.slice(0, 50) + '…' : value) },
    }}
  >
    <div className={s.paragraphs}>
      {content?.split('\n').map((line, i) => (
        <p key={i}>{line.trim()}</p>
      ))}
    </div>
  </Linkify>
))
Paragraphs.displayName = 'Paragraphs'
