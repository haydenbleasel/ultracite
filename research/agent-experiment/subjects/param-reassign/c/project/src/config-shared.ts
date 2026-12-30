export interface ExperimentalConfig {
  prerenderEarlyExit?: boolean;
  /**
   * Caches subsets of a route, seeded from actual navigations, so subsequent
   * navigations to the same or similar pages can be served instantly. Requires
   * Cache Components.
   */
  cachedNavigations?: boolean;
  strictRouteTypes?: boolean;
  serverMinification?: boolean;
  serverSourceMaps?: boolean;
  allowDevelopmentBuild?: true;
}

export interface NextConfig {
  basePath?: string;
  distDir?: string;
  trailingSlash?: boolean;
  /**
   * @see [Cache Components documentation](https://nextjs.org/docs/app/api-reference/config/next-config-js/cacheComponents)
   */
  cacheComponents?: boolean;
  experimental?: ExperimentalConfig;
}

export type NextConfigComplete = Required<NextConfig>;

export const defaultConfig: NextConfigComplete = {
  basePath: "",
  distDir: ".next",
  trailingSlash: false,
  cacheComponents: false,
  experimental: {
    prerenderEarlyExit: true,
    serverMinification: true,
    serverSourceMaps: false,
    cachedNavigations: false,
    strictRouteTypes: false,
    allowDevelopmentBuild: undefined,
  },
};
