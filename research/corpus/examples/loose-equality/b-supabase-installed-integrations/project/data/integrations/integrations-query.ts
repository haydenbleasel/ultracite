// Stub: the response type the copied file names, cut to the fields it reads.
type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue }

export type IntegrationsData = {
  id: string
  integration: { name: string }
  metadata: JsonValue
  organization: { slug: string }
}[]
