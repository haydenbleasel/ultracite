import type { BoardOptions, Ticket } from "./types";

/** One line of the board, with the columns that are switched on. */
export const formatTicket = (
  ticket: Ticket,
  columns: BoardOptions["columns"],
): string => {
  const parts = [ticket.title];
  if (columns.id) {
    parts.unshift(`#${ticket.id}`);
  }
  if (columns.openedOn) {
    parts.push(`(${ticket.openedOn})`);
  }
  if (columns.checklist && ticket.checklist.length > 0) {
    parts.push(ticket.checklist.map((item) => `[ ] ${item.text}`).join(" "));
  }
  return parts.join(" ");
};
