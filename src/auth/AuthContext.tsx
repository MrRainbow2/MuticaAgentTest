import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { authClient, type AuthUser, type LoginCredentials } from './AuthClient'
import { AuthError } from './authErrors'

export type AuthStatus = 'checking' | 'authenticated' | 'anonymous'

interface AuthContextValue {
  user: AuthUser | null
  status: AuthStatus
  login(credentials: LoginCredentials): Promise<void>
  logout(): Promise<void>
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [status, setStatus] = useState<AuthStatus>('checking')

  useEffect(() => {
    let isMounted = true

    authClient
      .me()
      .then(currentUser => {
        if (!isMounted) return
        setUser(currentUser)
        setStatus('authenticated')
      })
      .catch(error => {
        if (!isMounted) return
        if (error instanceof AuthError && error.kind === 'unauthorized') {
          authClient.clearToken()
        }
        setUser(null)
        setStatus('anonymous')
      })

    return () => {
      isMounted = false
    }
  }, [])

  const login = useCallback(async (credentials: LoginCredentials) => {
    const loggedInUser = await authClient.login(credentials)
    setUser(loggedInUser)
    setStatus('authenticated')
  }, [])

  const logout = useCallback(async () => {
    try {
      await authClient.logout()
    } finally {
      authClient.clearToken()
      setUser(null)
      setStatus('anonymous')
    }
  }, [])

  const value = useMemo(
    () => ({ user, status, login, logout }),
    [user, status, login, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider')
  }
  return context
}
