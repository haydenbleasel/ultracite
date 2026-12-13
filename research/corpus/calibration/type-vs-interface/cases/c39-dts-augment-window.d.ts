// A script declaration file that adds a method to Window, the usual way, as an interface.
interface Window {
  analytics: { track(event: string, props?: Record<string, unknown>): void };
}
