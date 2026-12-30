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

export function sortTickets(tickets: Ticket[]): Ticket[] {
  return tickets.toSorted(
    (a, b) =>
      priorityOrder[a.priority] - priorityOrder[b.priority] ||
      a.openedOn.localeCompare(b.openedOn)
  );
}

export function dropClosed(tickets: Ticket[]): Ticket[] {
  return tickets
    .filter((ticket) => !ticket.closed)
    .map((ticket) => ({
      ...ticket,
      checklist: ticket.checklist.filter((item) => !item.done),
    }));
}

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
