import { AuthError } from './authErrors'
import type { TokenStorage } from './tokenStorage'
import { tokenStorage } from './tokenStorage'

export interface LoginCredentials {
  username: string
  password: string
}

export interface AuthUser {
  id: string
  username: string
}

interface LoginResponse {
  token: string
  user: AuthUser
}

interface ApiErrorBody {
  code?: string
  message?: string
}

export class AuthClient {
  constructor(
    private readonly storage: TokenStorage = tokenStorage,
    private readonly fetcher?: typeof fetch,
  ) {}

  async login(credentials: LoginCredentials): Promise<AuthUser> {
    const response = await this.request('/api/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    })
    const body = (await response.json()) as LoginResponse
    this.storage.set(body.token)
    return body.user
  }

  async me(): Promise<AuthUser> {
    const response = await this.request('/api/me', { method: 'GET', auth: true })
    return (await response.json()) as AuthUser
  }

  async logout(): Promise<void> {
    await this.request('/api/logout', { method: 'POST', auth: true })
    this.storage.clear()
  }

  clearToken(): void {
    this.storage.clear()
  }

  private async request(path: string, init: RequestInit & { auth?: boolean }): Promise<Response> {
    const headers = new Headers(init.headers)
    headers.set('Content-Type', 'application/json')

    if (init.auth) {
      const token = this.storage.get()
      if (token) {
        headers.set('Authorization', `Bearer ${token}`)
      }
    }

    let response: Response
    try {
      response = await (this.fetcher ?? fetch)(path, { ...init, headers })
    } catch {
      throw new AuthError('network', 'Network request failed')
    }

    if (response.ok) {
      return response
    }

    const code = await readErrorCode(response)
    if (response.status === 401) {
      if (init.auth) {
        this.storage.clear()
        throw new AuthError('unauthorized', 'Unauthorized', response.status)
      }
      throw new AuthError(mapLoginCode(code), 'Login failed', response.status)
    }

    if (code === 'ACCOUNT_LOCKED') {
      throw new AuthError('account_locked', 'Account locked', response.status)
    }

    throw new AuthError('unknown', 'Request failed', response.status)
  }
}

async function readErrorCode(response: Response): Promise<string | undefined> {
  try {
    const body = (await response.json()) as ApiErrorBody
    return body.code
  } catch {
    return undefined
  }
}

function mapLoginCode(code: string | undefined) {
  if (code === 'ACCOUNT_LOCKED') {
    return 'account_locked'
  }
  return 'invalid_credentials'
}

export const authClient = new AuthClient()
