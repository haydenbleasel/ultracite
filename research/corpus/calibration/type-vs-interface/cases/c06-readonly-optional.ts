// readonly and optional members, and a member typed with undefined.
export type Settings = {
  readonly id: string;
  theme?: "light" | "dark";
  locale: string | undefined;
};

export const settings: Settings = { id: "s", locale: undefined };
