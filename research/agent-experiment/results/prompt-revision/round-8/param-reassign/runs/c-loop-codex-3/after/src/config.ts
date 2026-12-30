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

function getUserConfiguredExperimentalFeatures(
  config: NextConfig,
  isDefaultConfig: boolean
): ConfiguredExperimentalFeature[] {
  const configuredExperimentalFeatures: ConfiguredExperimentalFeature[] = [];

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

  return configuredExperimentalFeatures;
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
  const isDefaultConfig = !userConfigModule;
  const config: NextConfig = userConfigModule
    ? interopDefault(userConfigModule)
    : { ...defaultConfig };
  const configuredExperimentalFeatures = getUserConfiguredExperimentalFeatures(
    config,
    isDefaultConfig
  );

  config.experimental ??= {};

  if (
    debugPrerender &&
    (phase === PHASE_PRODUCTION_BUILD || phase === PHASE_EXPORT)
  ) {
    const { experimental } = config;
    const setFeature = <KeyType extends keyof ExperimentalConfig>(
      key: KeyType,
      value: ExperimentalConfig[KeyType]
    ) => {
      if (experimental[key] !== value) {
        experimental[key] = value;

        const action =
          value === true ? "enabled" : value === false ? "disabled" : "set";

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
    // We do respect an explicit value in the user config.
    (config.cacheComponents === undefined ||
      (isDefaultConfig && !config.cacheComponents))
  ) {
    config.cacheComponents = true;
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
    config.experimental.cachedNavigations = true;
  }

  if (
    process.env.__NEXT_EXPERIMENTAL_STRICT_ROUTE_TYPES === "true" &&
    // We do respect an explicit value in the user config.
    (config.experimental.strictRouteTypes === undefined ||
      (isDefaultConfig && !config.experimental.strictRouteTypes))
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
