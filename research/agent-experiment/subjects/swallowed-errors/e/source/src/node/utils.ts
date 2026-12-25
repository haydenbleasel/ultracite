// Stub: the two functions the copied file imports; generateCodeFrame is cut down.

const directRequestRE = /(\?|&)direct=?(?:&|$)/
const trailingSeparatorRE = /[?&]$/

export function removeDirectQuery(url: string): string {
  return url.replace(directRequestRE, '$1').replace(trailingSeparatorRE, '')
}

/** The source line at `start`, with a caret under its column. */
export function generateCodeFrame(
  source: string,
  start: { line: number; column: number },
): string {
  const line = source.split(/\r?\n/)[start.line - 1] ?? ''
  return `${start.line}  |  ${line}\n   |  ${' '.repeat(start.column)}^`
}
