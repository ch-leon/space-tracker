import { describe, expect, it } from 'vitest'
import { AVATAR_OPTIONS } from './avatars'

describe('AVATAR_OPTIONS', () => {
  it('uses the approved project asset for the stable robot avatar ID', () => {
    expect(AVATAR_OPTIONS.find(({ id }) => id === 'robot')).toEqual({
      id: 'robot',
      src: '/assets/avatars/space-robot-v1-5263db70143c.png',
    })
  })
})
