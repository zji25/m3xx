import { useCallback } from 'react'
import { useLocation, useSearch } from 'wouter'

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

function paramsOf(search: string): Record<string, string> {
  const params: Record<string, string> = {}
  new URLSearchParams(search).forEach((value, key) => {
    params[key] = value
  })
  return params
}

// "/" + { r: 2 } -> "/?r=2"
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
