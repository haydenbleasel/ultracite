import { defaultOptions } from "./defaults";
import type {
  BoardOptions,
  PartialBoardOptions,
  PersonalSettings,
  Priority,
  Settings,
  Ticket,
} from "./types";

const priorityOrder: Record<Priority, number> = { high: 0, normal: 1, low: 2 };

/** High priority first, and the oldest first within a priority. */
export function sortTickets(tickets: Ticket[]): Ticket[] {
  return tickets.toSorted(
    (a, b) =>
      priorityOrder[a.priority] - priorityOrder[b.priority] ||
      a.openedOn.localeCompare(b.openedOn)
  );
}

/** The open tickets, each with only the checklist items still to do. */
export function dropClosed(tickets: Ticket[]): Ticket[] {
  return tickets
    .filter((ticket) => !ticket.closed)
    .map((ticket) => ({
      ...ticket,
      checklist: ticket.checklist.filter((item) => !item.done),
    }));
}

/** The given options, with `defaultOptions` for any that are missing or undefined. */
export function fillOptions(options: PartialBoardOptions): BoardOptions {
  const { columns } = defaultOptions;

  return {
    heading: options.heading ?? defaultOptions.heading,
    topCount: options.topCount ?? defaultOptions.topCount,
    columns: {
      id: options.columns?.id ?? columns.id,
      openedOn: options.columns?.openedOn ?? columns.openedOn,
      checklist: options.columns?.checklist ?? columns.checklist,
    },
  };
}

/** Personal settings over the team's. Labels are the team's, then the person's own. */
export function mergeSettings(
  team: Settings,
  personal: PersonalSettings
): Settings {
  const { email, sms, quietHours } = personal.notifications ?? {};

  return {
    language: personal.language ?? team.language,
    notifications: {
      email: email ?? team.notifications.email,
      sms: sms ?? team.notifications.sms,
      quietHours: {
        from: quietHours?.from ?? team.notifications.quietHours.from,
        to: quietHours?.to ?? team.notifications.quietHours.to,
      },
    },
    labels: [...new Set([...team.labels, ...(personal.labels ?? [])])],
  };
}
