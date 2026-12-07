// Stubs: the packages the copied files import, each export typed any (a few typed so the copied
// calls with type arguments check), and the globals they read.
declare const process: any;

declare const Buffer: any;

interface ImportMeta {
  hot?: any;
}

declare module "node:async_hooks" {
  export const AsyncLocalStorage: any;
  export type AsyncLocalStorage<A = any, B = any, C = any, D = any> = any;
}

declare module "node:fs" {
  const _default: any;
  export default _default;
}

declare module "node:http" {
  export const IncomingMessage: any;
  export type IncomingMessage<A = any, B = any, C = any, D = any> = any;
  const _default: any;
  namespace _default {
    type IncomingMessage = any;
    type ServerResponse = any;
  }
  export default _default;
}

declare module "virtual:astro:manifest" {
  export const manifest: any;
  export type manifest<A = any, B = any, C = any, D = any> = any;
}

declare module "virtual:astro:routes";

declare module "vite" {
  export interface Plugin {
    [key: string]: any;
    applyToEnvironment?(environment: any): any;
    configResolved?(config: any): any;
    configureServer?(server: ViteDevServer): any;
  }
  export const ResolvedConfig: any;
  export type ResolvedConfig<A = any, B = any, C = any, D = any> = any;
  export interface RunnableDevEnvironment {
    [key: string]: any;
    runner: { import<T = any>(id: string): Promise<T> };
  }
  export interface ViteDevServer {
    [key: string]: any;
    middlewares: {
      [key: string]: any;
      use(fn: (req: any, res: any, next: any) => any): any;
    };
  }
  export const isRunnableDevEnvironment: any;
  export type isRunnableDevEnvironment<
    A = any,
    B = any,
    C = any,
    D = any,
  > = any;
}
