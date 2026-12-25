import { readFile } from "node:fs/promises";

interface ReportConfig {
  currency: string;
  ratesUrl?: string;
  recipients: string[];
  title: string;
}

const defaults: ReportConfig = {
  currency: "USD",
  recipients: ["sales@example.com"],
  title: "Daily sales",
};

export const readConfig = async (): Promise<ReportConfig> => {
  let source: string;
  try {
    source = await readFile("report.config.json", "utf-8");
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") {
      return defaults;
    }
    throw error;
  }

  const overrides: unknown = JSON.parse(source);
  if (!overrides || typeof overrides !== "object" || Array.isArray(overrides)) {
    throw new TypeError("report.config.json must contain an object");
  }

  const config: ReportConfig = { ...defaults, ...overrides };
  if (typeof config.title !== "string" || typeof config.currency !== "string") {
    throw new TypeError(
      "title and currency must be strings in report.config.json"
    );
  }
  if (
    !Array.isArray(config.recipients) ||
    !config.recipients.every((recipient) => typeof recipient === "string")
  ) {
    throw new TypeError(
      "recipients must be an array of strings in report.config.json"
    );
  }
  config.currency = config.currency.toUpperCase();
  return config;
};
