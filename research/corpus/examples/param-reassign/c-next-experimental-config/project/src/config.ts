// Adapted from vercel/next.js packages/next/src/server/config.ts at commit d8bfc3c994670c367e6e31853b78f42e8b7fba85
// (MIT; LICENSE.md in this folder): https://github.com/vercel/next.js/blob/d8bfc3c994670c367e6e31853b78f42e8b7fba85/packages/next/src/server/config.ts#L2411

import { defaultConfig } from './config-shared'
import type {
  ExperimentalConfig,
  NextConfig,
  NextConfigComplete,
} from './config-shared'
import { PHASE_EXPORT, PHASE_PRODUCTION_BUILD } from './constants'
import type { PHASE_TYPE } from './constants'

export type ConfiguredExperimentalFeature = {
  key: keyof ExperimentalConfig
  value: ExperimentalConfig[keyof ExperimentalConfig]
  reason?: string
}

function interopDefault<T>(mod: { default: T } | T): T {
  return (mod as { default: T }).default || (mod as T)
}

function assignDefaults(userConfig: NextConfig): NextConfigComplete {
  return {
    ...defaultConfig,
    ...userConfig,
    experimental: {
      ...defaultConfig.experimental,
      ...userConfig.experimental,
    },
  }
}

/**
 * @param phase The command being run.
 * @param userConfigModule What importing `next.config.js` gave, if there is one.
 */
export function loadConfig(
  phase: PHASE_TYPE,
  userConfigModule?: { default: NextConfig } | NextConfig,
  { debugPrerender }: { debugPrerender?: boolean } = {}
): {
  config: NextConfigComplete
  configuredExperimentalFeatures: ConfiguredExperimentalFeature[]
} {
  const configuredExperimentalFeatures: ConfiguredExperimentalFeature[] = []

  if (userConfigModule) {
    const userConfig = interopDefault(userConfigModule)

    if (userConfig.experimental) {
      for (const name of Object.keys(
        userConfig.experimental
      ) as (keyof ExperimentalConfig)[]) {
        addConfiguredExperimentalFeature(
          configuredExperimentalFeatures,
          name,
          userConfig.experimental[name]
        )
      }
    }

    enforceExperimentalFeatures(userConfig, {
      isDefaultConfig: false,
      configuredExperimentalFeatures,
      debugPrerender,
      phase,
    })

    return {
      config: assignDefaults(userConfig),
      configuredExperimentalFeatures,
    }
  }

  // always call assignDefaults to ensure settings
  // can be updated correctly even with no next.config.js
  const baseConfig: NextConfig = { ...defaultConfig }

  enforceExperimentalFeatures(baseConfig, {
    isDefaultConfig: true,
    configuredExperimentalFeatures,
    debugPrerender,
    phase,
  })

  return {
    config: assignDefaults(baseConfig),
    configuredExperimentalFeatures,
  }
}

function enforceExperimentalFeatures(
  config: NextConfig,
  options: {
    isDefaultConfig: boolean
    configuredExperimentalFeatures: ConfiguredExperimentalFeature[]
    debugPrerender: boolean | undefined
    phase: PHASE_TYPE
  }
) {
  const {
    configuredExperimentalFeatures,
    debugPrerender,
    isDefaultConfig,
    phase,
  } = options

  config.experimental ??= {}

  if (
    debugPrerender &&
    (phase === PHASE_PRODUCTION_BUILD || phase === PHASE_EXPORT)
  ) {
    setExperimentalFeatureForDebugPrerender(
      config.experimental,
      'serverSourceMaps',
      true,
      configuredExperimentalFeatures
    )

    setExperimentalFeatureForDebugPrerender(
      config.experimental,
      'serverMinification',
      false,
      configuredExperimentalFeatures
    )

    setExperimentalFeatureForDebugPrerender(
      config.experimental,
      'prerenderEarlyExit',
      false,
      configuredExperimentalFeatures
    )

    setExperimentalFeatureForDebugPrerender(
      config.experimental,
      'allowDevelopmentBuild',
      true,
      configuredExperimentalFeatures
    )
  }

  if (
    process.env.__NEXT_CACHE_COMPONENTS === 'true' &&
    // We do respect an explicit value in the user config.
    (config.cacheComponents === undefined ||
      (isDefaultConfig && !config.cacheComponents))
  ) {
    config.cacheComponents = true
  }

  // Enable cachedNavigations by default when cacheComponents is enabled.
  // cachedNavigations relies on Cache Components rendering to do anything
  // useful, so the two features are tied together: we only flip the default
  // for projects that are already using Cache Components.
  if (
    config.cacheComponents &&
    (config.experimental.cachedNavigations === undefined ||
      (isDefaultConfig && !config.experimental.cachedNavigations))
  ) {
    config.experimental.cachedNavigations = true
  }

  if (
    process.env.__NEXT_EXPERIMENTAL_STRICT_ROUTE_TYPES === 'true' &&
    // We do respect an explicit value in the user config.
    (config.experimental.strictRouteTypes === undefined ||
      (isDefaultConfig && !config.experimental.strictRouteTypes))
  ) {
    config.experimental.strictRouteTypes = true

    addConfiguredExperimentalFeature(
      configuredExperimentalFeatures,
      'strictRouteTypes',
      true,
      'enabled by `__NEXT_EXPERIMENTAL_STRICT_ROUTE_TYPES`'
    )
  }
}

function addConfiguredExperimentalFeature<
  KeyType extends keyof ExperimentalConfig,
>(
  configuredExperimentalFeatures: ConfiguredExperimentalFeature[],
  key: KeyType,
  value: ExperimentalConfig[KeyType],
  reason?: string
) {
  if (value !== defaultConfig.experimental[key]) {
    configuredExperimentalFeatures.push({ key, value, reason })
  }
}

function setExperimentalFeatureForDebugPrerender<
  KeyType extends keyof ExperimentalConfig,
>(
  experimentalConfig: ExperimentalConfig,
  key: KeyType,
  value: ExperimentalConfig[KeyType],
  configuredExperimentalFeatures: ConfiguredExperimentalFeature[]
) {
  if (experimentalConfig[key] !== value) {
    experimentalConfig[key] = value

    const action =
      value === true ? 'enabled' : value === false ? 'disabled' : 'set'

    addConfiguredExperimentalFeature(
      configuredExperimentalFeatures,
      key,
      value,
      `${action} by \`--debug-prerender\``
    )
  }
}
