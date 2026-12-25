// Stub: the two types the copied files import from packages/next/src/types.ts, cut down.
import type { ServerResponse } from 'http'

type FileSizeSuffix = 'b' | 'kb' | 'mb' | 'gb'

export type SizeLimit = number | `${number}${FileSizeSuffix}`

export type NextApiResponse = ServerResponse
