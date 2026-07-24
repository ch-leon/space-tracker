import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { AVATAR_OPTIONS } from './avatars'

describe('AVATAR_OPTIONS', () => {
  it('uses the approved project asset for the stable robot avatar ID', () => {
    expect(AVATAR_OPTIONS.find(({ id }) => id === 'robot')).toEqual({
      id: 'robot',
      src: '/assets/avatars/space-robot-v1-bc0bcc6000ab.png',
    })
  })

  it('keeps the approved robot asset bytes at the final-hash public path', () => {
    const asset = readFileSync(
      resolve(process.cwd(), 'public/assets/avatars/space-robot-v1-bc0bcc6000ab.png'),
    )

    expect(createHash('sha256').update(asset).digest('hex')).toBe(
      'bc0bcc6000ab92fbc2cec3335354a6bd79740a7fd02366d4e20aca64c795d826',
    )
  })
})
