export const USER_FACING_AUTH_ERROR = '用户名或密码不正确，请重试。'
export const USER_FACING_LOCKED_ERROR = '账号暂时无法登录，请稍后再试。'
export const USER_FACING_NETWORK_ERROR = '网络异常，请稍后重试。'
export const USER_FACING_SESSION_ERROR = '登录状态已失效，请重新登录。'

export type AuthErrorKind = 'invalid_credentials' | 'account_locked' | 'unauthorized' | 'network' | 'unknown'

export class AuthError extends Error {
  constructor(
    readonly kind: AuthErrorKind,
    message: string,
    readonly status?: number,
  ) {
    super(message)
    this.name = 'AuthError'
  }
}

export function getLoginErrorMessage(error: unknown): string {
  if (!(error instanceof AuthError)) {
    return USER_FACING_NETWORK_ERROR
  }

  if (error.kind === 'account_locked') {
    return USER_FACING_LOCKED_ERROR
  }

  if (error.kind === 'network') {
    return USER_FACING_NETWORK_ERROR
  }

  return USER_FACING_AUTH_ERROR
}
