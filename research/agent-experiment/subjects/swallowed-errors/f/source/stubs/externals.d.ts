// Stub: the two Cloudflare Workers types Hono uses, from @cloudflare/workers-types.
interface ExecutionContext {
  passThroughOnException(): void
  waitUntil(promise: Promise<unknown>): void
}
declare class FetchEvent extends Event {
  readonly request: Request
  passThroughOnException(): void
  respondWith(promise: Response | Promise<Response>): void
  waitUntil(promise: Promise<unknown>): void
}
