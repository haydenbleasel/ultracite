// Stub: the two bundled packages the copied file loads.
declare module 'next/dist/compiled/content-type' {
  export function parse(header: string): {
    type: string
    parameters: Record<string, string>
  }
}

declare module 'next/dist/compiled/raw-body' {
  import type { Readable } from 'stream'

  function getRawBody(
    stream: Readable,
    options: { encoding?: string | null; limit?: number | string | null }
  ): Promise<string>
  export = getRawBody
}
