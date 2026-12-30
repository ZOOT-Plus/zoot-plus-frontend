import s from './Operations.module.css'
import { Button, ButtonGroup } from 'components/ui/Button'
import { Callout, H4, Tag } from 'components/ui/Display'
import { Dialog, DialogBody, DialogFooter } from 'components/ui/Dialog'
import { InputGroup, Switch } from 'components/ui/Forms'
import { Download, FolderOpen, Info, Settings, Trash2 } from 'lucide-react'
import { RESET } from 'jotai/vanilla/utils'
import { useAtom } from 'jotai'
import { FC, useCallback, useEffect, useMemo, useRef, useState } from 'react'

import {
  DEFAULT_OPERATOR_MATCH_MODES,
  OperatorMatcherFilter,
  OperatorMatchMode,
  createOwnedOperatorMap,
  hasOwnedOperatorDataChanged,
  normalizeYituliuOwnedOperators,
} from '../models/operatorMatcher'
import { operatorMatcherSettingsAtom } from '../store/operatorMatcher'
import { AppToaster } from './Toaster'
import { Confirm } from './Confirm'
import { useTranslation } from '../i18n/i18n'

const YITULIU_OPERATOR_API_URL = 'https://backend.yituliu.cn/open-api/operator/info'
const OPERATOR_DATA_STALE_AFTER_MS = 33 * 24 * 60 * 60 * 1000

/**
 * 判断干员数据是否过期。
 */
function isOperatorDataStale(lastChangedAt: string | undefined) {
  if (!lastChangedAt) {
    return false
  }

  const time = new Date(lastChangedAt).getTime()
  return Number.isFinite(time) && Date.now() - time > OPERATOR_DATA_STALE_AFTER_MS
}

/**
 * 一图流 OpenAPI 返回结构
 */
interface OpenApiResult {
  code?: number
  data?: unknown
  message?: string
}

/**
 * 规范化后的干员列表类型
 */
type NormalizedOperators = ReturnType<typeof normalizeYituliuOwnedOperators>

interface OperatorMatcherProps {
  onChange: (matcher: OperatorMatcherFilter | undefined) => void
}

