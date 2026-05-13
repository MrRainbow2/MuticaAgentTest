import { describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider } from '../auth/AuthContext'
import { LoginPage } from './LoginPage'
import { ProtectedPlaceholderPage } from './ProtectedPlaceholderPage'
import { RequireAuth } from '../auth/RequireAuth'

function renderAuthRoutes(fetcher: typeof fetch, initialEntry = '/login') {
  vi.stubGlobal('fetch', fetcher)

  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/app" element={<RequireAuth><ProtectedPlaceholderPage /></RequireAuth>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  )
}

function renderLogin(fetcher: typeof fetch) {
  window.localStorage.clear()
  return renderAuthRoutes(fetcher, '/login')
}

function expectMeRequestWithBearer(fetcher: ReturnType<typeof vi.fn>, token: string) {
  expect(fetcher).toHaveBeenCalledWith('/api/me', expect.objectContaining({ method: 'GET' }))
  const [, init] = fetcher.mock.calls.find(([path]) => path === '/api/me') ?? []
  expect(init).toBeDefined()
  expect((init?.headers as Headers).get('Authorization')).toBe(`Bearer ${token}`)
}

describe('LoginPage', () => {
  it('shows inline validation and does not send login request when fields are empty', async () => {
    const fetcher = vi.fn(async () => new Response(JSON.stringify({ code: 'UNAUTHENTICATED' }), { status: 401 }))
    renderLogin(fetcher as typeof fetch)

    await userEvent.click(screen.getByRole('button', { name: '登录' }))

    expect(await screen.findByText('请输入用户名。')).toBeInTheDocument()
    expect(screen.getByText('请输入密码。')).toBeInTheDocument()
    expect(fetcher).toHaveBeenCalledTimes(1)
    expect(fetcher).toHaveBeenCalledWith('/api/me', expect.anything())
  })

  it('submits credentials, stores token, and navigates to protected placeholder', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ code: 'UNAUTHENTICATED' }), { status: 401 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ token: 'jwt-token', user: { id: '1', username: 'demo' } }), { status: 200 }))
    renderLogin(fetcher as typeof fetch)

    await userEvent.type(screen.getByLabelText('用户名'), 'demo')
    await userEvent.type(screen.getByLabelText('密码'), 'password')
    await userEvent.click(screen.getByRole('button', { name: '登录' }))

    expect(await screen.findByText('Hello from protected route')).toBeInTheDocument()
    expect(window.localStorage.getItem('mutica.auth.token')).toBe('jwt-token')
    await waitFor(() => expect(fetcher).toHaveBeenCalledWith('/api/login', expect.objectContaining({ method: 'POST' })))
  })

  it('renders only a Chinese failure message and not backend code', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ code: 'UNAUTHENTICATED' }), { status: 401 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ code: 'INVALID_CREDENTIALS', message: 'INVALID_CREDENTIALS' }), { status: 401 }))
    renderLogin(fetcher as typeof fetch)

    await userEvent.type(screen.getByLabelText('用户名'), 'demo')
    await userEvent.type(screen.getByLabelText('密码'), 'wrong')
    await userEvent.click(screen.getByRole('button', { name: '登录' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('用户名或密码不正确，请重试。')
    expect(screen.queryByText('INVALID_CREDENTIALS')).not.toBeInTheDocument()
  })

  it('redirects an unauthenticated deep link to the login page and clears missing-session token', async () => {
    window.localStorage.setItem('mutica.auth.token', 'stale-token')
    const fetcher = vi.fn(async () => new Response(JSON.stringify({ code: 'UNAUTHENTICATED' }), { status: 401 }))

    renderAuthRoutes(fetcher as typeof fetch, '/app')

    expect(await screen.findByRole('heading', { name: '登录' })).toBeInTheDocument()
    expect(screen.queryByText('Hello from protected route')).not.toBeInTheDocument()
    expect(window.localStorage.getItem('mutica.auth.token')).toBeNull()
    expectMeRequestWithBearer(fetcher, 'stale-token')
  })

  it('restores a refreshed protected route from /api/me when a stored token is valid', async () => {
    window.localStorage.setItem('mutica.auth.token', 'valid-token')
    const fetcher = vi.fn(async () => new Response(JSON.stringify({ id: '1', username: 'demo' }), { status: 200 }))

    renderAuthRoutes(fetcher as typeof fetch, '/app')

    expect(await screen.findByText('Hello from protected route')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: '登录' })).not.toBeInTheDocument()
    expect(window.localStorage.getItem('mutica.auth.token')).toBe('valid-token')
    expectMeRequestWithBearer(fetcher, 'valid-token')
  })

  it('clears a stale token and shows login when /api/me returns 401 on startup', async () => {
    window.localStorage.setItem('mutica.auth.token', 'expired-token')
    const fetcher = vi.fn(async () => new Response(JSON.stringify({ code: 'UNAUTHENTICATED' }), { status: 401 }))

    renderAuthRoutes(fetcher as typeof fetch, '/app')

    expect(await screen.findByRole('heading', { name: '登录' })).toBeInTheDocument()
    expect(window.localStorage.getItem('mutica.auth.token')).toBeNull()
    expectMeRequestWithBearer(fetcher, 'expired-token')
  })
})
