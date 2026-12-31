import s from './links.module.css'
import { Icon } from 'components/ui/Icon'
import { FilePenLine, Globe, House, Info, Pencil, Plus as PlusIcon, TrendingUp } from 'lucide-react'
import clsx from 'clsx'
import { Fragment } from 'react'
import { NavLink } from 'react-router-dom'
import { useTranslation } from './i18n/i18n'
import button from './components/ui/Button.module.css'
import menu from './components/ui/Menu.module.css'

// Simple Icons 9.19.0 (CC0): https://github.com/simple-icons/simple-icons
const github = (
  <svg aria-hidden="true" className={s.icon} width="12" height="12" viewBox="0 0 24 24">
    <path
      fill="currentColor"
      d="M12 .297c-6.63 0-12 5.373-12 12c0 5.303 3.438 9.8 8.205 11.385c.6.113.82-.258.82-.577c0-.285-.01-1.04-.015-2.04c-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729c1.205.084 1.838 1.236 1.838 1.236c1.07 1.835 2.809 1.305 3.495.998c.108-.776.417-1.305.76-1.605c-2.665-.3-5.466-1.332-5.466-5.93c0-1.31.465-2.38 1.235-3.22c-.135-.303-.54-1.523.105-3.176c0 0 1.005-.322 3.3 1.23c.96-.267 1.98-.399 3-.405c1.02.006 2.04.138 3 .405c2.28-1.552 3.285-1.23 3.285-1.23c.645 1.653.24 2.873.12 3.176c.765.84 1.23 1.91 1.23 3.22c0 4.61-2.805 5.625-5.475 5.92c.42.36.81 1.096.81 2.22c0 1.606-.015 2.896-.015 3.286c0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"
    />
  </svg>
)
const qq = (
  <svg aria-hidden="true" className={s.icon} width="12" height="12" viewBox="0 0 24 24">
    <path
      fill="currentColor"
      d="M21.395 15.035a39.548 39.548 0 0 0-.803-2.264l-1.079-2.695c.001-.032.014-.562.014-.836C19.526 4.632 17.351 0 12 0S4.474 4.632 4.474 9.241c0 .274.013.804.014.836l-1.08 2.695a38.97 38.97 0 0 0-.802 2.264c-1.021 3.283-.69 4.643-.438 4.673c.54.065 2.103-2.472 2.103-2.472c0 1.469.756 3.387 2.394 4.771c-.612.188-1.363.479-1.845.835c-.434.32-.379.646-.301.778c.343.578 5.883.369 7.482.189c1.6.18 7.14.389 7.483-.189c.078-.132.132-.458-.301-.778c-.483-.356-1.233-.646-1.846-.836c1.637-1.384 2.393-3.302 2.393-4.771c0 0 1.563 2.537 2.103 2.472c.251-.03.581-1.39-.438-4.673zM12.662 4.846c.039-1.052.659-1.878 1.385-1.846s1.281.912 1.242 1.964c-.039 1.051-.659 1.878-1.385 1.846s-1.282-.912-1.242-1.964zM9.954 3c.725-.033 1.345.794 1.384 1.846c.04 1.052-.517 1.931-1.242 1.963c-.726.033-1.346-.794-1.385-1.845C8.672 3.912 9.228 3.033 9.954 3zM7.421 8.294c.194-.43 2.147-.908 4.566-.908h.026c2.418 0 4.372.479 4.566.908a.14.14 0 0 1 .014.061c0 .031-.01.059-.026.083c-.163.238-2.333 1.416-4.553 1.416h-.026c-2.221 0-4.39-1.178-4.553-1.416a.136.136 0 0 1-.014-.144zm10.422 8.622c-.22 3.676-2.403 5.987-5.774 6.021h-.137c-3.37-.033-5.554-2.345-5.773-6.021c-.081-1.35.001-2.496.147-3.43c.318.063.638.122.958.176v3.506s1.658.334 3.318.103v-3.225c.488.027.96.04 1.406.034h.025c1.678.021 3.714-.204 5.683-.594c.146.934.227 2.08.147 3.43zM10.48 5.804c.313-.041.542-.409.508-.825c-.033-.415-.314-.72-.629-.679c-.313.04-.541.409-.508.824c.034.417.315.72.629.68zm3.999-.648c.078.037.221.042.289-.146c.035-.095.025-.165-.009-.214c-.023-.033-.133-.118-.371-.176c-.904-.22-1.341.384-1.405.499c-.04.072-.012.176.056.227c.067.051.139.037.179-.006c.58-.628 1.21-.208 1.261-.184z"
    />
  </svg>
)

export function NavLinks({ className, onNavigate }: { className: string; onNavigate?: () => void }) {
  const { links } = useTranslation()
  const items = [
    { to: '/', label: links.home, icon: House },
    { to: '/create', label: links.create_job, icon: PlusIcon },
    { to: '/editor', label: links.editor, icon: FilePenLine },
    { to: '/recommendations', label: links.recommendations, icon: TrendingUp },
    { to: '/about', label: links.about, icon: Info },
  ]

  return items.map(({ to, label, icon }) => (
    <NavLink
      key={to}
      to={to}
      className={clsx(onNavigate ? menu.item : button.button, className)}
      role={onNavigate ? 'menuitem' : undefined}
      data-variant="minimal"
      data-intent="none"
      onClick={onNavigate}
      onKeyDown={(event) => {
        if (event.key !== ' ') return
        event.preventDefault()
        if (!event.repeat) event.currentTarget.click()
      }}
    >
      <Icon icon={icon} />
      <span>{label}</span>
    </NavLink>
  ))
}

export function ExternalLinks({ className }: { className: string }) {
  const { links } = useTranslation()
  const social = [
    {
      icon: <Icon icon={Pencil} className={s.icon} size={12} />,
      href: 'https://github.com/ZOOT-Plus/zoot-plus-frontend/issues/new/choose',
      label: links.feedback,
    },
    { icon: github, href: 'https://github.com/ZOOT-Plus/zoot-plus-frontend', label: links.frontend_repo },
    { icon: github, href: 'https://github.com/ZOOT-Plus/ZootPlusBackend', label: links.backend_repo },
    {
      icon: qq,
      href: 'https://jq.qq.com/?_wv=1027&k=ElimpMzQ',
      label: links.creator_group({ groupNumber: '1169188429' }),
    },
  ]
  const globe = <Icon icon={Globe} className={s.icon} size={12} />
  const friends = [
    { icon: globe, href: 'https://map.ark-nights.com/', label: links.map_site },
    { icon: globe, href: 'https://theresa.wiki/', label: links.theresa_site },
    { icon: globe, href: 'https://ark.yituliu.cn/', label: links.yituliu_site },
  ]

  const renderLinks = (items: typeof social) =>
    items.map(({ icon, href, label }, index) => (
      <Fragment key={href}>
        {index > 0 && (
          <span aria-hidden className={s.separator}>
            ·
          </span>
        )}
        <a href={href} target="_blank" rel="noopener noreferrer">
          {icon}
          <span>{label}</span>
        </a>
      </Fragment>
    ))

  return (
    <>
      <div className={clsx(s.group, className)}>{renderLinks(social)}</div>
      <div className={className}>
        <div className={s.title}>{links.friendly_links}</div>
        <div className={clsx(s.group, s.friends)}>{renderLinks(friends)}</div>
      </div>
    </>
  )
}