export const OperatorMatcher: FC<OperatorMatcherProps> = ({ onChange }) => {
  const t = useTranslation()
  const [settings, setSettings] = useAtom(operatorMatcherSettingsAtom)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [token, setToken] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const autoSyncAttempted = useRef(false)
  // 隐藏的文件选择器 ref
  const fileInputRef = useRef<HTMLInputElement>(null)

  const closeDialog = () => {
    setDialogOpen(false)
    setToken('')
    setError('')
  }

  const openDialog = () => {
    setToken(settings.token)
    setError('')
    setDialogOpen(true)
  }

  const ownedOperators = useMemo(() => createOwnedOperatorMap(settings.ownedOperators), [settings.ownedOperators])
  const matcher = useMemo<OperatorMatcherFilter | undefined>(() => {
    if (!settings.enabled || ownedOperators.size === 0) {
      return undefined
    }

    return { modes: settings.modes, ownedOperators }
  }, [settings.enabled, settings.modes, ownedOperators])

  useEffect(() => {
    onChange(matcher)
  }, [matcher, onChange])

  /**
   * 把一组规范化后的干员数据写入 settings。
   * 网络同步和本地导入都走这里，保证两边的更新/合并/过期逻辑一致。
   * - options.enableMatching 为 true 时强制启用匹配
   * - options.token 传入时更新 token；本地导入不传，保留原有 token
   */
  const applyOperators = useCallback(
    (operators: NormalizedOperators, options: { enableMatching: boolean; token?: string }) => {
      setSettings((current) => {
        const dataChanged = hasOwnedOperatorDataChanged(current.ownedOperators, operators)
        const enableMatching = options.enableMatching ? true : current.enabled
        const modes = current.modes.length > 0 ? current.modes : [...DEFAULT_OPERATOR_MATCH_MODES]
        const shouldSetLastChangedAt = dataChanged || !current.lastChangedAt
        const nextToken = options.token ?? current.token

        if (
          !dataChanged &&
          !shouldSetLastChangedAt &&
          current.enabled === enableMatching &&
          current.token === nextToken &&
          current.modes.length > 0
        ) {
          return current
        }

        return {
          ...current,
          enabled: enableMatching,
          token: nextToken,
          ownedOperators: dataChanged ? operators : current.ownedOperators,
          modes,
          ...(shouldSetLastChangedAt ? { lastChangedAt: new Date().toISOString() } : {}),
        }
      })
    },
    [setSettings],
  )

  const syncOperators = useCallback(
    async (
      tokenToUse: string,
      options: {
        enableMatching: boolean
        showError: boolean
        showSuccess: boolean
      },
    ) => {
      const normalizedToken = tokenToUse.trim()

      if (!normalizedToken) {
        if (options.showError) {
          setError(t.components.OperatorMatcher.token_required)
        }
        return false
      }

      if (options.showError) {
        setError('')
      }

      setLoading(true)

      try {
        const response = await fetch(YITULIU_OPERATOR_API_URL, {
          headers: {
            Authorization: normalizedToken,
          },
        })
        const payload = (await response.json()) as OpenApiResult

        if (!response.ok || payload.code !== 200) {
          throw new Error(payload.message || t.components.OperatorMatcher.fetch_failed)
        }

        const operators = normalizeYituliuOwnedOperators(payload.data)

        if (operators.length === 0) {
          throw new Error(t.components.OperatorMatcher.no_operators)
        }

        applyOperators(operators, {
          enableMatching: options.enableMatching,
          token: normalizedToken,
        })

        if (options.showSuccess) {
          AppToaster.show({
            intent: 'success',
            message: t.components.OperatorMatcher.imported({
              count: operators.length,
            }),
          })
        }

        return true
      } catch (error) {
        if (options.showError) {
          setError(error instanceof Error ? error.message : t.components.OperatorMatcher.fetch_failed)
        }
        return false
      } finally {
        setLoading(false)
      }
    },
    [applyOperators, t],
  )

  useEffect(() => {
    if (autoSyncAttempted.current || !settings.token) {
      return
    }

    autoSyncAttempted.current = true
    void syncOperators(settings.token, {
      enableMatching: false,
      showError: false,
      showSuccess: false,
    })
  }, [settings.token, syncOperators])

  const importOperators = async () => {
    autoSyncAttempted.current = true
    const imported = await syncOperators(token, {
      enableMatching: true,
      showError: true,
      showSuccess: true,
    })

    if (imported) {
      closeDialog()
    }
  }

  /**
   * 从本地 JSON 文件导入干员数据。
   * 兼容两种结构：
   * 1) 完整 OpenAPI 响应：{ code, data, message }
   * 2) 只有 data 部分的对象
   */
  const importFromFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0]
    // 立刻清空，保证同一文件再次选择仍能触发 change
    event.currentTarget.value = ''
    if (!file) {
      return
    }

    setError('')

    try {
      const text = await file.text()
      // 去掉可能存在的 UTF-8 BOM
      const normalized = text.replace(/^\uFEFF/, '')
      let raw: OpenApiResult | { data?: unknown }
      try {
        raw = JSON.parse(normalized) as OpenApiResult | { data?: unknown }
      } catch {
        setError(t.components.OperatorMatcher.invalid_file)
        return
      }

      const data = (raw as OpenApiResult).data ?? raw
      const operators = normalizeYituliuOwnedOperators(data)

      if (operators.length === 0) {
        throw new Error(t.components.OperatorMatcher.no_operators)
      }

      // 本地导入不改动 token，用户下次仍可用原 token 同步
      applyOperators(operators, { enableMatching: true })

      AppToaster.show({
        intent: 'success',
        message: t.components.OperatorMatcher.imported({
          count: operators.length,
        }),
      })

      closeDialog()
    } catch (err) {
      setError(err instanceof Error ? err.message : t.components.OperatorMatcher.invalid_file)
    }
  }

  const toggleMode = (mode: OperatorMatchMode) => {
    if (settings.ownedOperators.length === 0) {
      return
    }

    const modes = settings.modes.includes(mode)
      ? settings.modes.filter((item) => item !== mode)
      : [...settings.modes, mode]

    if (modes.length === 0) {
      return
    }

    setSettings((current) => ({ ...current, modes }))
  }

  const modeOptions: Array<{ mode: OperatorMatchMode; text: string }> = [
    { mode: 'ready', text: t.components.OperatorMatcher.ready },
    { mode: 'borrow', text: t.components.OperatorMatcher.borrow },
    { mode: 'train', text: t.components.OperatorMatcher.train },
    { mode: 'blocked', text: t.components.OperatorMatcher.blocked },
  ]
  const showStaleReminder = isOperatorDataStale(settings.lastChangedAt)

  return (
    <>
      <div className={s.matcher}>
        <Button
          minimal
          className={s.filterButton}
          icon={Settings}
          active={settings.enabled && settings.ownedOperators.length > 0}
          intent={settings.enabled && settings.ownedOperators.length > 0 ? 'primary' : 'none'}
          onClick={openDialog}
        >
          {t.components.OperatorMatcher.match_operators}
        </Button>
        {settings.ownedOperators.length > 0 && (
          <ButtonGroup className={s.matchModes}>
            {modeOptions.map(({ mode, text }) => (
              <Button
                key={mode}
                active={settings.modes.includes(mode)}
                disabled={!settings.enabled}
                intent={settings.modes.includes(mode) ? 'primary' : 'none'}
                onClick={() => toggleMode(mode)}
              >
                {text}
              </Button>
            ))}
          </ButtonGroup>
        )}
        {showStaleReminder && <span className={s.stale}>{t.components.OperatorMatcher.stale_reminder}</span>}
      </div>

      <Dialog isOpen={dialogOpen} onClose={closeDialog} title={t.components.OperatorMatcher.dialog_title}>
        <DialogBody>
          <Callout className={s.notice} icon={Info}>
            {t.components.OperatorMatcher.token_help.jsx({
              yituliu: (
                <a href="https://ark.yituliu.cn/account/home" target="_blank" rel="noopener noreferrer">
                  {t.links.yituliu_site}
                </a>
              ),
            })}
          </Callout>

          {/* 本地导入说明 */}
          <Callout className={s.notice} icon={FolderOpen}>
            {t.components.OperatorMatcher.local_import_help}
          </Callout>

          {settings.ownedOperators.length > 0 && (
            <div className={s.importHeader}>
              <Tag minimal intent={settings.enabled ? 'primary' : 'none'}>
                {t.components.OperatorMatcher.imported_count({
                  count: settings.ownedOperators.length,
                })}
              </Tag>
            </div>
          )}

          <InputGroup
            fill
            large
            type="text"
            placeholder={t.components.OperatorMatcher.token_placeholder}
            value={token}
            onChange={(event) => setToken(event.currentTarget.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                void importOperators()
              }
            }}
          />

          {error && (
            <Callout className={s.error} intent="danger">
              {error}
            </Callout>
          )}
        </DialogBody>

        <DialogFooter
          className={s.matchFooter}
          actions={
            <>
              {settings.ownedOperators.length > 0 && (
                <Confirm
                  intent="danger"
                  canOutsideClickCancel
                  confirmButtonText={t.components.OperatorMatcher.clear_confirm}
                  onConfirm={() => setSettings(RESET)}
                  trigger={({ handleClick }) => (
                    <Button minimal icon={Trash2} intent="danger" onClick={handleClick}>
                      {t.components.OperatorMatcher.clear}
                    </Button>
                  )}
                >
                  <H4>{t.components.OperatorMatcher.clear_title}</H4>
                  <p>{t.components.OperatorMatcher.clear_message}</p>
                </Confirm>
              )}

              {/* 本地导入按钮 */}
              <Button minimal icon={FolderOpen} onClick={() => fileInputRef.current?.click()}>
                {t.components.OperatorMatcher.import_local}
              </Button>

              {/* 隐藏的文件选择器 */}
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                hidden
                onChange={(event) => void importFromFile(event)}
              />

              <Button intent="primary" icon={Download} loading={loading} onClick={() => void importOperators()}>
                {settings.ownedOperators.length > 0
                  ? t.components.OperatorMatcher.sync
                  : t.components.OperatorMatcher.import}
              </Button>
            </>
          }
        >
          {settings.ownedOperators.length > 0 && (
            <div>
              <Switch
                className={s.enableMatching}
                checked={settings.enabled}
                label={t.components.OperatorMatcher.enabled}
                onChange={(event) => setSettings((current) => ({ ...current, enabled: event.currentTarget.checked }))}
              />
            </div>
          )}
        </DialogFooter>
      </Dialog>
    </>
  )
}
