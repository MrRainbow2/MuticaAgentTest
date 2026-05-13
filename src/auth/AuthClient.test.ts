import { describe, expect, it, vi } from 'vitest'
import { AuthClient } from './AuthClient'
import { AuthError } from './authErrors'

function createStorage() {
  let token: string | null = null
  return {
    get: () => token,
    set: (nextToken: string) => {
      token = nextToken
    },
    clear: () => {
      token = null
    },
  }
}

describe('AuthClient', () => {
  it('stores token and returns user when login succeeds', async () => {
    const storage = createStorage()
    const fetcher = vi.fn(async () => new Response(JSON.stringify({ token: 'jwt-token', user: { id: '1', username: 'demo' } }), { status: 200 }))
    const client = new AuthClient(storage, fetcher as typeof fetch)

    const user = await client.login({ username: 'demo', password: 'password' })

    expect(user).toEqual({ id: '1', username: 'demo' })
    expect(storage.get()).toBe('jwt-token')
    expect(fetcher).toHaveBeenCalledWith('/api/login', expect.objectContaining({ method: 'POST' }))
  })

  it('clears token and throws a distinguishable unauthorized error on protected 401', async () => {
    const storage = createStorage()
    storage.set('stale-token')
    const fetcher = vi.fn(async () => new Response(JSON.stringify({ code: 'TOKEN_EXPIRED', message: '请重新登录' }), { status: 401 }))
    const client = new AuthClient(storage, fetcher as typeof fetch)

    await expect(client.me()).rejects.toMatchObject({ kind: 'unauthorized', status: 401 })
    expect(storage.get()).toBeNull()
    expect(fetcher).toHaveBeenCalledWith('/api/me', expect.objectContaining({ headers: expect.any(Headers) }))
    const call = fetcher.mock.calls[0] as unknown as [string, RequestInit]
    const headers = call[1].headers as Headers
    expect(headers.get('Authorization')).toBe('Bearer stale-token')
  })

  it('throws a network error when fetch fails', async () => {
    const client = new AuthClient(createStorage(), vi.fn(async () => {
      throw new TypeError('failed')
    }) as typeof fetch)

    await expect(client.login({ username: 'demo', password: 'password' })).rejects.toMatchObject({ kind: 'network' })
  })
})
