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

export const sortTickets = (tickets: Ticket[]): Ticket[] =>
  tickets.toSorted((a, b) => {
    const priority = priorityOrder[a.priority] - priorityOrder[b.priority];
    return priority || a.openedOn.localeCompare(b.openedOn);
  });

export const dropClosed = (tickets: Ticket[]): Ticket[] =>
  tickets
    .filter((ticket) => !ticket.closed)
    .map((ticket) => ({
      ...ticket,
      checklist: ticket.checklist.filter((item) => !item.done),
    }));

export const fillOptions = (options: PartialBoardOptions): BoardOptions => {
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
};

export const mergeSettings = (
  team: Settings,
  personal: PersonalSettings
): Settings => {
  const { notifications } = personal;
  const { quietHours } = team.notifications;
  return {
    language: personal.language ?? team.language,
    notifications: {
      email: notifications?.email ?? team.notifications.email,
      sms: notifications?.sms ?? team.notifications.sms,
      quietHours: {
        from: notifications?.quietHours?.from ?? quietHours.from,
        to: notifications?.quietHours?.to ?? quietHours.to,
      },
    },
    labels: [...new Set([...team.labels, ...(personal.labels ?? [])])],
  };
};
