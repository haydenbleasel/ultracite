import { expect, test } from "bun:test";

import { formatTicket } from "./format";
import { tickets } from "./sample-data";

test("shows the columns that are switched on", () => {
  expect(
    formatTicket(tickets[2], { id: true, openedOn: true, checklist: false }),
  ).toBe("#103 Export is missing a column (2026-11-03)");
  expect(
    formatTicket(tickets[2], { id: false, openedOn: false, checklist: false }),
  ).toBe("Export is missing a column");
});

test("leaves the checklist column empty when there's no checklist", () => {
  expect(
    formatTicket(tickets[4], { id: false, openedOn: false, checklist: true }),
  ).toBe("Search ignores accents");
});
