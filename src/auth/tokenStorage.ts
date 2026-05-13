const TOKEN_KEY = 'mutica.auth.token'

export interface TokenStorage {
  get(): string | null
  set(token: string): void
  clear(): void
}

export const tokenStorage: TokenStorage = {
  get() {
    return window.localStorage.getItem(TOKEN_KEY)
  },
  set(token: string) {
    window.localStorage.setItem(TOKEN_KEY, token)
  },
  clear() {
    window.localStorage.removeItem(TOKEN_KEY)
  },
}
