import { describe, expect, test } from 'bun:test'

import { loadConfig } from './config'
import {
  PHASE_DEVELOPMENT_SERVER,
  PHASE_PRODUCTION_BUILD,
  PHASE_PRODUCTION_SERVER,
} from './constants'

describe('loadConfig', () => {
  test('uses the defaults when there is no next.config.js', () => {
    const { config, configuredExperimentalFeatures } = loadConfig(
      PHASE_PRODUCTION_SERVER
    )
    expect(config.distDir).toBe('.next')
    expect(config.experimental.serverMinification).toBe(true)
    expect(configuredExperimentalFeatures).toEqual([])
  })

  test('puts the options from next.config.js over the defaults', () => {
    const { config } = loadConfig(PHASE_PRODUCTION_SERVER, {
      default: { basePath: '/docs', experimental: { strictRouteTypes: true } },
    })
    expect(config.basePath).toBe('/docs')
    expect(config.trailingSlash).toBe(false)
    expect(config.experimental.strictRouteTypes).toBe(true)
    expect(config.experimental.prerenderEarlyExit).toBe(true)
  })

  test('lists the experimental features that differ from the defaults', () => {
    const { configuredExperimentalFeatures } = loadConfig(
      PHASE_DEVELOPMENT_SERVER,
      { experimental: { serverMinification: true, serverSourceMaps: true } }
    )
    expect(configuredExperimentalFeatures).toEqual([
      { key: 'serverSourceMaps', value: true, reason: undefined },
    ])
  })

  test('turns on what --debug-prerender needs', () => {
    const { config, configuredExperimentalFeatures } = loadConfig(
      PHASE_PRODUCTION_BUILD,
      { basePath: '/docs' },
      { debugPrerender: true }
    )
    expect(config.experimental).toMatchObject({
      serverSourceMaps: true,
      serverMinification: false,
      prerenderEarlyExit: false,
      allowDevelopmentBuild: true,
    })
    expect(configuredExperimentalFeatures).toHaveLength(4)
    expect(configuredExperimentalFeatures[0].reason).toBe(
      'enabled by `--debug-prerender`'
    )
  })

  test('leaves --debug-prerender out of the dev server', () => {
    const { config } = loadConfig(
      PHASE_DEVELOPMENT_SERVER,
      { basePath: '/docs' },
      { debugPrerender: true }
    )
    expect(config.experimental.serverMinification).toBe(true)
  })

  test('turns on cached navigations with Cache Components', () => {
    const { config } = loadConfig(PHASE_PRODUCTION_SERVER, {
      cacheComponents: true,
    })
    expect(config.experimental.cachedNavigations).toBe(true)
  })
})
