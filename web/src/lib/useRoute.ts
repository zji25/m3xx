import { useCallback } from 'react'
import { useLocation, useSearch } from 'wouter'

// a page path and its query params
export interface Route {
  path: string
  params: Record<string, string>
}

export interface NavigateOptions {
  replace?: boolean
}

export type Navigate = (
  path: string,
  params?: Record<string, string>,
  options?: NavigateOptions,
) => void

// the query string as a plain param map
function paramsOf(search: string): Record<string, string> {
  const params: Record<string, string> = {}
  new URLSearchParams(search).forEach((value, key) => {
    params[key] = value
  })
  return params
}

// a path and params as one location, e.g. "/" + { round: 2 } -> "/?round=2"
function toLocation(path: string, params?: Record<string, string>): string {
  const query = params ? new URLSearchParams(params).toString() : ''
  return query ? `${path}?${query}` : path
}

// the current page path and query params, with a navigate that writes both
export function useRoute(): { route: Route; navigate: Navigate } {
  const [path, setLocation] = useLocation()
  const search = useSearch()
  const route: Route = { path: path || '/', params: paramsOf(search) }
  const navigate = useCallback<Navigate>(
    (to, params, options) => setLocation(toLocation(to, params), { replace: options?.replace }),
    [setLocation],
  )
  return { route, navigate }
}
