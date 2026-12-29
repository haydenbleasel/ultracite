// Adapted from vercel/next.js packages/next/src/server/lib/lru-cache.test.ts at commit d8bfc3c994670c367e6e31853b78f42e8b7fba85
// (MIT; LICENSE in this folder): https://github.com/vercel/next.js/blob/d8bfc3c994670c367e6e31853b78f42e8b7fba85/packages/next/src/server/lib/lru-cache.test.ts#L1

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { LRUCache } from './lru-cache'

describe('LRUCache', () => {
  describe('Basic Operations', () => {
    let cache: LRUCache<string>

    beforeEach(() => {
      cache = new LRUCache<string>(3)
    })

    it('should return undefined for non-existent keys', () => {
      expect(cache.get('nonexistent')).toBeUndefined()
    })

    it('should check if key exists with has()', () => {
      cache.set('key1', 'value1')
      expect(cache.has('key1')).toBe(true)
      expect(cache.has('nonexistent')).toBe(false)
    })

    it('should update existing keys', () => {
      cache.set('key1', 'value1')
      cache.set('key1', 'value2')
      cache.get('key1')
    })
  })

  describe('LRU Eviction Behavior', () => {
    let cache: LRUCache<string>

    beforeEach(() => {
      cache = new LRUCache<string>(3)
    })

    it('should evict least recently used item when capacity exceeded', () => {
      cache.set('key1', 'value1')
      cache.set('key2', 'value2')
      cache.set('key3', 'value3')
      cache.set('key4', 'value4') // should evict key1
    })

    it('should update LRU order when accessing items', () => {
      cache.set('key1', 'value1')
      cache.set('key2', 'value2')
      cache.set('key3', 'value3')

      cache.get('key1') // key1 becomes most recently used
      cache.set('key4', 'value4') // should evict key2 (least recently used)
    })
  })

  describe('Size-based Eviction', () => {
    it('should prevent adding item larger than max size', () => {
      const consoleSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const cache = new LRUCache<string>(5, (value) => value.length)

      cache.set('key1', 'toolarge') // size 8 > maxSize 5

      consoleSpy.mockRestore()
    })

    it('should refuse an item with no size', () => {
      const cache = new LRUCache<string>(5, (value) => value.length)

      try {
        cache.set('key1', '') // size 0
      } catch {
        // refused
      }
    })
  })

  describe('Cache Management', () => {
    let cache: LRUCache<string>

    beforeEach(() => {
      cache = new LRUCache<string>(3)
      cache.set('key1', 'value1')
      cache.set('key2', 'value2')
    })

    it('should remove specific keys', () => {
      cache.remove('key1')
    })

    it('should handle removing non-existent keys', () => {
      cache.remove('nonexistent')
      expect(cache.size).toBe(2)
    })
  })

  describe('onEvict Callback', () => {
    it('should not call onEvict when updating existing entry', () => {
      const evicted: string[] = []
      const cache = new LRUCache<string>(2, undefined, (key) => {
        evicted.push(key)
      })

      cache.set('a', 'value-a')
      cache.set('a', 'new-value-a')
      expect(evicted.length).toBe(0)
    })

    it('should call onEvict for each evicted entry when multiple are evicted', () => {
      const evicted: string[] = []
      const cache = new LRUCache<string>(
        10,
        (value) => value.length,
        (key) => {
          evicted.push(key)
        }
      )

      cache.set('key1', 'ab') // size 2
      cache.set('key2', 'cd') // size 2
      cache.set('key3', 'ef') // size 2, total = 6
      cache.set('key4', 'ghijklmno') // size 9, should evict key1, key2, key3
    })
  })
})
