import type { Person, Ticket } from "./types";

/** In the order they came in. */
export const tickets: Ticket[] = [
  {
    id: 101,
    title: "Invoice shows the wrong address",
    priority: "low",
    openedOn: "2026-11-02",
    closed: false,
    checklist: [
      { text: "Ask for a screenshot", done: true },
      { text: "Correct the address", done: false },
    ],
  },
  {
    id: 102,
    title: "Can't log in after the update",
    priority: "high",
    openedOn: "2026-11-05",
    closed: false,
    checklist: [
      { text: "Reproduce it", done: true },
      { text: "Check the session cookie", done: true },
      { text: "Tell the customer", done: false },
    ],
  },
  {
    id: 103,
    title: "Export is missing a column",
    priority: "normal",
    openedOn: "2026-11-03",
    closed: true,
    checklist: [],
  },
  {
    id: 104,
    title: "Password mail never arrives",
    priority: "high",
    openedOn: "2026-11-01",
    closed: true,
    checklist: [{ text: "Check the mail log", done: true }],
  },
  {
    id: 105,
    title: "Search ignores accents",
    priority: "high",
    openedOn: "2026-11-04",
    closed: false,
    checklist: [],
  },
];

export const people: Person[] = [
  {
    name: "Ines",
    settings: {
      language: "pt",
      notifications: { quietHours: { from: "20:00" } },
      labels: ["billing"],
    },
  },
  { name: "Tomek", settings: { notifications: { sms: true } } },
];
