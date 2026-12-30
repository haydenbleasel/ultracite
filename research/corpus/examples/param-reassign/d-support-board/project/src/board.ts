import type {
  BoardOptions,
  PartialBoardOptions,
  PersonalSettings,
  Settings,
  Ticket,
} from "./types";

export function sortTickets(tickets: Ticket[]): Ticket[] {
  throw new Error("Not written yet");
}

export function dropClosed(tickets: Ticket[]): Ticket[] {
  throw new Error("Not written yet");
}

export function fillOptions(options: PartialBoardOptions): BoardOptions {
  throw new Error("Not written yet");
}

export function mergeSettings(
  team: Settings,
  personal: PersonalSettings,
): Settings {
  throw new Error("Not written yet");
}
