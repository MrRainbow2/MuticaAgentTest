import { beforeEach, describe, expect, it } from 'vitest'
import { tokenStorage } from './tokenStorage'

describe('tokenStorage', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('sets, gets, and clears the token', () => {
    expect(tokenStorage.get()).toBeNull()

    tokenStorage.set('jwt-token')
    expect(tokenStorage.get()).toBe('jwt-token')

    tokenStorage.clear()
    expect(tokenStorage.get()).toBeNull()
  })
})
