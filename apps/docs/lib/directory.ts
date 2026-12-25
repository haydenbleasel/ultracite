// What the cards on /agents and /editors need to know about an entry.
export interface DirectoryCard {
  id: string;
  /** Whether the entry has a landing page to link to. */
  landing: boolean;
  logo: string;
  maker?: string;
  name: string;
  /** Copy with `backticks` for inline code. */
  tagline?: string;
}

/** Which directory a card is in: its URL segment and the CLI flag. */
export type DirectoryKind = "agents" | "editors";
