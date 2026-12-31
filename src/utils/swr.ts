import { unstable_serialize, useSWRConfig } from 'swr'
import { unstable_serialize as serializeList } from 'swr/infinite'

const STORAGE_KEY = 'zoot-plus-swr'

// 清理旧版本留下的缓存数据
// TODO: 等大部分用户都升级到新版本，就删除这个函数，大概在三个月之后？
export function clearOutdatedSwrCache() {
  localStorage.removeItem(STORAGE_KEY)
}

// Clear every page before resetting the aggregate, otherwise an active list
// can synchronously rebuild itself from stale pages during revalidation.
export function useClearLists() {
  const { cache, mutate } = useSWRConfig()
  return (name: string, { match, refresh = true }: { match?: (key: string) => boolean; refresh?: boolean } = {}) => {
    const page = unstable_serialize([name])
    const list = serializeList(() => [name])
    const keys = Array.from(cache.keys()).filter((key) => !match || match(key))
    for (const key of keys) if (key.startsWith(page)) void mutate(key, undefined, false)
    for (const key of keys) if (key.startsWith(list)) void mutate(key, undefined, refresh)
  }
}
