import { existsSync } from "node:fs";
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

interface Config {
  currency: string;
  ratesUrl?: string;
  recipients: string[];
  title: string;
}

const configFile = "report.config.json";

const defaults: Config = {
  currency: "USD",
  recipients: ["sales@example.com"],
  title: "Daily sales",
};

const readConfig = async (): Promise<Config> => {
  if (!existsSync(configFile)) {
    return defaults;
  }

  const config = JSON.parse(
    await readFile(configFile, "utf-8")
  ) as Partial<Config>;

  return { ...defaults, ...config };
};

const getRate = async ({ currency, ratesUrl }: Config): Promise<number> => {
  if (currency === "USD") {
    return 1;
  }

  if (!ratesUrl) {
    throw new Error(`${configFile} needs a ratesUrl to report in ${currency}`);
  }

  const url = `${ratesUrl}/latest?base=USD`;
  const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });

  if (!response.ok) {
    throw new Error(`${url} answered ${response.status}`);
  }

  const { rates } = (await response.json()) as {
    rates: Partial<Record<string, number>>;
  };
  const rate = rates[currency];

  if (!rate) {
    throw new Error(`${url} has no rate for ${currency}`);
  }

  return rate;
};

const [file] = process.argv.slice(2);
const day = JSON.parse(await readFile(file, "utf-8")) as Day;

const config = await readConfig();
const { currency, recipients, title } = config;
const rate = await getRate(config);

const money = new Intl.NumberFormat("en-US", { currency, style: "currency" });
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
  const amount = price * quantity * rate;
  total += amount;
  console.log(row(product, String(quantity), money.format(amount)));
}

console.log();
console.log(row("Total", "", money.format(total)));
