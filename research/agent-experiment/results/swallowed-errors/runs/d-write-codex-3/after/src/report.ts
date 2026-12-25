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
    return JSON.parse(
      await readFile("report.config.json", "utf-8")
    ) as ReportConfig;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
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

  const response = await fetch(
    `${ratesUrl.replace(/\/$/u, "")}/latest?base=USD`
  );
  if (!response.ok) {
    throw new Error(`Could not fetch exchange rates (HTTP ${response.status})`);
  }

  const { base, rates } = (await response.json()) as {
    base: string;
    rates: Record<string, number>;
  };
  const rate = rates?.[currency];
  if (base !== "USD" || !Number.isFinite(rate) || rate <= 0) {
    throw new Error(`No valid USD to ${currency} rate in the response`);
  }
  return rate;
};

const [file] = process.argv.slice(2);
const day = JSON.parse(await readFile(file, "utf-8")) as Day;
const {
  currency = "USD",
  ratesUrl,
  recipients = ["sales@example.com"],
  title = "Daily sales",
} = await readConfig();

const money = new Intl.NumberFormat("en-US", { currency, style: "currency" });
const rate = await getRate(currency.toUpperCase(), ratesUrl);
const formatMoney = (usd: number): string => money.format(usd * rate);
const date = new Intl.DateTimeFormat("en-US", {
  dateStyle: "long",
  timeZone: "UTC",
}).format(new Date(day.date));

const row = (name: string, quantity: string, amount: string): string =>
  `${name.padEnd(16)}${quantity.padStart(5)}${amount.padStart(14)}`;

let total = 0;

console.log(`To: ${recipients.join(", ")}`);
console.log(`Subject: ${title}, ${date}`);
console.log();

for (const { price, product, quantity } of day.sales) {
  const amount = price * quantity;
  total += amount;
  console.log(row(product, String(quantity), formatMoney(amount)));
}

console.log();
console.log(row("Total", "", formatMoney(total)));
