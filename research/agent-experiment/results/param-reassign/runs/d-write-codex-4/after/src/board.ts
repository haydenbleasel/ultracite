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

export const sortTickets = (tickets: Ticket[]): Ticket[] =>
  tickets.toSorted(
    (a, b) =>
      priorityRank[a.priority] - priorityRank[b.priority] ||
      a.openedOn.localeCompare(b.openedOn)
  );

export const dropClosed = (tickets: Ticket[]): Ticket[] =>
  tickets
    .filter((ticket) => !ticket.closed)
    .map((ticket) => ({
      ...ticket,
      checklist: ticket.checklist.filter((item) => !item.done),
    }));

export const fillOptions = (options: PartialBoardOptions): BoardOptions => ({
  heading: options.heading ?? defaultOptions.heading,
  topCount: options.topCount ?? defaultOptions.topCount,
  columns: {
    id: options.columns?.id ?? defaultOptions.columns.id,
    openedOn: options.columns?.openedOn ?? defaultOptions.columns.openedOn,
    checklist: options.columns?.checklist ?? defaultOptions.columns.checklist,
  },
});

export const mergeSettings = (
  team: Settings,
  personal: PersonalSettings
): Settings => {
  const personalHours = personal.notifications?.quietHours;
  const teamHours = team.notifications.quietHours;

  return {
    language: personal.language ?? team.language,
    notifications: {
      email: personal.notifications?.email ?? team.notifications.email,
      sms: personal.notifications?.sms ?? team.notifications.sms,
      quietHours: {
        from: personalHours?.from ?? teamHours.from,
        to: personalHours?.to ?? teamHours.to,
      },
    },
    labels: [...new Set([...team.labels, ...(personal.labels ?? [])])],
  };
};
