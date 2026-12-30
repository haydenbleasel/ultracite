import { dropClosed, fillOptions, mergeSettings, sortTickets } from "./board";
import { teamSettings } from "./defaults";
import { formatTicket } from "./format";

import type { PartialBoardOptions, Person, Settings, Ticket } from "./types";

/** The board as text. `tickets` are in the order they came in. */
export const renderBoard = (
  tickets: Ticket[],
  options: PartialBoardOptions = {},
): string => {
  const { columns, heading, topCount } = fillOptions(options);
  const open = dropClosed(tickets);
  const first = sortTickets(open).slice(0, topCount);
  const closedCount = tickets.filter((ticket) => ticket.closed).length;

  return [
    heading,
    "",
    "Do these first",
    ...first.map((ticket) => formatTicket(ticket, columns)),
    "",
    "In the order they came in",
    ...open.map((ticket) => formatTicket(ticket, columns)),
    "",
    `${open.length} open, ${closedCount} closed`,
  ].join("\n");
};

/** Everyone's settings, by name. */
export const settingsByPerson = (people: Person[]): Map<string, Settings> =>
  new Map(
    people.map((person) => [
      person.name,
      mergeSettings(teamSettings, person.settings),
    ]),
  );
