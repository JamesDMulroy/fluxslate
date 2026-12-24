import { describe, expect, it, vi } from 'vitest'
import { generateRoomId } from './collabClient'

describe('generateRoomId', () => {
  it('is long and uses crypto', () => {
    const getRandomValues = vi.fn((bytes: Uint8Array) => {
      bytes.fill(42)
      return bytes
    })
    vi.stubGlobal('crypto', { getRandomValues })

    const roomId = generateRoomId()

    expect(roomId.length).toBeGreaterThanOrEqual(22)
    expect(getRandomValues).toHaveBeenCalled()
  })
})
