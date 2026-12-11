import { afterEach, describe, expect, it, vi } from 'vitest'
import { inspectImage } from './backgroundRemoval'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('inspectImage', () => {
  it('falls back to an image element when createImageBitmap cannot decode a camera file', async () => {
    vi.stubGlobal('createImageBitmap', vi.fn().mockRejectedValue(new Error('decode failed')))

    const createObjectURL = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:camera-image')
    const revokeObjectURL = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})

    class MockImage {
      naturalWidth = 1920
      naturalHeight = 1080
      onload: ((event: Event) => void) | null = null
      onerror: ((event: Event) => void) | null = null
      private source = ''

      set src(value: string) {
        this.source = value
        if (value) queueMicrotask(() => this.onload?.(new Event('load')))
      }

      get src() {
        return this.source
      }

      removeAttribute(name: string) {
        if (name === 'src') this.source = ''
      }
    }

    vi.stubGlobal('Image', MockImage)

    const file = new File([Uint8Array.of(0xff, 0xd8, 0xff)], 'camera.jpg', {
      type: 'image/jpeg',
    })
    const inspected = await inspectImage(file)

    expect(inspected).toMatchObject({
      file,
      width: 1920,
      height: 1080,
      format: 'jpeg',
    })
    expect(createObjectURL).toHaveBeenCalledWith(file)
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:camera-image')
  })
})
