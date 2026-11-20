import { describe, expect, it } from 'vitest'
import { hashPin, verifyPin } from './pin'

describe('pin KDF (BAK-340)', () => {
  it('hashes and verifies with a salt', async () => {
    const { hash, salt } = await hashPin('1234')
    expect(hash).toBeTruthy()
    expect(salt).toBeTruthy()
    expect(await verifyPin('1234', hash, salt)).toBe(true)
    expect(await verifyPin('0000', hash, salt)).toBe(false)
  })

  it('is stable for the same salt', async () => {
    const first = await hashPin('9999')
    const second = await hashPin('9999', first.salt)
    expect(second.hash).toBe(first.hash)
    expect(second.salt).toBe(first.salt)
  })
})
