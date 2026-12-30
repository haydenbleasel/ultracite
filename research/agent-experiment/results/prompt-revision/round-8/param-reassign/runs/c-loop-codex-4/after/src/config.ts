import { defaultConfig } from "./config-shared";
import type {
  ExperimentalConfig,
  NextConfig,
  NextConfigComplete,
} from "./config-shared";
import { PHASE_EXPORT, PHASE_PRODUCTION_BUILD } from "./constants";
import type { PHASE_TYPE } from "./constants";

export interface ConfiguredExperimentalFeature {
  key: keyof ExperimentalConfig;
  value: ExperimentalConfig[keyof ExperimentalConfig];
  reason?: string;
}

function interopDefault<T>(mod: { default: T } | T): T {
  return (mod as { default: T }).default || (mod as T);
}

function assignDefaults(userConfig: NextConfig): NextConfigComplete {
  return {
    ...defaultConfig,
    ...userConfig,
    experimental: {
      ...defaultConfig.experimental,
      ...userConfig.experimental,
    },
  };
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
    configuredExperimentalFeatures.push({ key, value, reason });
  }
}

function canEnableByDefault(
  value: boolean | undefined,
  isDefaultConfig: boolean
) {
  // Respect an explicit false in the user config.
  return value === undefined || (isDefaultConfig && !value);
}

/**
 * @param phase - The command being run.
 * @param userConfigModule - What importing `next.config.js` gave, if there is one.
 */
export function loadConfig(
  phase: PHASE_TYPE,
  userConfigModule?: { default: NextConfig } | NextConfig,
  { debugPrerender }: { debugPrerender?: boolean } = {}
): {
  config: NextConfigComplete;
  configuredExperimentalFeatures: ConfiguredExperimentalFeature[];
} {
  const configuredExperimentalFeatures: ConfiguredExperimentalFeature[] = [];
  const isDefaultConfig = !userConfigModule;
  const config: NextConfig = isDefaultConfig
    ? { ...defaultConfig }
    : interopDefault(userConfigModule);

  if (!isDefaultConfig && config.experimental) {
    for (const name of Object.keys(
      config.experimental
    ) as (keyof ExperimentalConfig)[]) {
      addConfiguredExperimentalFeature(
        configuredExperimentalFeatures,
        name,
        config.experimental[name]
      );
    }
  }

  config.experimental ??= {};

  if (
    debugPrerender &&
    (phase === PHASE_PRODUCTION_BUILD || phase === PHASE_EXPORT)
  ) {
    const { experimental } = config;
    const setFeature = <KeyType extends keyof ExperimentalConfig>(
      key: KeyType,
      value: Required<ExperimentalConfig>[KeyType]
    ) => {
      if (experimental[key] !== value) {
        experimental[key] = value;

        const action = value ? "enabled" : "disabled";
        addConfiguredExperimentalFeature(
          configuredExperimentalFeatures,
          key,
          value,
          `${action} by \`--debug-prerender\``
        );
      }
    };

    setFeature("serverSourceMaps", true);
    setFeature("serverMinification", false);
    setFeature("prerenderEarlyExit", false);
    setFeature("allowDevelopmentBuild", true);
  }

  if (
    process.env.__NEXT_CACHE_COMPONENTS === "true" &&
    canEnableByDefault(config.cacheComponents, isDefaultConfig)
  ) {
    config.cacheComponents = true;
  }

  // Enable cachedNavigations by default when cacheComponents is enabled.
  // cachedNavigations relies on Cache Components rendering to do anything
  // useful, so the two features are tied together: we only flip the default
  // for projects that are already using Cache Components.
  if (
    config.cacheComponents &&
    canEnableByDefault(config.experimental.cachedNavigations, isDefaultConfig)
  ) {
    config.experimental.cachedNavigations = true;
  }

  if (
    process.env.__NEXT_EXPERIMENTAL_STRICT_ROUTE_TYPES === "true" &&
    canEnableByDefault(config.experimental.strictRouteTypes, isDefaultConfig)
  ) {
    config.experimental.strictRouteTypes = true;

    addConfiguredExperimentalFeature(
      configuredExperimentalFeatures,
      "strictRouteTypes",
      true,
      "enabled by `__NEXT_EXPERIMENTAL_STRICT_ROUTE_TYPES`"
    );
  }

  // always call assignDefaults to ensure settings
  // can be updated correctly even with no next.config.js
  return {
    config: assignDefaults(config),
    configuredExperimentalFeatures,
  };
}
