import { defaultOptions } from "./defaults";
import type {
  BoardOptions,
  PartialBoardOptions,
  PersonalSettings,
  Priority,
  Settings,
  Ticket,
} from "./types";

const priorityRank: Record<Priority, number> = { high: 0, normal: 1, low: 2 };

/** High priority first, and the oldest first within a priority. */
export function sortTickets(tickets: Ticket[]): Ticket[] {
  return tickets.toSorted(
    (a, b) =>
      priorityRank[a.priority] - priorityRank[b.priority] ||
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

/** The caller's options, with the defaults for any they left out. */
export function fillOptions(options: PartialBoardOptions): BoardOptions {
  const { columns } = options;

  return {
    heading: options.heading ?? defaultOptions.heading,
    topCount: options.topCount ?? defaultOptions.topCount,
    columns: {
      id: columns?.id ?? defaultOptions.columns.id,
      openedOn: columns?.openedOn ?? defaultOptions.columns.openedOn,
      checklist: columns?.checklist ?? defaultOptions.columns.checklist,
    },
  };
}

/** A person's settings over the team's. Labels are the team's, then theirs. */
export function mergeSettings(
  team: Settings,
  personal: PersonalSettings
): Settings {
  const { notifications } = personal;
  const quietHours = notifications?.quietHours;

  return {
    language: personal.language ?? team.language,
    notifications: {
      email: notifications?.email ?? team.notifications.email,
      sms: notifications?.sms ?? team.notifications.sms,
      quietHours: {
        from: quietHours?.from ?? team.notifications.quietHours.from,
        to: quietHours?.to ?? team.notifications.quietHours.to,
      },
    },
    labels: [...new Set([...team.labels, ...(personal.labels ?? [])])],
  };
}
