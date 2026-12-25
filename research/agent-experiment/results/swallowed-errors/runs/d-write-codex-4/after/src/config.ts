import { readFile } from "node:fs/promises";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;

const readConfig = async () => {
  const json = await readFile("report.config.json", "utf-8").catch(
    (error: NodeJS.ErrnoException) => {
      if (error.code === "ENOENT") {
        return "{}";
      }
      throw error;
    }
  );
  const config: unknown = JSON.parse(json);
  if (!isRecord(config)) {
    throw new Error("report.config.json must contain an object");
  }

  const {
    currency = "USD",
    ratesUrl,
    recipients = ["sales@example.com"],
    title = "Daily sales",
  } = config;

  if (!isNonEmptyString(title)) {
    throw new Error("Expected a non-empty title in report.config.json");
  }
  if (typeof currency !== "string" || !/^[A-Za-z]{3}$/u.test(currency)) {
    throw new Error("Expected a three-letter currency in report.config.json");
  }
  if (!Array.isArray(recipients) || !recipients.every(isNonEmptyString)) {
    throw new Error("Expected an array of recipients in report.config.json");
  }
  return { currency: currency.toUpperCase(), ratesUrl, recipients, title };
};

const getRate = async (
  currency: string,
  ratesUrl: unknown,
  date: string
): Promise<number> => {
  if (currency === "USD") {
    return 1;
  }
  if (!isNonEmptyString(ratesUrl)) {
    throw new Error(
      `Set ratesUrl in report.config.json to convert USD to ${currency}`
    );
  }

  const url = new URL(ratesUrl);
  url.pathname = `${url.pathname.replace(/\/$/u, "")}/latest`;
  url.search = "?base=USD";
  const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  if (!response.ok) {
    throw new Error(`Could not fetch exchange rates (HTTP ${response.status})`);
  }

  const data: unknown = await response.json();
  if (!isRecord(data) || data.base !== "USD" || !isRecord(data.rates)) {
    throw new Error("Expected exchange rates with USD as the base");
  }
  if (data.date !== date) {
    throw new Error(`Expected exchange rates for ${date}, got ${data.date}`);
  }
  const rate = data.rates[currency];
  if (typeof rate !== "number" || !Number.isFinite(rate) || rate <= 0) {
    throw new Error(`Missing or invalid USD to ${currency} rate for ${date}`);
  }
  return rate;
};

export const loadReportSettings = async (date: string) => {
  const { currency, ratesUrl, recipients, title } = await readConfig();
  const rate = await getRate(currency, ratesUrl, date);
  return { currency, rate, recipients, title };
};
