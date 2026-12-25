// Stub: the one type the copied file imports from Vite.
declare module 'vite' {
	export namespace Rolldown {
		interface PluginContext {
			emitFile(file: { type: 'asset'; name?: string; source?: string | Uint8Array }): string;
		}
	}
}
