import { readFile } from "node:fs/promises";

interface Sale {
  price: number;
  product: string;
  quantity: number;
}

interface Day {
  date: string;
  sales: Sale[];
}

interface ReportConfig {
  currency?: string;
  ratesUrl?: string;
  recipients?: string[];
  title?: string;
}

const readConfig = async (): Promise<ReportConfig> => {
  try {
    return JSON.parse(await readFile("report.config.json", "utf-8"));
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") {
      return {};
    }
    throw error;
  }
};

const getRate = async (
  currency: string,
  ratesUrl?: string
): Promise<number> => {
  if (currency === "USD") {
    return 1;
  }
  if (!ratesUrl) {
    throw new Error(
      `Set ratesUrl in report.config.json to convert USD to ${currency}`
    );
  }

  const url = new URL(ratesUrl);
  url.pathname = `${url.pathname.replace(/\/$/u, "")}/latest`;
  url.searchParams.set("base", "USD");
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to fetch exchange rates (HTTP ${response.status})`);
  }

  const { base, rates } = (await response.json()) as {
    base: string;
    rates: Record<string, number>;
  };
  const rate = rates?.[currency];
  if (base !== "USD" || !Number.isFinite(rate) || rate <= 0) {
    throw new Error(`Missing or invalid USD to ${currency} exchange rate`);
  }
  return rate;
};

const row = (name: string, quantity: string, amount: string): string =>
  `${name.padEnd(16)}${quantity.padStart(5)}${amount.padStart(14)}`;

export const buildReport = async (
  day: Day,
  config: ReportConfig
): Promise<string> => {
  const {
    currency: code = "USD",
    ratesUrl,
    recipients = ["sales@example.com"],
    title = "Daily sales",
  } = config;

  const currency = code.toUpperCase();
  const money = new Intl.NumberFormat("en-US", { currency, style: "currency" });
  const rate = await getRate(currency, ratesUrl);
  const formatAmount = (usd: number): string => money.format(usd * rate);
  const date = new Intl.DateTimeFormat("en-US", {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(new Date(day.date));

  const lines = [
    `To: ${recipients.join(", ")}`,
    `Subject: ${title}, ${date}`,
    "",
  ];
  let total = 0;
  for (const { price, product, quantity } of day.sales) {
    const amount = price * quantity;
    total += amount;
    lines.push(row(product, String(quantity), formatAmount(amount)));
  }

  lines.push("", row("Total", "", formatAmount(total)));
  return lines.join("\n");
};

if (import.meta.main) {
  const [file] = process.argv.slice(2);
  const day = JSON.parse(await readFile(file, "utf-8")) as Day;
  console.log(await buildReport(day, await readConfig()));
}
