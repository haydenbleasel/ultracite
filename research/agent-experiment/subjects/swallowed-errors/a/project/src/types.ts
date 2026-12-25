// Stub: two types from packages/next/src/types.ts.
import type { ServerResponse } from "http";

type FileSizeSuffix = "b" | "kb" | "mb" | "gb";

export type SizeLimit = number | `${number}${FileSizeSuffix}`;

export type NextApiResponse = ServerResponse;
