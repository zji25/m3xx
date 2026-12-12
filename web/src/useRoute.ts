// todo: revisit custom hook vs wouter if routes grow or nest

import { useCallback, useEffect, useState } from 'react'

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

// "#/", "#/about", "#/?ex=a&round=2" -> { path, params }
function parseHash(hash: string): Route {
  const raw = hash.replace(/^#/, '')
  const [rawPath, query = ''] = raw.split('?')
  const params: Record<string, string> = {}
  new URLSearchParams(query).forEach((value, key) => {
    params[key] = value
  })
  return { path: rawPath || '/', params }
}

// "/about", "/" + { ex: a, round: 2 } -> "#/about", "#/?ex=a&round=2"
function buildHash(path: string, params?: Record<string, string>): string {
  const query = params ? new URLSearchParams(params).toString() : ''
  return `#${path}${query ? `?${query}` : ''}`
}

export function useRoute(): { route: Route; navigate: Navigate } {
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash))

  useEffect(() => {
    const onHashChange = () => setRoute(parseHash(window.location.hash))
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  const navigate = useCallback<Navigate>((path, params, options) => {
    const hash = buildHash(path, params)
    if (options?.replace) {
      window.history.replaceState(null, '', hash)
      setRoute(parseHash(hash))
    } else {
      window.location.hash = hash
    }
  }, [])

  return { route, navigate }
}
