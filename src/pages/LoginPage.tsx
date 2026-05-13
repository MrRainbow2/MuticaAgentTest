import { FormEvent, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { getLoginErrorMessage } from '../auth/authErrors'
import { useAuth } from '../auth/AuthContext'

interface FormErrors {
  username?: string
  password?: string
}

const REQUIRED_USERNAME = '请输入用户名。'
const REQUIRED_PASSWORD = '请输入密码。'

export function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<FormErrors>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const nextErrors = validateForm(username, password)
    setErrors(nextErrors)
    setSubmitError(null)

    if (Object.keys(nextErrors).length > 0) {
      return
    }

    setIsSubmitting(true)
    try {
      await login({ username, password })
      const redirectTo = getRedirectPath(location.state)
      navigate(redirectTo, { replace: true })
    } catch (error) {
      setSubmitError(getLoginErrorMessage(error))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="auth-shell">
      <section className="login-card" aria-labelledby="login-title">
        <h1 id="login-title">登录</h1>
        <p className="login-subtitle">请输入用户名和密码继续。</p>
        <form onSubmit={handleSubmit} noValidate>
          <label htmlFor="username">用户名</label>
          <input
            id="username"
            name="username"
            autoComplete="username"
            value={username}
            aria-invalid={Boolean(errors.username)}
            aria-describedby={errors.username ? 'username-error' : undefined}
            onChange={event => setUsername(event.target.value)}
          />
          {errors.username && <p id="username-error" className="field-error">{errors.username}</p>}

          <label htmlFor="password">密码</label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            value={password}
            aria-invalid={Boolean(errors.password)}
            aria-describedby={errors.password ? 'password-error' : undefined}
            onChange={event => setPassword(event.target.value)}
          />
          {errors.password && <p id="password-error" className="field-error">{errors.password}</p>}

          {submitError && <p role="alert" className="submit-error">{submitError}</p>}

          <button type="submit" disabled={isSubmitting}>
            {isSubmitting ? '登录中…' : '登录'}
          </button>
        </form>
      </section>
    </main>
  )
}

function validateForm(username: string, password: string): FormErrors {
  return {
    ...(username.trim() ? {} : { username: REQUIRED_USERNAME }),
    ...(password ? {} : { password: REQUIRED_PASSWORD }),
  }
}

function getRedirectPath(state: unknown): string {
  if (
    typeof state === 'object' &&
    state !== null &&
    'from' in state &&
    typeof state.from === 'object' &&
    state.from !== null &&
    'pathname' in state.from &&
    typeof state.from.pathname === 'string'
  ) {
    return state.from.pathname
  }

  return '/app'
}
