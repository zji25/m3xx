// small reads and writes to the browser's local storage. every access is
// guarded, so a blocked or full store never throws into the view; a failed
// write is simply dropped and a failed read reads as absent

export function readLocal(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

export function writeLocal(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // ignore
  }
}

export function removeLocal(key: string): void {
  try {
    window.localStorage.removeItem(key)
  } catch {
    // ignore
  }
}

export function readJson<T>(key: string): T | null {
  const raw = readLocal(key)
  if (raw === null) return null
  try {
    return JSON.parse(raw) as T
  } catch {
    return null
  }
}

export function writeJson(key: string, value: unknown): void {
  writeLocal(key, JSON.stringify(value))
}
