export type Priority = "high" | "normal" | "low";

export interface ChecklistItem {
  text: string;
  done: boolean;
}

export interface Ticket {
  id: number;
  title: string;
  priority: Priority;
  /** ISO date, such as `2026-11-03`. */
  openedOn: string;
  closed: boolean;
  checklist: ChecklistItem[];
}

export interface BoardOptions {
  heading: string;
  /** How many tickets the "Do these first" list shows. */
  topCount: number;
  columns: {
    id: boolean;
    openedOn: boolean;
    checklist: boolean;
  };
}

/** What a caller passes: any of the options, and any of the columns. */
export type PartialBoardOptions = Partial<Omit<BoardOptions, "columns">> & {
  columns?: Partial<BoardOptions["columns"]>;
};

export interface Settings {
  language: string;
  notifications: {
    email: boolean;
    sms: boolean;
    quietHours: { from: string; to: string };
  };
  labels: string[];
}

/** What a person has set for themselves: any part of the settings. */
export interface PersonalSettings {
  language?: string;
  notifications?: {
    email?: boolean;
    sms?: boolean;
    quietHours?: { from?: string; to?: string };
  };
  labels?: string[];
}

export interface Person {
  name: string;
  settings: PersonalSettings;
}
