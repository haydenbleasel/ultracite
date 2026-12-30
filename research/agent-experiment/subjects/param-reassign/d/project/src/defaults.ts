import type { BoardOptions, Settings } from "./types";

/** What the board shows when nobody says otherwise. The "Reset" button uses it too. */
export const defaultOptions: BoardOptions = {
  heading: "Support board",
  topCount: 3,
  columns: { id: true, openedOn: true, checklist: false },
};

export const teamSettings: Settings = {
  language: "en",
  notifications: {
    email: true,
    sms: false,
    quietHours: { from: "18:00", to: "08:00" },
  },
  labels: ["support"],
};
