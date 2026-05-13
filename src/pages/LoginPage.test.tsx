import { describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider } from '../auth/AuthContext'
import { LoginPage } from './LoginPage'
import { ProtectedPlaceholderPage } from './ProtectedPlaceholderPage'
import { RequireAuth } from '../auth/RequireAuth'

function renderLogin(fetcher: typeof fetch) {
  vi.stubGlobal('fetch', fetcher)
  window.localStorage.clear()

  return render(
    <MemoryRouter initialEntries={['/login']}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/app" element={<RequireAuth><ProtectedPlaceholderPage /></RequireAuth>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  )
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
})
