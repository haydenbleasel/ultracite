// Stub: the response of the integrations query.
type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

export type IntegrationsData = {
  id: string;
  integration: { name: string };
  metadata: JsonValue;
  organization: { slug: string };
}[];
