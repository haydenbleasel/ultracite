import { describe, expect, test } from 'bun:test'

import { getImgProps } from './get-img-props'
import defaultLoader from './image-loader'
import type { ImageProps } from './image-types'

const render = (props: Partial<ImageProps>) =>
  getImgProps({ src: '/photo.jpg', alt: 'A photo', ...props }, { defaultLoader })

const photo = {
  src: '/_next/static/media/photo.jpg',
  width: 1200,
  height: 800,
  blurDataURL: 'data:image/jpeg;base64,AAAA',
}

describe('getImgProps', () => {
  test('makes a 1x and a 2x source for a fixed width', () => {
    const { props } = render({ width: 100, height: 50 })
    expect(props.src).toBe('/_next/image?url=%2Fphoto.jpg&w=256&q=75')
    expect(props.srcSet).toBe(
      '/_next/image?url=%2Fphoto.jpg&w=128&q=75 1x, /_next/image?url=%2Fphoto.jpg&w=256&q=75 2x'
    )
    expect(props.loading).toBe('lazy')
  })

  test('takes the size from a static import', () => {
    const { props } = render({ src: photo })
    expect(props.width).toBe(1200)
    expect(props.height).toBe(800)
  })

  test('works out the height from the width of a static import', () => {
    expect(render({ src: photo, width: 600 }).props.height).toBe(400)
  })

  test('fills its parent', () => {
    const { props } = render({ fill: true })
    expect(props.style).toMatchObject({ position: 'absolute', width: '100%' })
    expect(props.sizes).toBe('100vw')
  })

  test('uses a loader when there is one', () => {
    const { props } = render({
      width: 100,
      height: 50,
      loader: ({ src, width }) => `https://cdn.example.com${src}?w=${width}`,
    })
    expect(props.src).toBe('https://cdn.example.com/photo.jpg?w=256')
  })

  test('asks for a width', () => {
    expect(() => render({ height: 50 })).toThrow(
      'Image with src "/photo.jpg" is missing required "width" property.'
    )
  })
})
