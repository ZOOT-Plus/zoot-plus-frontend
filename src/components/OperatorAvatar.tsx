import s from './OperatorAvatar.module.css'
import clsx from 'clsx'
import { ReactNode, useEffect, useRef } from 'react'

import { CopilotDocV1 } from '../models/copilot.schema'
import { OperatorInfo, findOperatorById, findOperatorByName, findOperatorsByIdentity } from '../models/operator'

interface OperatorAvatarProps {
  id?: string
  name?: string
  identity?: CopilotDocV1.OperatorIdentity
  rarity?: number
  size?: 'small' | 'medium' | 'large'
  sourceSize?: 32 | 96
  defer?: boolean
  fallback?: ReactNode
  className?: string
}

// Native lazy loading can still fetch almost the entire catalog inside a small scroll panel.
const nearby =
  typeof IntersectionObserver !== 'undefined' && 'scrollMargin' in IntersectionObserver.prototype
    ? new IntersectionObserver(
        (entries, observer) => {
          for (const { target, isIntersecting } of entries) {
            if (!isIntersecting || !(target instanceof HTMLImageElement)) continue
            target.src = target.dataset.src!
            observer.unobserve(target)
          }
        },
        { scrollMargin: '256px' },
      )
    : undefined

export function OperatorAvatar({
  id,
  name,
  identity,
  rarity,
  size,
  fallback = '?',
  className,
  sourceSize = 32,
  defer = false,
}: OperatorAvatarProps) {
  let info: OperatorInfo | undefined
  if (id) {
    info = findOperatorById(id)
    name = info?.name
  } else {
    if (identity) info = findOperatorsByIdentity(identity)[0]
    else if (name) info = findOperatorByName(name)
    id = info?.id
  }
  rarity ??= info?.rarity

  const image = useRef<HTMLImageElement>(null)
  const src = `/assets/operator-avatars/webp${sourceSize}/${id}.webp`
  const observer = defer ? nearby : undefined
  useEffect(() => {
    const element = image.current
    if (!observer || !element) return
    observer.observe(element)
    return () => observer.unobserve(element)
  }, [observer, src])

  const appearance = { 'data-size': size, 'data-rarity': rarity, className: clsx(s.avatar, className) }

  return id ? (
    <img
      {...appearance}
      key={src}
      ref={image}
      src={observer ? undefined : src}
      data-src={observer ? src : undefined}
      alt={name || id}
      // lazy 要配合 width 和 height 使用，不然图片提前很多就加载了
      loading="lazy"
      width={sourceSize}
      height={sourceSize}
    />
  ) : (
    <div {...appearance}>
      <div>{fallback}</div>
    </div>
  )
}
